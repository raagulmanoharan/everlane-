import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {volumeMediumGLSL,VOLUME_FOG_BUDGET,volumeResolution} from './volume-medium.js';
import {atmosphereUniforms} from './atmosphere.js';
import {gustMediumGLSL,gustUniforms} from './gust-medium.js';

const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fogShader=/* glsl */ `
 varying vec2 vUv;
 uniform sampler2D tDepth,sunShadow;
 uniform mat4 inverseProjection,cameraWorld,shadowMatrix;
 uniform vec3 eye,fogColor,sunDirection,sunColor;
 uniform float fogDensity,shadowEnabled,flash,daylight;
 uniform vec3 surfaceMist;
 uniform vec4 lampPosition[${VOLUME_FOG_BUDGET.lights}],lampDirection[${VOLUME_FOG_BUDGET.lights}],lampColor[${VOLUME_FOG_BUDGET.lights}];
 ${volumeMediumGLSL}
 ${gustMediumGLSL}
 #include <packing>
 float fogMedium(vec3 p,float distance){
   // Broad height falloff has no camera-radius clearing or stepped ceiling.
   float relativeHeight=p.y-surfaceMist.z;
   float valley=exp(-max(relativeHeight,0.)/52.);
   float bank=volumeGrain(p,vec3(.0045,.014,.006));
   float wisps=smoothstep(.65,1.30,bank);
   float low=exp(-abs(relativeHeight-2.)/13.)*surfaceMist.x;
   // The finite local weather bank blends into kilometre-scale aerial haze.
   // Exponential taper reaches the bounded ray end with negligible density.
   return fogDensity*(.53+.75*wisps)*(.78*valley+.22*low)*exp(-distance/310.)+gustMedium(p,eye,bank);
 }
 float sunVisibility(vec3 p){
   if(shadowEnabled<.5)return 1.;
   vec4 q=shadowMatrix*vec4(p,1.);q.xyz/=q.w;
   if(any(lessThan(q.xyz,vec3(0.)))||any(greaterThan(q.xyz,vec3(1.))))return 1.;
   float stored=unpackRGBAToDepth(texture2D(sunShadow,q.xy));
   return smoothstep(q.z-.002,q.z+.0005,stored);
 }
 vec3 lighting(vec3 p,vec3 ray){
   float visibility=sunVisibility(p);
   float skyAccess=smoothstep(2.,65.,p.y-surfaceMist.z);
   vec3 result=fogColor*(mix(mix(.68,.38,daylight),.78,skyAccess)*(.72+.28*visibility)+flash*.24);
   result+=sunColor*visibility*volumePhase(dot(ray,sunDirection),.25)*.035;
   for(int j=0;j<${VOLUME_FOG_BUDGET.lights};j++){
     vec4 source=lampPosition[j];
     if(source.w<=0.)continue;
     vec3 delta=p-source.xyz;float r=max(length(delta),.05);
     float cutoff=pow(max(0.,1.-pow(r/source.w,4.)),2.);
     float cone=lampDirection[j].w<0.?1.:smoothstep(lampDirection[j].w,lampColor[j].w,dot(delta/r,lampDirection[j].xyz));
     // Same source positions, aperture and inverse-square falloff as surface
     // lighting. No new lights, shadow maps or geometry renders are allocated.
     // Incoming photons travel source -> sample; outgoing photons travel
     // sample -> camera (-ray). Reversing this creates a white headlamp wall.
     float falloff=cutoff*cone/(1.+r*r)*volumePhase(-dot(ray,delta/r),.32);
     result+=lampColor[j].rgb*falloff*.008;
   }
   return result;
 }
 void main(){
   float depth=texture2D(tDepth,vUv).r;
   vec4 hit=inverseProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);
   vec3 viewHit=hit.xyz/hit.w;
   float end=min(length(viewHit),float(${VOLUME_FOG_BUDGET.range}));
   vec3 ray=normalize((cameraWorld*vec4(normalize(viewHit),0.)).xyz);
   float transmission=1.;vec3 scattered=vec3(0.);
   // Fixed spatial jitter avoids bands without temporal noise/ghosting.
   float jitter=.25+.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   for(int i=0;i<${VOLUME_FOG_BUDGET.steps};i++){
     // Quadratic spacing gives close headlamps more samples than distant air.
     float a=float(i)/float(${VOLUME_FOG_BUDGET.steps}),b=float(i+1)/float(${VOLUME_FOG_BUDGET.steps});
     float start=end*a*a,finish=end*b*b,stepLength=finish-start;
     float distance=mix(start,finish,jitter);
     vec3 p=eye+ray*distance;
     float falloff=volumeTransmission(fogMedium(p,distance),stepLength);
     scattered+=transmission*(1.-falloff)*lighting(p,ray);
     transmission*=falloff;
     if(transmission<.012)break;
   }
   gl_FragColor=vec4(scattered,transmission);
 }
`;

const denoiseShader=/* glsl */ `
 varying vec2 vUv;
 uniform sampler2D tFog,tDepth;
 uniform vec2 size;
 uniform float near,far;
 float viewDepth(vec2 uv){float d=texture2D(tDepth,uv).r;return near*far/max(.000001,far-d*(far-near));}
 void main(){
   float z=viewDepth(vUv),total=0.;vec4 sum=vec4(0.);
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
     vec2 uv=clamp(vUv+vec2(float(x),float(y))/size,.5/size,1.-.5/size);
     float spatial=(x==0?2.:1.)*(y==0?2.:1.);
     float w=spatial*exp(-abs(viewDepth(uv)-z)/(.1+z*.04));
     sum+=texture2D(tFog,uv)*w;total+=w;
   }
   gl_FragColor=sum/max(total,.0001);
 }
`;

// Blend in the existing full-resolution optics pass. Four depth-aware taps
// avoid Gaussian fog bleeding across the windscreen pillars/car silhouettes.
export const volumeCompositeGLSL=/* glsl */ `
 uniform sampler2D tVolume;
 uniform vec2 volumeSize;
 uniform float volumeEnabled,volumeDensity,volumeGround,volumeDaylight;
 uniform vec3 volumeFogColor,volumeEye,volumeSunColor,volumeSunDirection;
 uniform mat4 volumeInverseProjection,volumeCameraWorld;
 vec3 thinSurfaceFog(vec3 color,vec2 uv){
   vec4 hit=volumeInverseProjection*vec4(uv*2.-1.,texture2D(tDepth,uv).r*2.-1.,1.);
   vec3 delta=(volumeCameraWorld*vec4(hit.xyz/hit.w,0.)).xyz;
   float distance=length(delta),span=310.*(1.-exp(-distance/310.));
   float h0=max(volumeEye.y-volumeGround,0.)/52.;
   float h1=max(volumeEye.y+delta.y*span/max(distance,.001)-volumeGround,0.)/52.;
   float d=h1-h0,integral=abs(d)<.001?exp(-.5*(h0+h1)):(exp(-h0)-exp(-h1))/d;
   float trans=exp(-span*volumeDensity*.78*integral);
   float skyAccess=smoothstep(2.,65.,volumeEye.y+delta.y*span/max(distance,.001)*.5-volumeGround);
   float cosine=dot(normalize(delta),volumeSunDirection);
   float phase=.9375/pow(max(.04,1.0625-.5*cosine),1.5);
   vec3 airLight=volumeFogColor*mix(mix(.68,.38,volumeDaylight),.78,skyAccess)+volumeSunColor*phase*.035;
   return color*trans+airLight*(1.-trans);
 }
 vec3 applyVolume(vec3 color,vec2 uv,float z){
   if(volumeEnabled<.5)return color;
   vec2 p=uv*volumeSize-.5,base=floor(p),f=fract(p);
   vec4 sum=vec4(0.);float total=0.;
   for(int y=0;y<2;y++)for(int x=0;x<2;x++){
     vec2 q=clamp((base+vec2(float(x),float(y))+.5)/volumeSize,.5/volumeSize,1.-.5/volumeSize);
     float d=texture2D(tDepth,q).r;
     float sampleZ=near*far/max(.000001,far-d*(far-near));
     float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y);
     w*=exp(-abs(sampleZ-z)/(.08+z*.025));
     sum+=texture2D(tVolume,q)*w;total+=w;
   }
   // A thin railing, leaf or distant strip of road can miss every low-res
   // sample. Use continuous analytical air at its own depth, never unfogged
   // black pixels or fog borrowed from the background behind a car pillar.
   if(total<.0001)return thinSurfaceFog(color,uv);
   vec4 fog=sum/total;
   return color*clamp(fog.a,0.,1.)+fog.rgb;
 }
`;

export function volumeCompositeUniforms(){return {tVolume:{value:null},volumeSize:{value:new THREE.Vector2(1,1)},volumeEnabled:{value:0},volumeDaylight:{value:1},volumeDensity:{value:0},volumeGround:{value:0},volumeFogColor:{value:new THREE.Color()},volumeSunColor:{value:new THREE.Color(0)},volumeSunDirection:{value:new THREE.Vector3(0,1,0)},volumeEye:{value:new THREE.Vector3()},volumeInverseProjection:{value:new THREE.Matrix4()},volumeCameraWorld:{value:new THREE.Matrix4()}};}

/** The linked Three.js volume-lighting technique, ported to the game's WebGL2
 * pipeline: 3D advected density, Beer attenuation, native light sampling,
 * scene-depth clipping and reduced-resolution reconstruction. */
export class VolumetricFogPass extends Pass{
 constructor(camera,{densityMap=null,sun=null}={}){
   super();this.needsSwap=false;this.camera=camera;this.sun=sun;this.lights=[];this.selected=[];
   this.position=new THREE.Vector3();this.target=new THREE.Vector3();
   this.fallback=null;
   if(!densityMap){this.fallback=new THREE.Data3DTexture(new Uint8Array([128,128]),1,1,1);this.fallback.format=THREE.RGFormat;this.fallback.needsUpdate=true;densityMap=this.fallback;}
   this.targetBuffer=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false});
   this.filtered=this.targetBuffer.clone();
   this.denoise=new THREE.ShaderMaterial({name:'DepthAwareVolumeDenoise',vertexShader,fragmentShader:denoiseShader,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,uniforms:{tFog:{value:this.targetBuffer.texture},tDepth:{value:null},size:{value:new THREE.Vector2(1,1)},near:{value:camera.near},far:{value:camera.far}}});
   this.material=new THREE.ShaderMaterial({name:'ThreeVolumeLightingWebGL2',vertexShader,fragmentShader:fogShader,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,uniforms:{
     ...gustUniforms(),densityMap:{value:densityMap},clock:atmosphereUniforms.clock,surfaceMist:atmosphereUniforms.surfaceMist,daylight:atmosphereUniforms.daylight,
     tDepth:{value:null},inverseProjection:{value:new THREE.Matrix4()},cameraWorld:{value:new THREE.Matrix4()},eye:{value:new THREE.Vector3()},fogColor:{value:new THREE.Color()},fogDensity:{value:.01},flash:{value:0},
     sunDirection:{value:new THREE.Vector3(0,1,0)},sunColor:{value:new THREE.Color(0)},sunShadow:{value:null},shadowMatrix:{value:new THREE.Matrix4()},shadowEnabled:{value:0},
     lampPosition:{value:Array.from({length:VOLUME_FOG_BUDGET.lights},()=>new THREE.Vector4())},lampDirection:{value:Array.from({length:VOLUME_FOG_BUDGET.lights},()=>new THREE.Vector4())},lampColor:{value:Array.from({length:VOLUME_FOG_BUDGET.lights},()=>new THREE.Vector4())},
   }});
   this.quad=new FullScreenQuad(this.material);
 }
 setLights(lights){this.lights=lights.map(light=>({light,position:new THREE.Vector3(),score:0}));}
 setGustField(field){if(field)for(const key of ['gustGround','gustRegion','gustFlow','gustAmounts'])this.material.uniforms[key]=field[key];}
 setSize(w,h){const size=volumeResolution(w,h);this.targetBuffer.setSize(...size);this.filtered.setSize(...size);this.denoise.uniforms.size.value.set(...size);}
 update(weather={},fog){
   const u=this.material.uniforms;
   if(fog){u.fogColor.value.copy(fog.color);u.fogDensity.value=Math.max(0,fog.density)*1.1;}
   u.flash.value=weather.storm?.flash||0;
 }
 render(renderer,writeBuffer,readBuffer){
   const u=this.material.uniforms;
   u.tDepth.value=readBuffer.depthTexture;u.inverseProjection.value.copy(this.camera.projectionMatrixInverse);u.cameraWorld.value.copy(this.camera.matrixWorld);u.eye.value.setFromMatrixPosition(this.camera.matrixWorld);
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
       if(entry.score>best){best=entry.score;chosen=entry.light;this.position.copy(entry.position);}
     }
     const p=u.lampPosition.value[i],d=u.lampDirection.value[i],c=u.lampColor.value[i];
     if(!chosen){p.set(0,0,0,0);c.set(0,0,0,0);continue;}
     this.selected.push(chosen);chosen.getWorldPosition(this.position);p.set(this.position.x,this.position.y,this.position.z,chosen.distance||200);
     if(chosen.isSpotLight){chosen.target.getWorldPosition(this.target);this.target.sub(this.position).normalize();d.set(this.target.x,this.target.y,this.target.z,Math.cos(chosen.angle));}
     else d.set(0,0,0,-1);
     c.set(chosen.color.r*chosen.intensity,chosen.color.g*chosen.intensity,chosen.color.b*chosen.intensity,chosen.isSpotLight?Math.cos(chosen.angle*(1-chosen.penumbra)):1);
   }
   u.shadowEnabled.value=0;
   if(this.sun){
     this.sun.getWorldPosition(this.position);this.sun.target.getWorldPosition(this.target);u.sunDirection.value.subVectors(this.position,this.target).normalize();u.sunColor.value.copy(this.sun.color).multiplyScalar(this.sun.intensity);
     if(this.sun.castShadow&&this.sun.shadow.map){u.sunShadow.value=this.sun.shadow.map.texture;u.shadowMatrix.value.copy(this.sun.shadow.matrix);u.shadowEnabled.value=1;}
   }
   this.quad.material=this.material;renderer.setRenderTarget(this.targetBuffer);this.quad.render(renderer);
   this.denoise.uniforms.tDepth.value=readBuffer.depthTexture;this.denoise.uniforms.near.value=this.camera.near;this.denoise.uniforms.far.value=this.camera.far;
   this.quad.material=this.denoise;renderer.setRenderTarget(this.filtered);this.quad.render(renderer);
 }
 get state(){return {enabled:this.enabled,technique:'Three.js volumetric lighting / WebGL2 port',resolution:[this.targetBuffer.width,this.targetBuffer.height],steps:VOLUME_FOG_BUDGET.steps,lightCapacity:VOLUME_FOG_BUDGET.lights,activeLights:this.selected.length,range:VOLUME_FOG_BUDGET.range,nearClearRadius:0,noiseBytes:this.material.uniforms.densityMap.value.image.data.byteLength,sharedNoise:!this.fallback,bytes:this.targetBuffer.width*this.targetBuffer.height*16,geometryPasses:0,extraShadowMaps:0,depthClipped:true,denoise:'bilateral 3x3',draws:this.enabled?2:0};}
 dispose(){this.targetBuffer.dispose();this.filtered.dispose();this.material.dispose();this.denoise.dispose();this.quad.dispose();this.fallback?.dispose();}
}
