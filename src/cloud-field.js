import * as THREE from 'three/webgpu';
import {cloudPanorama} from './render/sky-nodes.js';
export const CLOUD_FIELD={width:1024,height:512,strips:64,steps:64};

// Cache transmission / scattered light in a directional panorama. Render only
// 1/64 per driving frame: 8,192 rays at 64 steps, the same 524,288 step-pixels as
// the old 16,384 rays at 32 steps. More integration samples remove horizon bands;
// the broad stratus does not need the former fine horizontal cache texels.
// Half floats retain the small
// differences in the low-energy lighting channels that RGBA8 quantized into
// visible bands. Three complete buffers occupy 12 MiB.
// Triple buffering hides unfinished strips and blends
// complete panoramas. Mirrors and photos reuse the same finished cloud field.
export async function createCloudField(renderer,seed,{panorama=true}={}){
 const {data,size}=await new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./cloud-noise.worker.js',import.meta.url),{type:'module'});
  worker.onmessage=e=>{worker.terminate();resolve(e.data);};
  worker.onerror=e=>{worker.terminate();reject(new Error(`Cloud density worker: ${e.message}`));};
  worker.postMessage({seed});
 });
 const noise=new THREE.Data3DTexture(data,size,size,size);
 noise.format=THREE.RGFormat;noise.minFilter=noise.magFilter=THREE.LinearFilter;
 noise.wrapS=noise.wrapT=noise.wrapR=THREE.RepeatWrapping;noise.unpackAlignment=1;noise.needsUpdate=true;
 // The still photographic pilot shares only the small fog-density volume.
 // It neither allocates nor redraws the procedural cloud panorama targets.
 if(!panorama)return {densityMap:noise,previous:{value:null},current:{value:null},blend:{value:1},
  state:{technique:'Photographed cloud luminance',sharedFogNoise:true,draws:0,updates:0,noiseBytes:data.byteLength,cacheBytes:0,rayPixelsPerFrame:0,stepPixelsPerFrame:0},
  update(){},dispose(){noise.dispose();}};
 const type=THREE.HalfFloatType; // rgba16float is a core WebGPU attachment format.
 const targets=Array.from({length:3},()=>new THREE.RenderTarget(CLOUD_FIELD.width,CLOUD_FIELD.height,{type,depthBuffer:false,stencilBuffer:false,wrapS:THREE.RepeatWrapping,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}));
 const uniforms={densityMap:{value:noise},clock:{value:0},origin:{value:new THREE.Vector3()},sun:{value:new THREE.Vector3(0,1,0)},cloudCover:{value:.96},weather:{value:.3}};
 const material=new THREE.MeshBasicNodeMaterial({depthTest:false,depthWrite:false,toneMapped:false});
 material.fragmentNode=cloudPanorama(uniforms,CLOUD_FIELD.steps);
 const quad=new THREE.QuadMesh(material);
 const previous={value:targets[0].texture},current={value:targets[0].texture},blend={value:1};
 let old=0,front=0,back=1,strip=0,initialized=false,lastClock=NaN;
 const lastOrigin=new THREE.Vector3(Infinity,Infinity,Infinity);
 const state={...CLOUD_FIELD,technique:'Three.js volumetric lighting / cached cloud volume',sharedFogNoise:true,updates:0,draws:0,noiseBytes:data.byteLength,cacheBytes:CLOUD_FIELD.width*CLOUD_FIELD.height*4*3*2,precision:'rgba16f',integration:'stable midpoint',rayPixelsPerFrame:CLOUD_FIELD.width*CLOUD_FIELD.height/CLOUD_FIELD.strips,stepPixelsPerFrame:CLOUD_FIELD.width*CLOUD_FIELD.height*CLOUD_FIELD.steps/CLOUD_FIELD.strips};
 function draw(index,part){
  const target=renderer.getRenderTarget(),autoClear=renderer.autoClear;
  const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
  try{
   // Native Three reads the target's scissor, not the canvas setters. The
   // canvas-only setting shaded the entire panorama for EVERY strip: 64x
   // the intended work. Keep full UVs while rasterizing just the owned rows.
   const cache=targets[index];
   cache.viewport.set(0,0,CLOUD_FIELD.width,CLOUD_FIELD.height);
   cache.scissor.set(0,part<0?0:part*CLOUD_FIELD.height/CLOUD_FIELD.strips,CLOUD_FIELD.width,part<0?CLOUD_FIELD.height:CLOUD_FIELD.height/CLOUD_FIELD.strips);
   cache.scissorTest=part>=0;
   renderer.autoClear=false;renderer.setRenderTarget(cache);quad.render(renderer);state.draws++;
  }finally{
   renderer.setRenderTarget(target,face,level);renderer.autoClear=autoClear;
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
 return {densityMap:noise,previous,current,blend,state,update,get sample(){return {clock:uniforms.clock.value,origin:uniforms.origin.value.toArray()};},dispose(){noise.dispose();for(const t of targets)t.dispose();material.dispose();}};
}
