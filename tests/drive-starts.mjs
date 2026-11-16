import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {DRIVE_STARTS,DRIVE_HISTORY_KEY,DRIVE_HISTORY_LENGTH,driveStartPose,chooseDriveStart} from '../src/drive-starts.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
const memory=new Map(),storage={getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)};
let state=4721;const random=()=>((state=(state*1664525+1013904223)>>>0)/2**32);
const history=[],seen=new Set();
for(let i=0;i<100;i++){
 const p=chooseDriveStart(county,new URLSearchParams(),{storage,random});
 assert(p);assert(!history.slice(-DRIVE_HISTORY_LENGTH).includes(p.id),'do not repeat recent regions');history.push(p.id);seen.add(p.id);
 assert.equal(JSON.parse(memory.get(DRIVE_HISTORY_KEY)).length,Math.min(DRIVE_HISTORY_LENGTH,i+1));
}
assert.equal(seen.size,DRIVE_STARTS.length);
for(const key of ['qa','seed','destination','route','mood']){
 const previous=memory.get(DRIVE_HISTORY_KEY);
 assert.equal(chooseDriveStart(county,new URLSearchParams(`${key}=example`),{storage,random}),null);
 assert.equal(memory.get(DRIVE_HISTORY_KEY),previous,'explicit links do not consume random-start history');
}
for(const saved of ['null','{}','broken','[false,123,null]',JSON.stringify(['forest-circuit','west-coast','north-fell','greyhaven-approach']),JSON.stringify(DRIVE_STARTS.map(s=>s.id))]){
 memory.set(DRIVE_HISTORY_KEY,saved);assert(chooseDriveStart(county,new URLSearchParams(),{storage,random}));
}
assert(chooseDriveStart(county,new URLSearchParams(),{storage:{getItem(){throw Error('blocked')},setItem(){throw Error('quota')}},random}));
// Retiring an address must not strand selection behind the recent-history filter.
const retained=DRIVE_STARTS[0],partial=Object.create(county);
partial.roads=new Map([[retained.road,county.roads.get(retained.road)]]);
memory.set(DRIVE_HISTORY_KEY,JSON.stringify([retained.id]));
assert.equal(chooseDriveStart(partial,new URLSearchParams(),{storage,random}).id,retained.id);
partial.roads=new Map();assert.equal(chooseDriveStart(partial,new URLSearchParams(),{storage,random}),null);

const drive=createCountyDriver(world),results=[];
for(const start of DRIVE_STARTS)for(const direction of [1,-1]){
 const pose=driveStartPose(county,start,direction);assert(pose,`${start.id} has a safe start`);
 const road=county.roads.get(start.road),p=county.points,path=[];
 let length=0,previous;
 for(let j=start.index;j>0&&j<road.count-1&&length<320;j+=direction){
  const i=(road.start+j)*8,dx=p[i+8]-p[i],dz=p[i+10]-p[i+2],l=Math.hypot(dx,dz),lane=Math.min(1.8,road.width*.25);
  const point={x:p[i]+dz/l*direction*lane,z:p[i+2]-dx/l*direction*lane,width:road.width};
  const surface=county.candidates(point.x,point.z).find(q=>q.edge===road.id);
  assert(surface&&surface.structure==='ground');assert.equal(county.waterLevelAt(point.x,point.z),null);
  point.y=surface.surfaceY;
  assert(Math.abs(world.driveSurfaceAt(point.x,point.z,point.y+1.2).surfaceY-point.y)<.2,'spawn uses the physical road');
  if(previous)length+=Math.hypot(point.x-previous.x,point.z-previous.z);previous=point;path.push(point);
 }
 assert(length>=300,'at least 300 m of continuous opening road');
 let sightline=0,target=path[0];
 for(let j=1;j<path.length&&sightline<160;j++){sightline+=Math.hypot(path[j].x-path[j-1].x,path[j].z-path[j-1].z);target=path[j];}
 const dx=path[1].x-path[0].x,dz=path[1].z-path[0].z;
 const departure=Math.abs((target.x-path[0].x)*dz-(target.z-path[0].z)*dx)/Math.hypot(dx,dz);
 assert(departure>6,`${start.id} ${direction}: opening bend must read in a 160 m fog-visible sightline (${departure})`);
 assert(Math.hypot(path[0].x-pose.x,path[0].z-pose.z)<.001);
 const result=await drive(`${start.id} ${direction===1?'outbound':'return'}`,path,16);
 results.push(result);console.log(JSON.stringify({start:start.id,direction,completed:result.completed,metres:result.length,recoveries:result.recoveries,maxError:result.maxError}));
}
fs.mkdirSync('artifacts/selective-starts',{recursive:true});
fs.writeFileSync('artifacts/selective-starts/start-drives.json',JSON.stringify({scope:'Actual Jolt controls, no intermediate pose writes. Physics journeys, not rendered journeys.',randomSelections:100,starts:DRIVE_STARTS.length,results},null,2));
