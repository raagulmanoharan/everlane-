import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
const world=Object.assign(Object.create(World.prototype),{seed:2});world.branchAt(0);
const plan=world.branches.plan(-3),config=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).vehicleConfig;
assert(plan);const results=[];
for(const travel of [-1,1]){
 const start=travel<0?plan.end+40:plan.start-40,end=travel<0?plan.start-30:plan.end+30;
 const car=await createPhysics(world,world.roadCenter(start),start,config);
 const yaw=(travel>0?Math.PI:0)+Math.atan((world.roadCenter(start+1)-world.roadCenter(start-1))/2);
 car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)});
 for(let i=0;i<120;i++)car.step(1/60,new Set());let maxError=0,clearance=0;
 for(let i=0;i<8000;i++){
  const p=car.body.translation(),q=car.body.rotation(),speed=Math.abs(car.speed()),z=p.z+travel*(14+speed*.45),branch=world.branchAt(z),x=world.roadCenter(z)+(branch?.signedOffset||0);
  const heading=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),wanted=Math.atan2(-(x-p.x),-(z-p.z)),error=Math.atan2(Math.sin(wanted-heading),Math.cos(wanted-heading));
  const keys=new Set();if(speed<14)keys.add('gas');if(error>.017)keys.add('left');if(error<-.017)keys.add('right');car.step(1/60,keys);
  const actual=world.branchAt(p.z);maxError=Math.max(maxError,Math.abs(p.x-world.roadCenter(p.z)-(actual?.signedOffset||0)));
  if(Math.abs(p.z-plan.center)<3)clearance=p.y-world.roadHeight(p.z);
  if((p.z-end)*travel>0)break;
 }
 const p=car.body.translation();assert((p.z-end)*travel>0,'complete the entire ramp from ground level');assert(maxError<3);assert(clearance>9);assert.equal(car.recovery.count,0,'crossing must not rely on a reset');
 results.push({travel,maxError,clearance,resets:car.recovery.count});car.dispose();
}
console.log(JSON.stringify({passed:true,results},null,2));
