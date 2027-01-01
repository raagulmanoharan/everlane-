import {inverseDepth} from './render/recorded-depth.js';
import * as THREE from 'three/webgpu';
import {VOLUME_FOG_BUDGET,volumeResolution} from './volume-medium.js';
import {atmosphereUniforms} from './atmosphere.js';
import {gustUniforms} from './gust-medium.js';
import {volumeStage} from './render/volume-stage.js';
import {volumeBlurStage} from './render/volumeBlur-stage.js';
import {XZ_FOG_PROFILE} from './xz-fog.js';
function nativeMaterial({node,uniforms,...parameters}){const m=Object.assign(new THREE.NodeMaterial(),parameters);m.uniforms=uniforms;m.fragmentNode=node(uniforms);return m;}
export function volumeCompositeUniforms(){return {tVolume:{value:null},volumeSize:{value:new THREE.Vector2(1,1)},volumeEnabled:{value:0},volumeDaylight:{value:1},volumeDensity:{value:0},volumeHill:{value:new THREE.Vector4(0,0,0,0)},volumeGround:{value:0},volumeFogColor:{value:new THREE.Color()},volumeSunColor:{value:new THREE.Color(0)},volumeSunDirection:{value:new THREE.Vector3(0,1,0)},volumeEye:{value:new THREE.Vector3()},volumeInverseProjection:{value:new THREE.Matrix4()},volumeCameraWorld:{value:new THREE.Matrix4()}};}
export class VolumetricFogPass{
 constructor(camera,{densityMap=null,sun=null,compareSun=false,depthTexture}={}){
   this.needsSwap=false;this.camera=camera;this.sun=sun;this.lights=[];this.selected=[];
   this.position=new THREE.Vector3();this.target=new THREE.Vector3();
   this.fallback=null;
   // The GL compiler needs a comparison texture even when the sun is below
   // the horizon and its first shadow map hasn't been allocated yet.
   if(compareSun){
     this.emptyShadow=new THREE.DepthTexture(1,1);
     this.emptyShadow.compareFunction=THREE.LessEqualCompare;
   }
   if(!densityMap){this.fallback=new THREE.Data3DTexture(new Uint8Array([128,128]),1,1,1);this.fallback.format=THREE.RGFormat;this.fallback.needsUpdate=true;densityMap=this.fallback;}
   this.targetBuffer=new THREE.RenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false});
   this.filtered=this.targetBuffer.clone();
   this.denoise=nativeMaterial({name:'DepthAwareVolumeDenoise',node:volumeBlurStage,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,uniforms:{tFog:{value:this.targetBuffer.texture},tDepth:{value:depthTexture},size:{value:new THREE.Vector2(1,1)},near:{value:camera.near},far:{value:camera.far}}});
   this.material=nativeMaterial({name:'NativeVolumeLighting',node:volumeStage,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,uniforms:{
     hillCloud:{value:new THREE.Vector4(0,0,0,0)},
     ...gustUniforms(),gustGround:{value:depthTexture},densityMap:{value:densityMap},clock:atmosphereUniforms.clock,surfaceMist:atmosphereUniforms.surfaceMist,daylight:atmosphereUniforms.daylight,
     tDepth:{value:depthTexture},inverseProjection:{value:new THREE.Matrix4()},cameraWorld:{value:new THREE.Matrix4()},eye:{value:new THREE.Vector3()},fogColor:{value:new THREE.Color()},fogDensity:{value:.01},flash:{value:0},
     sunDirection:{value:new THREE.Vector3(0,1,0)},sunColor:{value:new THREE.Color(0)},compareSun,sunShadow:{value:this.emptyShadow??depthTexture},shadowMatrix:{value:new THREE.Matrix4()},shadowEnabled:{value:0},
     beamUp:{value:new THREE.Vector3(0,1,0)},
     lampPosition:{value:Array.from({length:VOLUME_FOG_BUDGET.lights},()=>new THREE.Vector4())},lampDirection:{value:Array.from({length:VOLUME_FOG_BUDGET.lights},()=>new THREE.Vector4())},lampColor:{value:Array.from({length:VOLUME_FOG_BUDGET.lights},()=>new THREE.Vector4())},
   }});
   this.quad=new THREE.QuadMesh(this.material);
 }
 setLights(lights){this.lights=lights.map(light=>({light,position:new THREE.Vector3(),score:0}));}
 setGustField(field){this.gustField=field;}
 setSize(w,h){this.width=w;this.height=h;const size=volumeResolution(w,h).map(v=>Math.max(1,Math.ceil(v*(this.resolutionScale??1))));this.targetBuffer.setSize(...size);this.filtered.setSize(...size);this.denoise.uniforms.size.value.set(...size);}
 setResolutionScale(scale){if(!(scale>0&&scale<=1))throw Error('Invalid fog scale');if(this.resolutionScale===scale)return;this.resolutionScale=scale;if(this.width)this.setSize(this.width,this.height);}
 update(weather={},fog){
   const u=this.material.uniforms;
   if(fog?.hillCloud)u.hillCloud.value.copy(fog.hillCloud);
   else u.hillCloud.value.set(0,0,0,0);
   if(fog){u.fogColor.value.copy(fog.color);u.fogDensity.value=Math.max(0,fog.density)*XZ_FOG_PROFILE.densityScale*(1-XZ_FOG_PROFILE.share);}
   u.flash.value=weather.storm?.flash||0;
 }
 render(renderer,writeBuffer,readBuffer){
   const u=this.material.uniforms;
   if(this.gustField)for(const key of ['gustGround','gustRegion','gustFlow','gustAmounts'])u[key].value=this.gustField[key].value;
   u.tDepth.value=readBuffer.depthTexture;inverseDepth(u.inverseProjection.value,this.camera);u.cameraWorld.value.copy(this.camera.matrixWorld);u.eye.value.setFromMatrixPosition(this.camera.matrixWorld);
   for(const entry of this.lights){
     const light=entry.light;entry.score=0;
     if(!light.visible||light.intensity<=0||light.decay===0)continue;
     light.getWorldPosition(entry.position);entry.score=light.intensity/(25+entry.position.distanceToSquared(u.eye.value));
   }
   this.selected.length=0;
   for(let i=0;i<VOLUME_FOG_BUDGET.lights;i++){
     let chosen=null,best=0;
     for(const entry of this.lights){
       if(this.selected.includes(entry.light))continue;
       if(entry.score>best){best=entry.score;chosen=entry;}
     }
     const p=u.lampPosition.value[i],d=u.lampDirection.value[i],c=u.lampColor.value[i];
     if(!chosen){p.set(0,0,0,0);c.set(0,0,0,0);continue;}
     const light=chosen.light;
     this.selected.push(light);this.position.copy(chosen.position);p.set(this.position.x,this.position.y,this.position.z,light.distance||200);
     if(light.isSpotLight){light.target.getWorldPosition(this.target);this.target.sub(this.position).normalize();d.set(this.target.x,this.target.y,this.target.z,Math.cos(light.angle));}
     else d.set(0,0,0,-1);
     // Both car lenses bank together. A negative inner cosine selects
     // their dipped pattern regardless of where brightness sorting put them.
     if(light.beamUp)u.beamUp.value.copy(light.beamUp);
     const inner=light.beamUp?-1:light.isSpotLight?Math.cos(light.angle*(1-light.penumbra)):1;
     c.set(light.color.r*light.intensity,light.color.g*light.intensity,light.color.b*light.intensity,inner);
   }
   u.shadowEnabled.value=0;
   if(this.sun){
     this.sun.getWorldPosition(this.position);this.sun.target.getWorldPosition(this.target);u.sunDirection.value.subVectors(this.position,this.target).normalize();u.sunColor.value.copy(this.sun.color).multiplyScalar(Math.min(this.sun.intensity,1.12));
     if(this.sun.castShadow&&this.sun.shadow.map){u.sunShadow.value=this.sun.shadow.map.depthTexture;u.shadowMatrix.value.copy(this.sun.shadow.matrix);u.shadowEnabled.value=THREE.MathUtils.smoothstep(this.sun.intensity,0,.06);}
   }
   this.quad.material=this.material;renderer.setRenderTarget(this.targetBuffer);this.quad.render(renderer);
   this.denoise.uniforms.tDepth.value=readBuffer.depthTexture;this.denoise.uniforms.near.value=this.camera.near;this.denoise.uniforms.far.value=this.camera.far;
   this.quad.material=this.denoise;renderer.setRenderTarget(this.filtered);this.quad.render(renderer);
 }
 get state(){return {enabled:this.enabled,technique:'Three.js native WebGPU volume lighting',horizontalVisibility:{metric:'player-centred XZ',anchor:atmosphereUniforms.horizontalAnchor.value.toArray(),share:XZ_FOG_PROFILE.share,profile:'continuous exponential; no near/far cutoff'},resolution:[this.targetBuffer.width,this.targetBuffer.height],steps:VOLUME_FOG_BUDGET.steps,lightCapacity:VOLUME_FOG_BUDGET.lights,activeLights:this.selected.length,range:VOLUME_FOG_BUDGET.range,nearClearRadius:0,noiseBytes:this.material.uniforms.densityMap.value.image.data.byteLength,sharedNoise:!this.fallback,bytes:this.targetBuffer.width*this.targetBuffer.height*16,geometryPasses:0,extraShadowMaps:0,depthClipped:true,denoise:'bilateral 3x3',draws:this.enabled?2:0};}
 dispose(){this.targetBuffer.dispose();this.filtered.dispose();this.material.dispose();this.denoise.dispose();this.fallback?.dispose();this.emptyShadow?.dispose();}
}
