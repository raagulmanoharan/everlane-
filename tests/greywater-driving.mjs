// Production Touring Jolt. Run separately from browser workload measurement.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {routePoints} from '../tools/world/drive-path.mjs';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {scenicDriveStart} from '../src/drive-starts.js';
import {greywaterChart,greywaterGrade,greywaterBed} from '../src/greywater.js';
import {surfaceDetailsAt,buildSurfaceDetails} from '../src/surface-details.js';
import {finishBuild} from '../src/cooperative.js';
import {COUNTY_ROAD_SUPPORT_MARGIN} from '../src/county-terrain-detail.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),
 {county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
const {offsets,length}=greywaterChart(county.roads);
assert(length>=1000&&length<1005);
const start=scenicDriveStart(world,'greywater');
assert(start&&start.index===1&&start.roadId.endsWith('88-2'));
const road=[],tiles=new Set();
let count=0;
for(const [id,start] of offsets){
 const path=routePoints(county,world,id);
 if(road.length)assert(Math.hypot(path[0].x-road.at(-1).x,path[0].z-road.at(-1).z)<.05);
 road.push(...path);
 const r=county.roads.get(id),p=county.points;
 for(let i=r.start;i<r.start+r.count;i++){
   const a=i*8,limit=r.width/2+COUNTY_ROAD_SUPPORT_MARGIN;
   for(const side of [-1,1])for(const distance of [0,1.8,r.width/2,limit]){
     const lateral=side*distance,h=p[a+1]-.2;
     assert.equal(greywaterGrade(h,{lateral,s:p[a+3],y:p[a+1]},start),h);
     count++;
   }
   const cx=Math.round(p[a]/64),cz=Math.round(p[a+2]/64);
   for(let x=cx-2;x<=cx+2;x++)for(let z=cz-2;z<=cz+2;z++){
     if(greywaterBed(county,x,z))tiles.add(x+','+z);
   }
 }
}
assert.equal(tiles.size,county.greywater.size);
let rocks=0,ferns=0,trees=0,minClear=Infinity;
for(const key of tiles){
 const [cx,cz]=key.split(',').map(Number);
 const physical=finishBuild(buildSurfaceDetails(world,cx,cz,true));
 assert.equal(physical.ferns,null);
 const visual=buildSurfaceDetails(world,cx,cz);
 if(!visual.next().done){
   visual.return();
   assert.equal(physical.ferns,null,'cancelled visual build must not publish partial ferns');
 }
 const details=surfaceDetailsAt(world,cx,cz);
 assert.equal(details.rocks,physical.rocks);
 assert(Array.isArray(details.ferns));
 for(const r of details.rocks.filter(r=>r.outcrop)){
   const clearance=world.roadClearance(r.x,r.z,r.radius*2)-r.radius*1.42;
   assert(clearance>=2);
   minClear=Math.min(minClear,clearance);
   rocks++;
 }
 for(const f of details.ferns){
   assert(world.roadClearance(f.x,f.z)>=2.5);
   ferns++;
 }
 for(const t of world.treesAt(cx,cz).filter(t=>String(t.id).startsWith('greywater:'))){
   assert(world.roadClearance(t.wx,t.wz,t.height)>=5.4);
   trees++;
 }
}
console.log({length,count,rocks,ferns,trees,minClear});
assert(rocks>30&&ferns>20&&trees>25);
const drive=createCountyDriver(world);
for(const direction of [1,-1]){
 const result=await drive('Greywater '+direction,direction===1?road:[...road].reverse(),14);
 assert(result.completed&&result.finalContacts===4&&result.recoveries===0);
}
