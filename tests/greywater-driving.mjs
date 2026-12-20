// Production Touring Jolt. Run separately from browser workload measurement.
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {coastalVerge} from '../src/coastal-verge.js';
import {createBankDetails} from '../src/bank-details.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {routePoints} from '../tools/world/drive-path.mjs';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {driveStartPose,scenicDriveStart} from '../src/drive-starts.js';
import {roadStation} from '../src/narrative/turnouts.js';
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
let colonies=0,shards=0,minimumVergeClearance=Infinity,rocks=0,ferns=0,trees=0,minClear=Infinity,maxSpan=0;
const forms=new Set(),crowns=new Map(),matrix=new Matrix4(),vertex=new Vector3();
const banks=createBankDetails({county,mossMap:null,mossNormals:null,fernMap:null});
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
 const outcrops=details.rocks.filter(r=>r.outcrop);
 const group=new Group();
 banks.populate(group,outcrops,[],cx,cz);
 assert.equal(group.children.length,outcrops.length?1:0,'one instanced draw per occupied bank');
 const mesh=group.userData.outcrops;
 for(const [index,r] of outcrops.entries()){
   mesh.getMatrixAt(index,matrix);
   const pos=mesh.geometry.attributes.position;
   assert(matrix.determinant()>0);
   const size=vertex.setFromMatrixScale(matrix);
   forms.add(Math.round(20*size.x/size.z));
   let low=Infinity,high=-Infinity;
   for(let j=0;j<pos.count;j++){
     vertex.fromBufferAttribute(pos,j).applyMatrix4(matrix);
     const span=Math.hypot(vertex.x+cx*64-r.x,vertex.z+cz*64-r.z)/r.radius;
     maxSpan=Math.max(maxSpan,span);
     assert(span<=1.42,'projected vertex outside the surveyed setback');
     low=Math.min(low,vertex.y);
     high=Math.max(high,vertex.y);
   }
   const ground=world.groundHeightAt(r.x,r.z);
   assert(low<ground&&ground<high,'stone must straddle its contact elevation');
   const clearance=world.roadClearance(r.x,r.z,r.radius*2)-r.radius*1.42;
   assert(clearance>=2);
   minClear=Math.min(minClear,clearance);
   rocks++;
 }
 if(details.ferns.length){
   const terrain=world.terrainGeometry(cx*64,cz*64,64,16);
   const source=JSON.stringify(details),chips=[];
   const plants=finishBuild(coastalVerge(terrain,cx*64,cz*64,details.ferns,chips));
   assert.equal(JSON.stringify(details),source,'decorations must not enter collision cache');
   assert.deepEqual(plants,finishBuild(coastalVerge(terrain,cx*64,cz*64,details.ferns,[])));
   colonies+=plants.length;shards+=chips.length;
   for(const group of [chips,plants])for(const p of group){
     const gap=world.roadClearance(p.x,p.z)-p.radius*(group===chips?1:1.12);
     minimumVergeClearance=Math.min(minimumVergeClearance,gap);
     assert(gap>.30,'verge extends across road');
     const buried=world.groundHeightAt(p.x,p.z)-p.y;
     assert(buried>0&&buried<.09,'verge root must meet rendered surface');
   }
   terrain.dispose();
 }
 for(const f of details.ferns){
   assert(world.roadClearance(f.x,f.z)>=2.5);
   ferns++;
 }
 for(const t of world.treesAt(cx,cz).filter(t=>String(t.id).startsWith('greywater:'))){
   assert(world.roadClearance(t.wx,t.wz,t.height)>=5.4);
   if(t.coverOnly)crowns.set(t.preset,(crowns.get(t.preset)||0)+1);
   trees++;
 }
}
banks.dispose();
assert(colonies>ferns*2&&shards>0);
console.log({length,count,rocks,ferns,colonies,shards,minimumVergeClearance,trees,minClear,maxSpan,aspectBins:forms.size,crowns:Object.fromEntries(crowns)});
assert(forms.size>=6,'outcrops collapsed to one section');
assert(crowns.size>=8,'upper bank lost its mixed crown and age classes');
assert(rocks>30&&ferns>20&&trees>25);
const drive=createCountyDriver(world);
for(const direction of [1,-1]){
 const result=await drive('Greywater '+direction,direction===1?road:[...road].reverse(),14);
 assert(result.completed&&result.finalContacts===4&&result.recoveries===0);
}

// --creek adds both travel lanes across Saw Creek, including the approach
// and exit on solid ground. Never reposition the car at either landing.
if(process.argv.includes('--creek')){
 const id='peninsula-sound',r=county.roads.get(id),span=r.engineeredSpans[1];
 assert.equal(r.width,7.6);
 for(const direction of [1,-1]){
   const path=[];
   for(let index=692;index<=810;index++){
     const p=roadStation(county,id,index,direction,1.8);
     const surface=world.driveSurfaceAt(p.x,p.z,p.y+1.2);
     assert.equal(surface?.edge,id,`missing Saw Creek road at ${index}`);
     if(index===710||index===792){
       const pose=driveStartPose(county,{road:id,index},direction);
       assert(pose&&Math.hypot(pose.x-p.x,pose.z-p.z,pose.y-surface.surfaceY)<.02,
         `invalid Saw Creek lane start at ${index} direction ${direction}`);
       assert.equal(surface.structure,'ground');
     }
     if(index===735||index===767)assert.equal(surface.structure,'deck');
     path.push({...p,y:surface.surfaceY,width:r.width});
   }
   assert(path[0].s<span.from&&path.at(-1).s>span.to);
   const result=await drive('Saw Creek '+direction,direction===1?path:path.reverse(),14,{trackImpacts:true});
   assert(result.completed&&result.finalContacts===4&&result.recoveries===0);
   assert.equal(result.maxFlight,0);
   assert(result.maxError<.5,`Saw Creek lane error ${result.maxError} m`);
   assert.deepEqual(result.strikes,{impacts:0,scrapeTicks:0});
 }
}
