import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createTextureDelivery,TEXTURE_DELIVERY_BUDGET} from '../src/render/texture-delivery.js';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const raw=()=>new THREE.DataTexture(new Uint8Array(16),2,2);
const packed=()=>new THREE.CompressedTexture([{data:new Uint8Array(16),width:4,height:4}],4,4,THREE.RGBA_BPTC_Format);
{
 const waits=[],delivery=createTextureDelivery({concurrency:2,loadOriginal:()=>{const d=deferred();waits.push(d);return d.promise;}});
 const promises=Array.from({length:6},(_,i)=>delivery.loadAsync('asset'+i));
 assert.equal(waits.length,2);assert.equal(delivery.state.queued,4);
 for(let i=0;i<6;i++){waits[i].resolve(raw());await tick();assert.ok(delivery.state.active<=2);}
 (await Promise.all(promises)).forEach(t=>t.dispose());assert.equal(delivery.state.completed,6);assert.equal(delivery.state.queued,0);delivery.dispose();
}
{
 const d=deferred();let disposed=0;const source=packed();source.addEventListener('dispose',()=>disposed++);
 const delivery=createTextureDelivery({entries:{leaf:{}},loadCompressed:()=>d.promise});
 const loaded=deferred(),texture=delivery.load('leaf',loaded.resolve,undefined,loaded.reject);
 texture.wrapS=THREE.RepeatWrapping;texture.repeat.set(7,9);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
 d.resolve(source);assert.equal(await loaded.promise,texture);assert.equal(texture.isCompressedTexture,true);
 assert.equal(texture.source,source.source);assert.equal(texture.mipmaps,source.mipmaps);assert.equal(texture.flipY,false);
 assert.deepEqual(texture.repeat.toArray(),[7,9]);assert.equal(texture.wrapS,THREE.RepeatWrapping);assert.equal(texture.colorSpace,THREE.SRGBColorSpace);assert.equal(texture.anisotropy,8);
 assert.equal(disposed,1);assert.equal(delivery.state.compressed,1);
 let ownerDisposed=0;texture.addEventListener('dispose',()=>ownerDisposed++);delivery.dispose();assert.equal(ownerDisposed,0);texture.dispose();
}
{
 let originals=0;const delivery=createTextureDelivery({entries:{bad:{}},loadCompressed:async()=>{throw Error('corrupt');},loadOriginal:async()=>{originals++;return raw();}});
 const texture=await delivery.loadAsync('bad');assert.equal(originals,1);assert.equal(texture.isCompressedTexture,false);assert.equal(delivery.state.fallbacks,1);assert.equal(delivery.state.failures[0].reason,'corrupt');texture.dispose();delivery.dispose();
}
{
 const wait=deferred();let lateDisposed=0;const texture=raw();texture.addEventListener('dispose',()=>lateDisposed++);
 const delivery=createTextureDelivery({concurrency:1,loadOriginal:()=>wait.promise});
 const pending=Array.from({length:3},(_,i)=>assert.rejects(delivery.loadAsync('asset'+i),{name:'AbortError'}));
 delivery.dispose();delivery.dispose();await Promise.all(pending);assert.equal(delivery.state.queued,0);
 wait.resolve(texture);await tick();assert.equal(lateDisposed,1);assert.equal(delivery.state.active,0);assert.equal(delivery.state.completed,0);
 assert.throws(()=>delivery.loadAsync('late'),{name:'AbortError'});
}
{
 const d=deferred();const delivery=createTextureDelivery({concurrency:1,loadOriginal:()=>d.promise});
 const jobs=Array.from({length:TEXTURE_DELIVERY_BUDGET.maximumQueued},()=>assert.rejects(delivery.loadAsync('held'),{name:'AbortError'}));
 assert.throws(()=>delivery.loadAsync('overflow'),/fixed budget/);delivery.dispose();await Promise.all(jobs);d.resolve(raw());await tick();
}
console.log('texture delivery: bounded concurrency, identity/samplers, compressed fallback, cancellation and ownership passed');
