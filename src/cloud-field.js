import * as THREE from 'three';
import {volumeMediumGLSL} from './volume-medium.js';
export const CLOUD_FIELD={width:1024,height:512,strips:64,steps:64};

// Cache transmission / scattered light in a directional panorama. Render only
// 1/64 per driving frame: 8,192 rays at 64 steps, the same 524,288 step-pixels as
// the old 16,384 rays at 32 steps. More integration samples remove horizon bands;
// the broad stratus does not need the former fine horizontal cache texels.
// Half floats retain the small
// differences in the low-energy lighting channels that RGBA8 quantized into
// visible bands. Three complete buffers occupy 12 MiB (6 MiB RGBA8 fallback).
// Triple buffering hides unfinished strips and blends
// complete panoramas. Mirrors and photos reuse the same finished cloud field.
export async function createCloudField(renderer,seed){
 const {data,size}=await new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./cloud-noise.worker.js',import.meta.url),{type:'module'});
  worker.onmessage=e=>{worker.terminate();resolve(e.data);};
  worker.onerror=e=>{worker.terminate();reject(new Error(`Cloud density worker: ${e.message}`));};
  worker.postMessage({seed});
 });
 const noise=new THREE.Data3DTexture(data,size,size,size);
 noise.format=THREE.RGFormat;noise.minFilter=noise.magFilter=THREE.LinearFilter;
 noise.wrapS=noise.wrapT=noise.wrapR=THREE.RepeatWrapping;noise.unpackAlignment=1;noise.needsUpdate=true;
 const highPrecision=renderer.extensions?.has('EXT_color_buffer_float')??false;
 const type=highPrecision?THREE.HalfFloatType:THREE.UnsignedByteType;
 const targets=Array.from({length:3},()=>new THREE.WebGLRenderTarget(CLOUD_FIELD.width,CLOUD_FIELD.height,{type,depthBuffer:false,stencilBuffer:false,wrapS:THREE.RepeatWrapping,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}));
 const uniforms={densityMap:{value:noise},clock:{value:0},origin:{value:new THREE.Vector3()},sun:{value:new THREE.Vector3(0,1,0)},cloudCover:{value:.96},weather:{value:.3}};
 const material=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   ${volumeMediumGLSL}
   varying vec2 vUv;
   uniform vec3 origin,sun;
   uniform float cloudCover,weather;
   const float R=600000.;
   // Avoid subtracting two ~600 km float values. The rational form keeps
   // centimetre-scale cloud-height variation continuous across the county.
   float shellHeight(vec3 p){
    vec2 offset=p.xz-origin.xz;float horizontal=dot(offset,offset),radial=R+p.y;
    return p.y+horizontal/(sqrt(radial*radial+horizontal)+radial);
   }
   vec3 wind(){return vec3(clock*5.7,0.,clock*2.3);}
   float density(vec3 p){
    float base=max(950.,origin.y+320.),h=(shellHeight(p)-base)/1450.;
    float profile=smoothstep(0.,.10,h)*(1.-smoothstep(.65,1.,h));
    // Wind-stretched, kilometre-scale stratus. Vertical variation stays dense
    // enough for depth; horizontal cells no longer form tiny cottony islands.
    vec3 drift=p+wind();
    vec3 q=vec3(drift.x*.88+drift.z*.48,drift.y,drift.z*.88-drift.x*.48)*vec3(.00020,.00055,.00031);
    // The same three advected noise octaves used by the linked Three.js
    // volume-lighting example and our ground air, stretched into broad stratus.
    float shape=volumeGrain(drift,vec3(.00038,.00065,.00052))*.90-.40;
    float erosion=texture(densityMap,q*2.31).g;
    float threshold=mix(.54,.30,cloudCover)+(1.-profile)*.12;
    float body=smoothstep(threshold,threshold+.26,shape-erosion*.18);
    // Overcast joins into a continuous sheet instead of alternating bright
    // holes and dark pockets. Coverage can still thin out continuously.
    float stratus=smoothstep(.70,.98,cloudCover)*.62;
    // A connected upper deck with thinner, uneven lower fringes. Keep density
    // variation inside the cloud, instead of cutting bright holes in the sky.
    float layered=mix(.08+body*.80,.16+body*.80,smoothstep(.12,.48,h));
    return mix(body,layered,stratus)*profile;
   }
   float hitShell(vec3 ro,vec3 rd,float height){
    float b=(R+ro.y)*rd.y,delta=(height-ro.y)*(2.*R+height+ro.y);
    return delta/(sqrt(max(0.,b*b+delta))+b);
   }
   void main(){
    float az=(vUv.x-.5)*6.28318530718,el=vUv.y*1.57079632679;
    vec3 rd=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)),ro=origin;
    float base=max(950.,origin.y+320.);
    float start=hitShell(ro,rd,base),end=min(hitShell(ro,rd,base+1450.),start+13500.);
    float stepLength=(end-start)/float(${CLOUD_FIELD.steps});
    vec3 lightDir=normalize(vec3(sun.x,max(.45,abs(sun.y)),sun.z));
    float trans=1.,energy=0.,heightLight=0.;
    // A stable midpoint integral gives adjacent panorama rays the same
    // quadrature. Pixel-coordinate jitter was magnified into a fixed diagonal
    // weave when the panorama was projected onto the sky; it was not cloud.
    const float offset=.5;
    for(int i=0;i<${CLOUD_FIELD.steps};i++){
     vec3 p=ro+rd*(start+(float(i)+offset)*stepLength);
     float den=density(p);
     if(den>.002){
      float shadow=density(p+lightDir*220.)*.60+density(p+lightDir*620.)*.40;
      float light=exp(-shadow*3.8);
      float alpha=1.-volumeTransmission(den*(.0038+weather*.0012),stepLength);
      float weight=trans*alpha;
      energy+=weight*light*(.78+.12*min(volumePhase(dot(rd,lightDir),.35),3.));
      heightLight+=weight*clamp((shellHeight(p)-base)/1450.,0.,1.);
      trans*=1.-alpha;
      if(trans<.015)break;
     }
    }
    vec3 high=ro+rd*hitShell(ro,rd,base+3900.);
    float veil=texture(densityMap,(high+wind()*.37)*vec3(.000045,.00012,.000045)).r;
    gl_FragColor=vec4(trans,energy,heightLight,smoothstep(.28,.69,veil));
   }`
 });
 const scene=new THREE.Scene(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material),camera=new THREE.Camera();scene.add(quad);
 const previous={value:targets[0].texture},current={value:targets[0].texture},blend={value:1};
 let old=0,front=0,back=1,strip=0,initialized=false,lastClock=NaN;
 const lastOrigin=new THREE.Vector3(Infinity,Infinity,Infinity),savedViewport=new THREE.Vector4(),savedScissor=new THREE.Vector4();
 const state={...CLOUD_FIELD,technique:'Three.js volumetric lighting / cached cloud volume',sharedFogNoise:true,updates:0,draws:0,noiseBytes:data.byteLength,cacheBytes:CLOUD_FIELD.width*CLOUD_FIELD.height*4*3*(highPrecision?2:1),precision:highPrecision?'rgba16f':'rgba8',integration:'stable midpoint',rayPixelsPerFrame:CLOUD_FIELD.width*CLOUD_FIELD.height/CLOUD_FIELD.strips,stepPixelsPerFrame:CLOUD_FIELD.width*CLOUD_FIELD.height*CLOUD_FIELD.steps/CLOUD_FIELD.strips};
 function draw(index,part){
  const target=renderer.getRenderTarget(),autoClear=renderer.autoClear,scissorTest=renderer.getScissorTest();
  const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
  renderer.getViewport(savedViewport);renderer.getScissor(savedScissor);
  try{
   renderer.autoClear=false;renderer.setRenderTarget(targets[index]);
   renderer.setViewport(0,0,CLOUD_FIELD.width,CLOUD_FIELD.height);
   renderer.setScissor(0,part<0?0:part*CLOUD_FIELD.height/CLOUD_FIELD.strips,CLOUD_FIELD.width,part<0?CLOUD_FIELD.height:CLOUD_FIELD.height/CLOUD_FIELD.strips);
   renderer.setScissorTest(true);renderer.render(scene,camera);state.draws++;
  }finally{
   renderer.setRenderTarget(target,face,level);renderer.setViewport(savedViewport);renderer.setScissor(savedScissor);renderer.setScissorTest(scissorTest);renderer.autoClear=autoClear;
  }
 }
 function capture(source,position){
  uniforms.clock.value=source.clock.value;uniforms.origin.value.copy(position);
  for(const key of ['cloudCover','weather'])uniforms[key].value=source[key].value;
  uniforms.sun.value.copy(source.sun.value);
 }
 function update(source,position,force=false){
  if(!initialized||force){
   capture(source,position);draw(front,-1);previous.value=current.value=targets[front].texture;blend.value=1;strip=0;initialized=true;state.updates++;
  }else if(source.clock.value!==lastClock||!position.equals(lastOrigin)){
   if(strip===0)capture(source,position);
   draw(back,strip++);blend.value=strip/CLOUD_FIELD.strips;
   if(strip===CLOUD_FIELD.strips){
    old=front;front=back;back=3-old-front;strip=0;
    previous.value=targets[old].texture;current.value=targets[front].texture;blend.value=0;state.updates++;
   }
  }
  lastClock=source.clock.value;lastOrigin.copy(position);
 }
 return {densityMap:noise,previous,current,blend,state,update,dispose(){noise.dispose();for(const t of targets)t.dispose();quad.geometry.dispose();material.dispose();}};
}
