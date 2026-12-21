import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { World } from '../src/world.js';
import { chunkWindow } from '../src/streaming.js';

// Exercise the production queue and identity code while replacing only GPU
// resource creation. Placement, terrain and region rules remain production code.
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const world=Object.assign(Object.create(World.prototype),{
  seed:seed|0,size:64,radius:4,retentionRadius:5,gridSize:11,maxResidentChunks:121,
  chunks:new Map(),treeCache:new Map(),buildingCache:new Map(),pendingChunks:[],streamCursor:0,streamRevision:0,lastCell:'',
  lastPosition:new THREE.Vector3(),weather:{elapsed:0},grassViewer:{value:new THREE.Vector3()},
  grass:{material:{userData:{grassUniforms:{time:{value:0}}}}},
  nearCoverageData:new Uint8Array(11*11*4),nearCoverage:{needsUpdate:false},nearCoverageOrigin:new THREE.Vector2(),
  vegetation:{state:{},anchor:new THREE.Vector3(),setVehicle(){},setTrees(trees){this.trees=trees;},update(){}},updateDistant(){},release(){}
});
let recording=false,minCreatedTreeDistance=Infinity,maxResident=0;
world.buildChunk=function*(cx,cz){const trees=this.treesAt(cx,cz);if(recording)for(const t of trees)minCreatedTreeDistance=Math.min(minCreatedTreeDistance,Math.hypot(t.wx-this.lastPosition.x,t.wz-this.lastPosition.z));return{group:{position:new THREE.Vector3(cx*64,0,cz*64),userData:{trees}}};};
const start=new THREE.Vector3(world.roadCenter(180)-1.8,0,180);
world.preload(start);assert.equal(world.chunks.size,81);assert.equal(world.state.pendingChunks,0);
const initial=world.scenerySnapshot(start,180),initialRevision=world.streamRevision;
assert(initial.length>12,'the opening reserve must contain a populated landscape');
for(let i=0;i<60;i++)world.update(start);
assert.equal(world.streamRevision,initialRevision,'looking around/standing still must not regenerate chunks');
assert.deepEqual(world.scenerySnapshot(start,180),initial,'all tree identities/transforms must remain stable while looking around');
recording=true;let sharedChecks=0,previous=new Map(initial.map(t=>[t.id,t]));
// At the 24 m/s vehicle limit this is a conservative 12 updates per second.
for(let z=172;z>-12800;z-=2){
  const position=new THREE.Vector3(world.roadCenter(z)-1.8,0,z);world.update(position);maxResident=Math.max(maxResident,world.chunks.size);
  assert(world.chunks.size<=121,'reserve and retirement band must remain bounded');
  // The nearest 180 m always has prepared terrain even at cell transitions.
  for(let dz=-128;dz<=128;dz+=64)for(let dx=-128;dx<=128;dx+=64){const x=Math.floor((position.x+dx+32)/64),zz=Math.floor((position.z+dz+32)/64);assert(world.chunks.has(`${x},${zz}`),'nearby offscreen tiles must already exist');}
  if((172-z)%64===0){const current=world.scenerySnapshot(position,180);for(const t of current)if(previous.has(t.id)){assert.deepEqual(t,previous.get(t.id),'a retained tree cannot relocate/change shape when crossing a chunk');sharedChecks++;}previous=new Map(current.map(t=>[t.id,t]));}
}
assert(sharedChecks>500,'the drive must check persistent visible identities across many cells');
assert(minCreatedTreeDistance>235,'new tree generation must happen outside the vegetation fade range');
recording=false;world.preload(start);assert.deepEqual(world.scenerySnapshot(start,180),initial,'revisited scenery must regenerate exactly');assert.equal(world.chunks.size,81);
const reserve=chunkWindow(start);assert.equal(new Set(reserve.wanted.map(t=>t.key)).size,81);assert(reserve.wanted.some(t=>t.z>reserve.cz+3)&&reserve.wanted.some(t=>t.z<reserve.cz-3),'reserve must include behind-camera terrain');
// Reverse while still inside one chunk: pending work must be reordered before
// the next cell boundary, without changing the retained reserve.
world.streamDirection=-1;world.previousStreamZ=start.z;world.streamVelocityZ=0;
const plan=chunkWindow(start,{direction:-1});for(const cell of plan.wanted.slice(0,30))world.chunks.delete(cell.key);
world.pendingChunks=plan.wanted.filter(c=>!world.chunks.has(c.key));world.streamCursor=0;
// Count the early maintenance against the same frame deadline. At 2 ms
// per clock read no job selection was possible, so that clock compared a
// parked queue with a new position. Give each tick time to select one tile.
const realNow=performance.now;let clock=0;performance.now=()=>clock+=.1;
const reversing=start.clone();try{
  for(let i=0;i<6;i++){
    reversing.z+=1;
    const revision=world.streamRevision;
    world.update(reversing);
    assert.equal(world.streamRevision,revision+1,'each reversal tick must admit one tile');
  }
}finally{performance.now=realNow;}
assert.equal(world.streamDirection,1,'reversal is detected inside the same cell');assert(world.streamCursor<world.pendingChunks.length,'fixture must retain work to inspect');
const expectedQueue=world.prioritizeJourney(chunkWindow(reversing,{direction:1}).wanted.filter(c=>!world.chunks.has(c.key)),reversing).map(c=>c.key);
assert.deepEqual(world.pendingChunks.slice(world.streamCursor).map(c=>c.key),expectedQueue,'pending chunks are reprioritized in the new direction');world.preload(start);

// A long lateral excursion must neither retain roadside trees nor grow its
// resident set. Beyond the natural boundary no generation is scheduled.
let maxOffroadChunks=0;
for(let x=3000;x<30000;x+=640){world.preload(new THREE.Vector3(x,0,180));maxOffroadChunks=Math.max(maxOffroadChunks,world.chunks.size);assert(world.chunks.size<=121);assert.equal(world.residentTreeCount,0);assert(world.treeCache.size<=169);}
const boundaryRevision=world.streamRevision;world.update(new THREE.Vector3(40000,0,180));assert.equal(world.streamRevision,boundaryRevision);world.preload(start);assert.deepEqual(world.scenerySnapshot(start,180),initial);
const result={passed:true,maxOffroadChunks,distance:12980,maxResident,steadyChunks:world.chunks.size,maxAllowed:121,sharedIdentityChecks:sharedChecks,minCreatedTreeDistance,initialTrees:initial.length,treeCacheSize:world.treeCache.size};
fs.writeFileSync(new URL('../artifacts/scenery-streaming-results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
