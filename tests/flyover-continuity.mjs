import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {flyoverCells,flyoverApproaches} from '../src/flyover.js';
import {getBarrierCells} from '../src/roadside.js';

let evergreen=2166136261;for(const c of 'evergreen')evergreen=Math.imul(evergreen^c.charCodeAt(0),16777619);
const results=[];
for(const seed of [evergreen|0,1,2,12345,98765,66899,4729]){
 const world=Object.assign(Object.create(World.prototype),{seed});world.branchAt(0);
 let plan;for(let i=-1;i>=-40&&!plan;i--)plan=world.branches.plan(i);
 assert(plan,'a forward flyover must be discoverable');
 const cells=flyoverCells(world,plan.start,plan.end);let maxStep=0,maxGrade=0,minClearance=Infinity;
 for(let i=0;i<cells.length;i++){
  const cell=cells[i];
  if(i){const prev=cells[i-1];assert.equal(prev.z1,cell.z0,'no missing strip at a join');for(const [a,b]of [[2,0],[3,1],[5,4]])assert.deepEqual(prev.points[a],cell.points[b],'adjacent deck cells share identical endpoints');}
  for(const [a,b]of [[0,2],[1,3],[4,5]]){const p=cell.points[a],q=cell.points[b];maxStep=Math.max(maxStep,Math.abs(q[1]-p[1]));maxGrade=Math.max(maxGrade,Math.abs(q[1]-p[1])/Math.hypot(q[0]-p[0],2));}
  for(const [x,y,z]of cell.points){const d=Math.abs(x-world.roadCenter(z));assert(y>=world.groundHeightAt(x,z)-.05,'graded terrain must not pierce the asphalt');if(d<world.roadHalfWidth(z)-.2)minClearance=Math.min(minClearance,y-world.roadHeight(z));}
  if(cell.m.join&&cell.m.offset+cell.m.halfWidth>world.roadHalfWidth(cell.z0+1)+1&&cell.m.offset-cell.m.halfWidth<world.roadHalfWidth(cell.z0+1)){assert.equal(cell.m.rise,0,'diverge must be level until fully separate');assert(world.branchAccess(cell.m.side,cell.z0+1),'entrance is open');}
 }
 assert(maxStep<.30,'no sudden height step');assert(maxGrade<.13,'road plus ramp grade stays driveable');assert(minClearance>8.5,'full underpass clearance wherever the flyover overlaps the main road');
 const rails=getBarrierCells(world,plan.center-20,plan.center+20).filter(c=>c.branch);assert.equal(rails.length,40,'both rails continue across the entire overhead crossing');
 const signs=flyoverApproaches(plan);assert.equal(signs.length,4);for(const travel of [-1,1]){const pair=signs.filter(s=>s.travel===travel);assert(pair[0].decision===false&&pair[1].decision);assert((pair[1].z-pair[0].z)*travel>100);}
 results.push({seed,id:plan.id,entryKm:Math.abs(plan.end)/1000,maxStep,maxGrade,minClearance});
}
console.log(JSON.stringify({passed:true,results},null,2));
