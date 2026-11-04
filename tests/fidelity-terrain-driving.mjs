import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';

// Real production vehicle physics at the former worst earthworks, in both
// directions. This supplements, rather than substitutes for, the ten rendered
// audit routes and makes no browser/GPU frame-rate claim.
const atlas=readAtlas(),m=atlas.manifest,
 world=Object.assign(Object.create(World.prototype),{county:atlas,seed:m.seedNumber,route:createCountyRoute(atlas),size:64}),
 drive=createCountyDriver(world),results=[];
const cases=[
 ['northeast valley realignment','regional-169',60,2900,11],
 ['northeast supported valley crossing','regional-155/part-2-1',0,1800,9],
 ['river bank-to-bank bridge','belt--8-4',2700,4700,10],
 ['Ash Basin former deep cutting','detour-5-1',0,2500,8],
 ['Black Fell exposed rock cutting','regional-80',350,1550,9],
];
for(const [name,id,start,end,speed] of cases){
 const road=atlas.roads.get(id);assert(road,`missing retained route ${id}`);
 const points=[];
 for(let i=road.start;i<road.start+road.count;i++){
  const p=i*8,s=atlas.points[p+3];if(s<start||s>end)continue;
  const x=atlas.points[p],z=atlas.points[p+2],q=atlas.surfacesNear(x,z,1).find(q=>q.edge===id);
  points.push({x,z,y:q?.surfaceY??atlas.points[p+1]+.055,width:road.width,id});
 }
 assert(points.length>10,`nontrivial route ${id}`);
 for(const reverse of [false,true]){
  const label=`${name} ${reverse?'return':'outward'}`;
  try{results.push(await drive(label,reverse?[...points].reverse():points,speed));}
  catch(error){results.push({name:label,completed:false,error:error.stack});}
  fs.mkdirSync('artifacts/fidelity-execution-2026-11-04',{recursive:true});
  fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/terrain-physics.json',JSON.stringify({atlas:m.sha256,kind:'Production vehicle/Jolt physics; no rendered frames or hardware FPS claim',results},null,2));
 }
}
console.log(JSON.stringify({passed:results.every(r=>r.completed),drives:results.length,maxError:Math.max(...results.filter(r=>r.completed).map(r=>r.maxError)),recoveries:results.reduce((n,r)=>n+(r.recoveries||0),0),failures:results.filter(r=>!r.completed).map(r=>({name:r.name,error:r.error}))},null,2));
assert(results.every(r=>r.completed),'all corrected terrain routes must remain driveable in both directions');
