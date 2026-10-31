import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../src/world.js';
import { createPhysics } from '../src/physics.js';
import { billboardVariant } from '../src/billboards.js';
const world=Object.assign(Object.create(World.prototype),{seed:2});
let min=Infinity,max=0,last;
for(let z=-100000;z<=0;z+=10){const w=world.roadHalfWidth(z);min=Math.min(min,w);max=Math.max(max,w);if(last!==undefined)assert(Math.abs(w-last)<.15,'width must transition smoothly');last=w;}
assert(min<7.5&&max>9.2,'roads include narrow and highway sections');
world.branchAt(0);let branch;for(let i=-30;i<=0;i++){const p=world.branches.plan(i);if(p){branch=p;break;}}assert(branch,'seeded route should have a side road');
const other=Object.assign(Object.create(World.prototype),{seed:2});assert.deepEqual(other.branchAt(branch.center),world.branchAt(branch.center),'branch placement is deterministic');
for(let z=branch.start+80;z<branch.end-80;z+=10){const b=world.branchAt(z),x=world.roadCenter(z)+b.side*b.offset;assert(Number.isFinite(world.heightAt(x,z)),'flyover ground is finite');assert(world.branchExcludes(x,z,.2)||b.offset+b.halfWidth<=world.roadHalfWidth(z),'branch excludes vegetation');}
// Junctions must have a long, gradual approach and an open barrier through the merge.
assert(branch.length>=620,'split needs room for gradual highway tapers');
let mergeSamples=0;for(let z=branch.start;z<branch.end;z+=2){const b=world.branchAt(z),next=world.branchAt(z+1);if(b&&next)assert(Math.abs(next.signedOffset-b.signedOffset)<.5,'branch departure changes direction gradually');if(b&&world.branchAccess(b.side,z)){mergeSamples++;assert.equal(world.barrierAt(b.side,z).kind,'none','barriers cannot block the diverge or gore');}}
assert(mergeSamples>20,'junction includes an open merge');
const config=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url),'utf8')).vehicleConfig;
const start=branch.end+30,p=await createPhysics(world,world.roadCenter(start),start,config);for(let i=0;i<120;i++)p.step(1/60,new Set());let maxError=0,crossingClearance=null;
for(let i=0;i<80*60;i++){const pos=p.body.translation(),q=p.body.rotation(),v=Math.abs(p.speed()),tz=pos.z-(14+v*.45),b=world.branchAt(tz),tx=world.roadCenter(tz)+(b?.signedOffset||0),yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),wanted=Math.atan2(-(tx-pos.x),-(tz-pos.z)),error=Math.atan2(Math.sin(wanted-yaw),Math.cos(wanted-yaw)),keys=new Set();if(v<14)keys.add('gas');if(error>.017)keys.add('left');if(error<-.017)keys.add('right');p.step(1/60,keys);if(Math.abs(pos.z-branch.center)<3)crossingClearance=pos.y-world.roadHeight(pos.z);const actual=world.branchAt(pos.z);maxError=Math.max(maxError,Math.abs(pos.x-world.roadCenter(pos.z)-(actual?.signedOffset||0)));if(pos.z<branch.start-20)break;}
assert(p.body.translation().z<branch.start-20,'car can drive the complete side road');assert(maxError<4,'car stays on the side road');assert(crossingClearance>9,'car is physically on the elevated deck over the crossing');p.dispose();
const lowerStart=branch.center+45,lower=await createPhysics(world,world.roadCenter(lowerStart),lowerStart,config);for(let i=0;i<120;i++)lower.step(1/60,new Set());for(let i=0;i<1200&&lower.body.translation().z>branch.center-45;i++){const pos=lower.body.translation(),q=lower.body.rotation(),v=Math.abs(lower.speed()),tz=pos.z-14,tx=world.roadCenter(tz),yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),wanted=Math.atan2(-(tx-pos.x),-(tz-pos.z)),e=Math.atan2(Math.sin(wanted-yaw),Math.cos(wanted-yaw)),keys=new Set();if(v<10)keys.add('gas');if(e>.017)keys.add('left');if(e<-.017)keys.add('right');lower.step(1/60,keys);assert(pos.y-world.roadHeight(pos.z)<3,'vehicle remains on lower carriageway');}assert(lower.body.translation().z<branch.center-45,'lower carriageway passes under flyover');lower.dispose();
const signs=Array.from({length:32},(_,i)=>billboardVariant(42,i));assert(new Set(signs.map(s=>JSON.stringify(s))).size>25,'signs vary');
console.log(JSON.stringify({passed:true,width:[min,max],branch:branch.id,maxDrivingError:maxError,signVariants:new Set(signs.map(s=>JSON.stringify(s))).size}));
