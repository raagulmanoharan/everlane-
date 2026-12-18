import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {junctionApron,containsRoadPolygon} from '../src/junction-apron.js';
import {roadHeightOn} from '../src/road-paving.js';
import {countyProfileWeight,countyCrossSectionRise} from '../src/county-road-profile.js';

// Use the shipped atlas: sampled apron boundaries, stacked roads and render
// records must remain deterministic as height-only queries evict cache entries.
const county=readAtlas(),m=county.manifest,p=county.points;
const anchor=m.districtLots.find(l=>l.id==='mere-city:lot:22841');
assert(anchor,'released dense-city parcel exists');
const probes=[];
for(const road of m.roads){
 if(!road.junction)continue;
 const k=road.start*8;
 if(Math.hypot(p[k]-anchor.x,p[k+2]-anchor.z)>600)continue;
 for(const cell of county.cellItemsForRoad(road.id,{profiled:false})){
  for(const q of cell.points)probes.push([q[0],q[2]],[q[0]+1e-6,q[2]-1e-6]);
  if(probes.length>=160)break;
 }
 if(probes.length>=160)break;
}
let decks=0;
deckRoads:for(const road of m.roads)for(let i=road.start;i<road.start+road.count-1;i++){
 const k=i*8;if(!(p[k+6]&4))continue;
 probes.push([p[k],p[k+2]]);
 if(++decks===20)break deckRoads;
}
assert(probes.length>=160&&decks===20,'cover real apron boundaries and elevated crossings');
// Keep a complete projection reference independent of the cheap membership
// gate. Build only the grid buckets touched by this fixture, using the released
// atlas order. This catches changed width thresholds, apron acceptance, crowned
// descriptor fields, equal-distance choices and stable road ordering.
const membershipQueries=[...probes];
for(let x=-7072;x<=-7008;x+=8)for(let z=-23968;z<=-23904;z+=8)membershipQueries.push([x,z]);
for(const road of m.roads){
 const k=road.start*8;if(Math.hypot(p[k]+7040,p[k+2]+23936)>150)continue;
 const i=road.start+Math.floor((road.count-2)/2),a=i*8,b=a+8;
 const x=(p[a]+p[b])*.5,z=(p[a+2]+p[b+2])*.5;
 for(const side of [-1,1])for(const epsilon of [-1e-6,0,1e-6]){
  const d=side*(road.width*.5+.6+epsilon);
  membershipQueries.push([x+p[a+5]*d,z-p[a+4]*d]);
 }
 if(membershipQueries.length>300)break;
}
// Exercise the same exact projections outside the city: curved highways,
// junction fans and distant regional roads across the released county.
for(let r=0;r<m.roads.length;r+=211){
 const road=m.roads[r],i=road.start+Math.floor((road.count-2)/2),a=i*8,b=a+8;
 const x=(p[a]+p[b])*.5,z=(p[a+2]+p[b+2])*.5;
 for(const offset of [-road.width*.5-.600001,0,road.width*.5+.600001])membershipQueries.push([x+p[a+5]*offset,z-p[a+4]*offset]);
}
const key=(x,z)=>`${x},${z}`,referenceGrid=new Map(),roadAt=new Map(),junctions=new Map(m.junctions.map(j=>[j.id,j]));
for(const [x,z]of membershipQueries)for(let ix=Math.floor((x-96)/128);ix<=Math.floor((x+96)/128);ix++)for(let iz=Math.floor((z-96)/128);iz<=Math.floor((z+96)/128);iz++)referenceGrid.set(key(ix,iz),[]);
for(const road of m.roads)for(let i=road.start;i<road.start+road.count-1;i++){
 const a=i*8,b=a+8,j=p[a+6]&32?junctions.get(road.junction):null,
  xs=j?[p[a],p[b],j.x]:[p[a],p[b]],zs=j?[p[a+2],p[b+2],j.z]:[p[a+2],p[b+2]];
 for(let ix=Math.floor((Math.min(...xs)-road.width*.5)/128);ix<=Math.floor((Math.max(...xs)+road.width*.5)/128);ix++)for(let iz=Math.floor((Math.min(...zs)-road.width*.5)/128);iz<=Math.floor((Math.max(...zs)+road.width*.5)/128);iz++){
  const bucket=referenceGrid.get(key(ix,iz));if(bucket){bucket.push(i);roadAt.set(i,road);}
 }
}
const clamp=v=>Math.max(0,Math.min(1,v)),mix=(a,b,t)=>a+(b-a)*t;
function completeProjection(i,x,z){
 const a=i*8,b=a+8,dx=p[b]-p[a],dz=p[b+2]-p[a+2],run=Math.hypot(dx,dz)||1,
  t=clamp(((x-p[a])*dx+(z-p[a+2])*dz)/(run*run)),qx=mix(p[a],p[b],t),qz=mix(p[a+2],p[b+2],t),
  y=mix(p[a+1],p[b+1],t),road=roadAt.get(i),s=mix(p[a+3],p[b+3],t),lateral=((x-qx)*dz-(z-qz)*dx)/run,
  profileWeight=mix(countyProfileWeight(road,p[a+3]),countyProfileWeight(road,p[b+3]),t),
  crown=countyCrossSectionRise(road.width,road.surface,lateral/(road.width*.5),profileWeight);
 return {index:i,edge:road.id,id:road.id,road,distance:Math.hypot(x-qx,z-qz),x:qx,z:qz,worldX:qx,worldZ:qz,y,surfaceY:y+.055+crown,underY:y+.055-1.2,width:road.width,tx:dx/run,tz:dz/run,s,lateral,profileWeight,surface:road.surface||'asphalt',structure:p[a+6]&4?'deck':'ground',deckThickness:1.2};
}
let apronHits=0,rejections=0;
function referenceCandidates(x,z,includeOldFans=false){
 const segments=new Set(),found=new Map();
 for(let ix=Math.floor((x-24)/128);ix<=Math.floor((x+24)/128);ix++)for(let iz=Math.floor((z-24)/128);iz<=Math.floor((z+24)/128);iz++)for(const i of referenceGrid.get(key(ix,iz)))segments.add(i);
 for(const i of segments){
  const q=completeProjection(i,x,z);
  if(q.distance>q.width*.5+.6){
   if(!(p[i*8+6]&32)||(!includeOldFans&&county.splitJunctions.has(q.road.junction))){rejections++;continue;}
   const edgePoint=(n,side)=>{const a=n*8;return[p[a]+p[a+5]*q.width*.5*side,p[a+1]+.055,p[a+2]-p[a+4]*q.width*.5*side];},
    points=junctionApron([edgePoint(i,1),edgePoint(i,-1),edgePoint(i+1,1),edgePoint(i+1,-1)],junctions.get(q.road.junction)),
    y=roadHeightOn({points},[x,0,z]);
   if(y===null){rejections++;continue;}
   apronHits++;q.surfaceY=y;q.y=y-.055;q.worldX=x;q.worldZ=z;q.distance=0;
  }
  const old=found.get(q.edge);if(!old||q.distance<old.distance)found.set(q.edge,q);
 }
 return [...found.values()].sort((a,b)=>a.distance-b.distance);
}
for(const [x,z]of membershipQueries){
 assert.deepEqual(county.candidates(x,z),referenceCandidates(x,z),'drivable turns leave the reclaimed islands clear');
 assert.deepEqual(county.candidates(x,z,.6,true),referenceCandidates(x,z,true),'full apron queries retain the original projection and ordering');
}
function originalNearest(x,z,radius,ground=false){
 let best=-1,distance=radius*radius;
 for(let ix=Math.floor((x-radius)/128);ix<=Math.floor((x+radius)/128);ix++)for(let iz=Math.floor((z-radius)/128);iz<=Math.floor((z+radius)/128);iz++)for(const i of referenceGrid.get(key(ix,iz))||[]){
  const a=i*8,b=a+8;if(ground&&p[a+6]&4)continue;
  const dx=p[b]-p[a],dz=p[b+2]-p[a+2],t=clamp(((x-p[a])*dx+(z-p[a+2])*dz)/(dx*dx+dz*dz||1)),qx=x-p[a]-dx*t,qz=z-p[a+2]-dz*t,d=qx*qx+qz*qz;
  if(d<distance){distance=d;best=i;}
 }
 return best<0?null:completeProjection(best,x,z);
}
function originalExcludes(x,z,margin){
 const q=originalNearest(x,z,32+margin);if(q&&q.distance<q.width/2+margin)return true;
 for(let ix=Math.floor((x-margin)/128);ix<=Math.floor((x+margin)/128);ix++)for(let iz=Math.floor((z-margin)/128);iz<=Math.floor((z+margin)/128);iz++)for(const i of referenceGrid.get(key(ix,iz))||[]){
  const a=i*8;if(!(p[a+6]&32))continue;
  const road=roadAt.get(i),half=road.width/2,edge=(n,side)=>[p[n*8]+p[n*8+5]*half*side,p[n*8+1]+.055,p[n*8+2]-p[n*8+4]*half*side];
  const points=junctionApron([edge(i,1),edge(i,-1),edge(i+1,1),edge(i+1,-1)],junctions.get(road.junction));
  if(containsRoadPolygon(points,x,z,margin))return true;
 }
 return false;
}
for(const [x,z]of membershipQueries){
 for(const radius of [24,72])for(const ground of [false,true])assert.deepEqual(county.nearest(x,z,{radius,ground}),originalNearest(x,z,radius,ground),'axis-envelope rejection preserves exact nearest selection and ties');
 for(const margin of [-1,0,.15,2,8])assert.equal(county.excludes(x,z,margin),originalExcludes(x,z,margin),'height-only apron records retain exact exclusion including boundary tolerances');
}
assert(apronHits>0&&rejections>0,'fixture exercises apron-only acceptance and cheap rejection');
const capture=()=>probes.map(([x,z])=>({nearest:county.nearest(x,z),candidates:county.candidates(x,z),grade:county.grade(x,z,35)}));
const expected=capture(),render=county.cellsNear(-7424,-23424,48,true);
let queries=0;
evict:for(const road of m.roads){
 if(!road.junction)continue;
 for(let i=road.start;i<road.start+road.count-1;i++){
  const k=i*8;county.candidates(p[k],p[k+2]);assert(county.cacheSize<=4096);
  assert(county.queryIndexState.buckets<=county.queryIndexState.maximumBuckets);assert(county.queryIndexState.bytes<=county.queryIndexState.maximumBytes);
  if(++queries===5000)break evict;
 }
}
assert.equal(queries,5000);assert.equal(county.cacheSize,4096,'height-only and render records share one bounded cache');
assert.deepEqual(capture(),expected,'cache eviction preserves nearest ordering, candidate fields and exact heights');
assert.deepEqual(county.cellsNear(-7424,-23424,48,true),render,'query churn preserves complete render cells and pavement');
county.clear();assert.equal(county.cacheSize,0);assert.equal(county.queryIndexState.bytes,0);assert.equal(county.queryIndexState.buckets,0);
assert.deepEqual(capture(),expected,'cache clear/rebuild preserves query results');
assert.deepEqual(county.cellsNear(-7424,-23424,48,true),render,'cache clear/rebuild preserves complete render output');
console.log(JSON.stringify({passed:true,probes:probes.length,membershipQueries:membershipQueries.length,apronHits,rejections,evictionQueries:queries,renderCells:render.length,cacheLimit:4096}));
