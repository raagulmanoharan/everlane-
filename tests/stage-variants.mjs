import assert from 'node:assert/strict';
import {vec4,uniform} from 'three/tsl';
import {TextureStage} from '../src/render/stage.js';

// A camera exit must reuse the original material/builder instead of rebuilding
// cached Fn code. All variants still submit into the same target and quad.
const strength=uniform(.4),driving=vec4(strength,0,0,1),photo=vec4(0,strength,0,1);
const stage=new TextureStage('Retained optics',driving,{variants:{photo}});
const target=stage.target,quad=stage.quad,geometry=quad.geometry,drivingMaterial=stage.material;
stage.setVariant('photo');const photoMaterial=stage.material;
assert.notEqual(drivingMaterial,photoMaterial);
assert.equal(drivingMaterial.fragmentNode,driving);assert.equal(photoMaterial.fragmentNode,photo);
const versions=[drivingMaterial.version,photoMaterial.version],draws=[];
const renderer={setRenderTarget:t=>assert.equal(t,target)};
quad.render=()=>draws.push(quad.material);
for(let i=0;i<8;i++){
 strength.value=i/8;
 assert.equal(stage.setVariant(),true);assert.equal(stage.material,drivingMaterial);stage.render(renderer);
 assert.equal(stage.setVariant('default'),false);
 assert.equal(stage.setVariant('photo'),true);assert.equal(stage.material,photoMaterial);stage.render(renderer);
 assert.equal(stage.quad,quad);assert.equal(stage.quad.geometry,geometry);assert.equal(stage.target,target);
 assert.equal(drivingMaterial.fragmentNode,driving);assert.equal(photoMaterial.fragmentNode,photo);
}
assert.deepEqual([drivingMaterial.version,photoMaterial.version],versions,'mode changes never invalidate compiled materials');
assert.equal(draws.length,16);assert(draws.every((material,i)=>material===(i%2?photoMaterial:drivingMaterial)));
assert.throws(()=>stage.setVariant('missing'),/Unknown stage variant/);assert.equal(stage.material,photoMaterial);
const disposed={target:0,driving:0,photo:0};
target.addEventListener('dispose',()=>disposed.target++);drivingMaterial.addEventListener('dispose',()=>disposed.driving++);photoMaterial.addEventListener('dispose',()=>disposed.photo++);
stage.dispose();stage.dispose();assert.deepEqual(disposed,{target:1,driving:1,photo:1});
console.log(JSON.stringify({passed:true,roundTrips:8,materials:2,targets:1,draws:16,graphVersionsUnchanged:true,disposedExactlyOnce:true,hardwareFpsMeasured:false}));
