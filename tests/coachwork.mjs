import assert from 'node:assert/strict';
import {Vector3,Mesh,WebGPUCoordinateSystem} from 'three/webgpu';
import {createCoachworkProbe} from '../src/render/coachwork.js';
const faces=[],prior={};
let bound=prior,side=2,level=0;
const renderer={coordinateSystem:WebGPUCoordinateSystem,
  getRenderTarget:()=>bound,getActiveCubeFace:()=>side,getActiveMipmapLevel:()=>level,
  setRenderTarget(target,face,mip=0){bound=target;side=face;level=mip;},
  render(scene,camera){
    assert.ok(camera.userData.foliageProxy);
    assert.equal(scene.children.length,3);
    assert.equal(scene.children[1].geometry,trees[0].geometry);
    assert.equal(scene.children[2].visible,false);
    assert.ok(bound.isCubeRenderTarget);faces.push(side);
  }};
const probe=createCoachworkProbe(renderer),trees=[new Mesh(),new Mesh()];
trees[1].visible=false;
probe.bind(new Mesh(),trees);
const position=new Vector3(3000,0,-4000);
function frames(n,exterior=true,reduced=false,step=0){
  for(let i=0;i<n;i++){
    const before=faces.length;
    position.z+=step;probe.update(1/60,position,exterior,reduced);
    assert.ok(faces.length-before<=1);
    assert.equal(bound,prior);assert.equal(side,2);
  }
}
frames(60,false);assert.equal(faces.length,0);
frames(6);assert.deepEqual(faces,[0,1,2,3,4,5]);
frames(60);assert.equal(faces.length,6);
assert.equal(probe.state.strength,1);
frames(60,true,false,.32);
const full=faces.length-6;
frames(60,true,true,.32);
assert.ok(faces.length-6-full<full);
frames(120,true,true,.9);
assert.equal(probe.state.strength,1,'high speed is not a relocation');
frames(1,false);assert.equal(probe.state.strength,0);
position.x+=350;frames(1);assert.equal(faces.at(-1),0);
assert.equal(probe.state.strength,0);
renderer.render=()=>{throw Error('lost');};
assert.throws(()=>frames(1),/lost/);
assert.equal(bound,prior);
probe.dispose();
console.log('Coachwork proxy, six faces, throttling, parking, cabin, relocation and target restoration passed.');
