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
frames(6);assert.deepEqual(faces,[0,1,2,4,5]);
frames(60);assert.equal(faces.length,5);
assert.equal(probe.state.strength,1);
frames(60,true,false,.32);
const full=faces.length-5;
frames(60,true,true,.32);
assert.ok(faces.length-5-full<full);
frames(120,true,true,.9);
assert.equal(probe.state.strength,1,'high speed is not a relocation');
assert(!faces.includes(3));
frames(1,false);assert.equal(probe.state.strength,0);
position.x+=350;frames(1);assert.equal(faces.at(-1),0);
assert.equal(probe.state.strength,0);
renderer.render=()=>{throw Error('lost');};
assert.throws(()=>frames(1),/lost/);
assert.equal(bound,prior);
probe.dispose();
console.log('Coachwork proxy, five contributing faces, throttling, parking, cabin, relocation and target restoration passed.');

// A live capture may never be sampled while the next sweep is in flight.
// Include a shop, ordinary house and a remote building outside the box.
const lot={width:12,depth:8,height:10,x:13,z:4,y:2,angle:Math.PI/4};
const group={position:new Vector3(),userData:{terraces:[lot],buildings:[{...lot,x:27},{...lot,x:800}]}};
const resident=new Map([['street',{group}]]);
const moving=createCoachworkProbe(renderer);
moving.bind(new Mesh(),trees,resident);
let target,passes=0;
const completed=new Set(),released=new Set();
renderer.render=(scene,camera)=>{
  const walls=scene.getObjectByName('Resident walls in glass');
  assert.equal(walls.count,resident.size?2:0);
  if(!passes){
    assert.equal(walls.instanceMatrix.array[12],lot.x);
    assert.equal(walls.instanceMatrix.array[13],lot.y+lot.height/2);
  }
  if(passes%5===0)target=bound;
  assert.equal(bound,target);
  assert.equal(side,[0,1,2,4,5][passes%5]);
  if(!completed.has(target)){
    completed.add(target);
    target.addEventListener('dispose',event=>released.add(event.target));
  }
  passes++;
};
const eye=new Vector3();
for(let i=0;i<36;i++){
  const {front,cycles}=moving.state;
  eye.x+=.48;
  moving.update(1/30,eye,true,false);
  assert.notEqual(moving.state.back,moving.state.front);
  if(cycles===moving.state.cycles)assert.equal(moving.state.front,front);
  else{
    assert.equal(passes%5,0);
    assert.notEqual(moving.state.front,front);
    if(cycles)assert.equal(moving.state.blend,0);
    resident.clear();
  }
}
assert.equal(completed.size,3);
assert.equal(moving.state.buildings,0);
assert(moving.state.cycles>=5);
moving.update(1/30,eye,false,false);
passes=Math.ceil(passes/5)*5; // Discard a half-written sweep on a camera cut.
moving.update(1/30,eye,true,false);
assert.equal(moving.state.strength,0);
assert.equal(moving.state.cycles,0);
moving.dispose();
assert.equal(released.size,3);
