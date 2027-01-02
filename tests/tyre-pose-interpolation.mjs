import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {createVehiclePose} from '../src/vehicle-pose.js';
let step=0;
const angle=()=>step?.04:Math.PI*2-.04,axis=new Vector3(1,0,0);
const body={translation:()=>({x:0,y:step,z:0}),rotation:()=>({x:0,y:0,z:0,w:1})};
const physics={body,step(){step++;},wheelState:()=>({wheels:[{radius:.35,rotation:angle(),steering:0,suspensionLength:.50-step*.1,contact:true,
 connection:{x:.8,y:-.2,z:1},axle:{x:.8,y:-.70+step*.1,z:1},orientation:new Quaternion().setFromAxisAngle(axis,angle()).toJSON().reduce((out,v,i)=>(out["xyzw"[i]]=v,out),{})}]})};
const pose=createVehiclePose(physics);pose.step(1/60,new Set());
const wheel=pose.sample(.5).wheels[0], q=new Quaternion().fromArray(wheel.orientation);
assert(Math.abs(wheel.axle.y+.65)<1e-8);
assert(Math.abs(Math.sin(wheel.rotation))<1e-8);
assert(Math.abs(q.dot(new Quaternion()))>.9999,'spin must not jump backwards at the 2π seam');
assert(pose.sample(.6).wheels[0]===wheel,'reuse render wheel allocations');
console.log('PASS Jolt axle and orientation interpolate without a wheel-spin seam');

// A stall must keep the last two fixed poses, including a reset in the
// last step. Neither an empty refresh nor a catch-up may advance twice.
const controls=new Set();
for(const n of [0,1,2,6,12]){
 for(const resetAt of [0,n-1,n]){
  const run=batched=>{
   step=0;
   const recovery={count:0};
   const p=createVehiclePose({...physics,recovery,step(dt,input){
    assert.equal(input,controls);
    if(++step===resetAt)recovery.count++;
   }});
   if(batched)p.step(1/60,controls,n);
   else for(let i=0;i<n;i++)p.step(1/60,controls);
   assert.equal(step,n);
   return [0,.25,1].map(t=>structuredClone(p.sample(t)));
  };
  assert.deepEqual(run(true),run(false));
 }
}
