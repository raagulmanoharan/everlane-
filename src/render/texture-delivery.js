import * as THREE from 'three';
import catalog from './compressed-textures.json' with {type:'json'};

export const TEXTURE_DELIVERY_BUDGET=Object.freeze({concurrency:3,decoders:2,maximumQueued:96,decodeTimeoutMs:20000});

// Asset owners retain Texture identity and sampler settings while bytes arrive.
// The delivery owner owns requests/workers, never the world's resident textures.
export function createTextureDelivery({entries={},loadCompressed,loadOriginal=url=>new THREE.TextureLoader().loadAsync(url),releaseDecoder=()=>{},concurrency=TEXTURE_DELIVERY_BUDGET.concurrency}={}){
 if(!Number.isInteger(concurrency)||concurrency<1||concurrency>4)throw Error('Invalid texture delivery concurrency');
 const queued=[],active=new Set();let disposed=false,retireWhenIdle=false,completed=0,compressed=0,fallbacks=0,peakActive=0;
 const failures=[];
 const abandoned=()=>new DOMException('Texture delivery disposed','AbortError');
 function publish(target,source){
  // Do not copy repeat, offset, anisotropy or colour-space over settings already
  // chosen by the material. Encoded files have physically flipped rows, matching
  // ordinary TextureLoader's flipY=true upload without a shader UV workaround.
  target.source=source.source;target.mipmaps=source.mipmaps;target.format=source.format;target.type=source.type;
  target.internalFormat=source.internalFormat;target.isCompressedTexture=!!source.isCompressedTexture;
  target.generateMipmaps=source.generateMipmaps;target.flipY=source.flipY;
  target.userData.delivery=source.isCompressedTexture?'gpu-compressed':'original';target.needsUpdate=true;
 }
 async function run(job){
  let source;
  try{
   const entry=entries[job.url];
   if(entry&&loadCompressed){
    try{source=await loadCompressed(entry,job.controller.signal);}
    catch(error){
     if(job.controller.signal.aborted)throw abandoned();
     fallbacks++;if(failures.length<32)failures.push({url:job.url,reason:String(error.message||error).slice(0,160)});
    }
   }
   if(!source)source=await loadOriginal(job.url,job.controller.signal);
   if(disposed||job.controller.signal.aborted){source.dispose();return;}
   publish(job.texture,source);if(source.isCompressedTexture)compressed++;completed++;
   // The parsed wrapper has never been rendered. Its shared image/mips are now
   // owned by the returned texture; no second GPU allocation is created.
   source.dispose();job.resolve(job.texture);
  }catch(error){if(!job.controller.signal.aborted)job.reject(error);}
  finally{active.delete(job);if((disposed||retireWhenIdle)&&active.size===0&&queued.length===0)releaseDecoder();pump();}
 }
 function pump(){
  while(!disposed&&active.size<concurrency&&queued.length){const job=queued.shift();active.add(job);peakActive=Math.max(peakActive,active.size);void run(job);}
 }
 function request(url){
  if(disposed)throw abandoned();
  if(queued.length+active.size>=TEXTURE_DELIVERY_BUDGET.maximumQueued)throw Error('Texture opening queue exceeded its fixed budget');
  const texture=new THREE.Texture(),controller=new AbortController();let resolve,reject;
  const promise=new Promise((a,b)=>{resolve=a;reject=b;});
  const job={url,texture,controller,resolve,reject};queued.push(job);pump();return {texture,promise};
 }
 return {
  load(url,onLoad,onProgress,onError){const job=request(url);void job.promise.then(onLoad,onError||(()=>{}));return job.texture;},
  loadAsync(url){return request(url).promise;},
  releaseWorkers(){retireWhenIdle=true;if(!active.size&&!queued.length)releaseDecoder();},
  get state(){return {disposed,active:active.size,queued:queued.length,completed,compressed,fallbacks,peakActive,failures:[...failures],...TEXTURE_DELIVERY_BUDGET};},
  dispose(){
   if(disposed)return;disposed=true;
   for(const job of [...queued,...active]){job.controller.abort();job.reject(abandoned());job.texture.dispose();}
   queued.length=0;releaseDecoder();
  },
 };
}

// Avoid trading network cost for GPU savings on the default drive.
export const compactTextures=Object.fromEntries(Object.entries(catalog.entries).filter(([,e])=>
 e.encodedBytes<e.sourceBytes&&e.gpuBytesBC7<e.rgbaBytesWithMips));

export function createRuntimeTextureDelivery(renderer,{enabled=true,selective=false}={}){
 const supported=enabled&&['texture-compression-bc','texture-compression-astc','texture-compression-etc2'].some(feature=>renderer.hasFeature(feature));
 if(!supported){const loader=new THREE.TextureLoader();loader.releaseWorkers=()=>{};loader.state={mode:'original',compressed:0,fallbacks:0};return loader;}
 const selected=selective?compactTextures:catalog.entries;
 let decoder=null,decoderModule=null,failed=false;const pending=new Set();
 const retire=()=>{if(decoder){decoder.dispose();decoder=null;}};
 const failDecoder=error=>{failed=true;for(const cancel of pending)cancel(error);pending.clear();retire();};
 const delivery=createTextureDelivery({entries:selected,releaseDecoder:()=>{
  for(const cancel of pending)cancel(new DOMException('Texture decoder retired','AbortError'));pending.clear();retire();
 },loadCompressed:async(entry,signal)=>{
  if(failed)throw Error('Texture decoder unavailable; using original artwork');
  const response=await fetch(catalog.root+'/'+entry.file,{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
  if(!response.ok)throw Error('Compressed texture unavailable ('+response.status+')');
  const buffer=await response.arrayBuffer();if(signal.aborted)throw signal.reason;
  // A content hash in the immutable filename is checked against the bytes, so
  // a stale/mixed package cannot silently become a different material.
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==entry.sha256)throw Error('Compressed texture hash mismatch');
  const {KTX2Loader}=await (decoderModule ||= import('three/addons/loaders/KTX2Loader.js'));
  if(failed||signal.aborted)throw Error('Texture decoder unavailable or request cancelled');
  decoder ||= new KTX2Loader().setTranscoderPath('/assets/texture-codecs/r187/').setWorkerLimit(TEXTURE_DELIVERY_BUDGET.decoders).detectSupport(renderer);
  let timer,cancel,acceptDecode=true;
  try{
   const timeout=new Promise((_,reject)=>{cancel=reject;pending.add(cancel);timer=setTimeout(()=>failDecoder(Error('Texture decode timed out')),TEXTURE_DELIVERY_BUDGET.decodeTimeoutMs);});
   const decoded=new Promise((resolve,reject)=>decoder.parse(buffer,texture=>{if(!acceptDecode||signal.aborted){texture.dispose();reject(new DOMException('Late texture decode','AbortError'));}else resolve(texture);},reject));
   const texture=await Promise.race([decoded,timeout]);
   if(!texture.isCompressedTexture){texture.dispose();throw Error('Adapter selected an uncompressed texture fallback');}
   if(texture.image.width!==entry.width||texture.image.height!==entry.height||texture.mipmaps.length!==entry.levels){texture.dispose();throw Error('Compressed texture dimensions or mip chain mismatch');}
   return texture;
  }finally{acceptDecode=false;clearTimeout(timer);pending.delete(cancel);}
 }});
 if(!selective)return delivery;
 // Keep ordinary files off the transcode queue. In particular a slow Basis
 // worker may not hold up the source road normal and other startup essentials.
 const original=new THREE.TextureLoader();
 const owner=url=>Object.hasOwn(selected,url)?delivery:original;
 return {
  load(url,...args){return owner(url).load(url,...args);},
  loadAsync(url,...args){return owner(url).loadAsync(url,...args);},
  releaseWorkers:()=>delivery.releaseWorkers(),
  dispose:()=>delivery.dispose(),
  get state(){return {...delivery.state,mode:'selective'};}
 };
}
