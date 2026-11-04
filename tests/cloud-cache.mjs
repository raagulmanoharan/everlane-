import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCloudField,CLOUD_FIELD} from '../src/cloud-field.js';

// Exercise publication and state restoration, not GPU timing or visual quality.
const OriginalWorker=globalThis.Worker;let workersDisposed=0;
globalThis.Worker=class{postMessage(){queueMicrotask(()=>this.onmessage({data:{data:new Uint8Array(16).fill(128),size:2}}));}terminate(){workersDisposed++;}};
function mockRenderer(precision){
 let target={name:'main'},viewport=new THREE.Vector4(3,4,640,400),scissor=new THREE.Vector4(8,9,320,200),scissorTest=false;
 const calls=[];
 return{extensions:{has:()=>precision},calls,autoClear:true,getRenderTarget:()=>target,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,getScissorTest:()=>scissorTest,getViewport:v=>v.copy(viewport),getScissor:v=>v.copy(scissor),setRenderTarget:t=>target=t,setViewport:(...v)=>viewport.copy(v.length===1?v[0]:new THREE.Vector4(...v)),setScissor:(...v)=>scissor.copy(v.length===1?v[0]:new THREE.Vector4(...v)),setScissorTest:v=>scissorTest=v,render:(scene)=>{calls.push({target,scissor:scissor.toArray(),clock:scene.children[0].material.uniforms.clock.value,origin:scene.children[0].material.uniforms.origin.value.toArray()});}};
}
try{
 for(const precision of [false,true]){
  const renderer=mockRenderer(precision),field=await createCloudField(renderer,'test'),source={clock:{value:0},sun:{value:new THREE.Vector3(1,1,0)},cloudCover:{value:.96},weather:{value:.3}},position=new THREE.Vector3(20,40,60);
  field.update(source,position,true);const initial=field.current.value,oldTarget=renderer.getRenderTarget();
  assert.equal(field.state.rayPixelsPerFrame,8192);assert.equal(field.state.stepPixelsPerFrame,524288);assert.equal(field.state.cacheBytes,precision?12582912:6291456);
  assert.equal(initial.type,precision?THREE.HalfFloatType:THREE.UnsignedByteType);
  for(let frame=1;frame<=CLOUD_FIELD.strips;frame++){
   source.clock.value=frame;position.x+=1;field.update(source,position);
   if(frame<CLOUD_FIELD.strips)assert.equal(field.current.value,initial,'unfinished strips cannot be exposed as a complete panorama');
  }
  assert.notEqual(field.current.value,initial);assert.equal(field.previous.value,initial);assert.equal(field.blend.value,0);
  assert(renderer.calls.slice(1).every(c=>c.clock===1&&c.origin[0]===21),'all strips share one frozen weather/origin sample');
  assert.equal(renderer.calls.length,65);assert.equal(renderer.getRenderTarget(),oldTarget);assert.equal(renderer.autoClear,true);assert.equal(renderer.getScissorTest(),false);
  assert.deepEqual(renderer.getViewport(new THREE.Vector4()).toArray(),[3,4,640,400]);assert.deepEqual(renderer.getScissor(new THREE.Vector4()).toArray(),[8,9,320,200]);
  field.update(source,position);assert.equal(renderer.calls.length,65,'static QA views do not rebuild the cache');
  field.dispose();
 }
 assert.equal(workersDisposed,2);
}finally{globalThis.Worker=OriginalWorker;}
console.log('Cloud cache: bounded half-float/fallback storage, frozen strip inputs, atomic panorama publication and renderer state restoration passed.');
