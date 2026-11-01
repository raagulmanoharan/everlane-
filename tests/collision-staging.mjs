import assert from 'node:assert/strict';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';

const car=await createJoltVehicle({},0,2,0),{sim,body}=car;
const floor=ColliderDesc.trimesh(
  new Float32Array([-10,0,-10,10,0,-10,-10,0,10,10,0,10]),
  new Uint32Array([0,2,1,2,3,1]),
).setFriction(1);
const vertices=[],indices=[];
for(let z=0;z<=16;z++)for(let x=0;x<=16;x++)vertices.push(x-8,0,z-8);
for(let z=0;z<16;z++)for(let x=0;x<16;x++){
  const a=z*17+x,b=a+17;indices.push(a,b,a+1,b,b+1,a+1);
}
const largeFloor=ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(indices));
const step=count=>{for(let i=0;i<count;i++)sim.step();};
const reset=()=>{body.setTranslation({x:0,y:2,z:0});body.setRotation({x:0,y:0,z:0,w:1});body.setLinvel({x:0,y:0,z:0});body.setAngvel({x:0,y:0,z:0});};
try{
  // Stopping a partly prepared shape must release its temporary Jolt objects.
  for(let i=0;i<10;i++){const cancelled=sim.prepareCollider(largeFloor);assert.equal(cancelled.next().done,false);cancelled.return();}
  const task=sim.prepareCollider(floor);let result,yields=0;
  do{result=task.next();if(!result.done)yields++;}while(!result.done);
  assert(yields>0,'mesh preparation should yield');
  step(120);
  assert(body.translation().y<-.5,'a staged body must not collide before publication');
  reset();sim.activateCollider(result.value);step(180);
  assert(body.translation().y>.3,'the published body must support the vehicle');
  sim.removeCollider(result.value);reset();step(120);
  assert(body.translation().y<-.5,'a removed collision body must not remain active');
  console.log('Collision staging passed: cancellation, inactive preparation, publication and removal.');
}finally{sim.free();}
