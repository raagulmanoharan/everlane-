import * as THREE from 'three/webgpu';
import {createWetRoadMask} from './wet-road-mask.js';
import {reflectionStage} from './render/reflection-stage.js';
function nativeMaterial({uniforms,...parameters}){const m=Object.assign(new THREE.NodeMaterial(),parameters);m.uniforms=uniforms;m.fragmentNode=reflectionStage(uniforms);return m;}
export const reflectionUniforms=()=>({tReflection:{value:null},reflectionSize:{value:new THREE.Vector2(1,1)},reflectionEnabled:{value:0}});
export class WetReflectionPass{
 constructor(camera,{depthTexture,colorTexture}){
  this.needsSwap=false;this.enabled=false;this.camera=camera;this.world=null;this.cell=NaN;this.profileUpdates=0;
  this.profileData=new Float32Array(129*4);this.profile=new THREE.DataTexture(this.profileData,129,1,THREE.RGBAFormat,THREE.FloatType);this.profile.minFilter=this.profile.magFilter=THREE.NearestFilter;
  this.target=new THREE.RenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false});
  this.material=nativeMaterial({name:'SelectiveWetRoadReflection',depthWrite:false,depthTest:false,toneMapped:false,blending:THREE.NoBlending,uniforms:{tDepth:{value:depthTexture},tColor:{value:colorTexture},roadProfile:{value:this.profile},roadMask:{value:this.profile},roadMaskRange:{value:new THREE.Vector4()},useRoadMask:{value:0},inverseProjection:{value:new THREE.Matrix4()},projection:{value:new THREE.Matrix4()},cameraWorld:{value:new THREE.Matrix4()},viewMatrixSSR:{value:new THREE.Matrix4()},sourceSize:{value:new THREE.Vector2()},profileRange:{value:new THREE.Vector2()},wetness:{value:0},snow:{value:0},airDensity:{value:0},steps:{value:32}}});
  this.quad=new THREE.QuadMesh(this.material);this.available=false;this.requested=true;this.budget=0;this.width=1;this.height=1;
 }
 setSource(world){this.mask?.dispose();this.world=world;this.available=!!world;this.cell=NaN;this.mask=world?.county?createWetRoadMask(world):null;const u=this.material.uniforms;u.roadMask.value=this.mask?.texture||this.profile;u.roadMaskRange.value=this.mask?.range||new THREE.Vector4();u.useRoadMask.value=this.mask?1:0;}
 async settleMask(){await this.mask?.settle(this.camera.position);}
 update(weather,fog){const u=this.material.uniforms;u.wetness.value=weather.wetness||0;u.snow.value=weather.snowBlend||0;u.airDensity.value=fog?.density||0;this.enabled=this.requested&&this.available&&u.wetness.value>.30&&u.snow.value<.8;}
 setTier(tier){if(tier!=='full'&&tier!=='reduced')throw new Error('Unknown reflection tier: '+tier);const next=tier==='reduced'?1:0;if(next===this.budget)return false;this.budget=next;this.material.uniforms.steps.value=next?20:32;this.setSize(this.width,this.height);return true;}
 // Retained for explicit QA callers; the game uses the controller's stable tier.
 setBudget(ms){return this.setTier(ms>29?'reduced':ms<19?'full':this.budget?'reduced':'full');}
 setSize(width,height){this.width=width;this.height=height;const scale=Math.min(.5,(this.budget?480:640)/width,(this.budget?270:360)/height);this.target.setSize(Math.max(1,Math.ceil(width*scale)),Math.max(1,Math.ceil(height*scale)));this.material.uniforms.sourceSize.value.set(width,height);}
 render(renderer,writeBuffer,readBuffer){
  const u=this.material.uniforms,camera=this.camera,cell=Math.floor(camera.position.z/128);
  if(this.mask)this.mask.update(camera.position);
  else if(cell!==this.cell){this.cell=cell;const start=cell*128-256;for(let i=0;i<129;i++){const z=start+i*4,x=this.world.roadCenter(z),section=this.world.highwayProfile?.(z);this.profileData.set([x,section?section[Math.floor(section.length/2)][1]:this.world.roadHeight(z)+.055,this.world.roadHalfWidth(z),0],i*4);}u.profileRange.value.set(start,4);this.profile.needsUpdate=true;this.profileUpdates++;}
  u.tDepth.value=readBuffer.depthTexture;u.tColor.value=readBuffer.texture;
  u.inverseProjection.value.copy(camera.projectionMatrixInverse);u.projection.value.copy(camera.projectionMatrix);u.cameraWorld.value.copy(camera.matrixWorld);u.viewMatrixSSR.value.copy(camera.matrixWorldInverse);
  renderer.setRenderTarget(this.target);this.quad.render(renderer);
 }
 get state(){return {enabled:this.enabled,tier:this.budget?'reduced':'full',resolution:[this.target.width,this.target.height],steps:this.material.uniforms.steps.value,geometryPasses:0,draws:this.enabled?1:0,historyFrames:0,scope:this.mask?'wet county asphalt/concrete, ground and deck layers':'wet highway only',fallback:'overcast PMREM',bytes:this.target.width*this.target.height*8+this.profileData.byteLength+(this.mask?.state.bytes||0),profileUpdates:this.profileUpdates,mask:this.mask?.state||null};}
 dispose(){this.mask?.dispose();this.target.dispose();this.profile.dispose();this.material.dispose();}
}
