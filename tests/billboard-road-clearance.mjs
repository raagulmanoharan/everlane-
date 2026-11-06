import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {createClueRoadQuery,billboardRoadObstruction,clearBillboardRoads} from '../src/clue-road-clearance.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';

const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),report={passed:false,legacy:[],county:null};
function actualPostsClear(world,clues,roadAt){
 const renderer=createAuthoredDiscoveryRenderer(Object.assign(world,{stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture}));
 let posts=0,minClearance=Infinity;
 try{for(const clue of clues.filter(c=>c.kind==='billboard')){
  const co=Math.cos(clue.angle),si=Math.sin(clue.angle),boxes=renderer.billboardCollidersFor(clue);
  // Actual render/collision template, independently of the admission discs.
  for(const b of boxes.filter(b=>b.center[1]-b.halfExtents[1]<5&&b.halfExtents[1]>2)){
   posts++;const [x,,z]=b.center;
   for(const dx of [-b.halfExtents[0],b.halfExtents[0]])for(const dz of [-b.halfExtents[2],b.halfExtents[2]]){
    const p={x:clue.x+(x+dx)*co+(z+dz)*si,z:clue.z-(x+dx)*si+(z+dz)*co},q=roadAt(p.x,p.z);
    assert(q.clearance>1.5,`${clue.id} actual support blocks ${q.road}: ${q.clearance}`);minClearance=Math.min(minClearance,q.clearance);
   }
  }
 }}finally{renderer.dispose();}
 assert.equal(posts,clues.filter(c=>c.kind==='billboard').length*2);
 return{posts,minClearance};
}
for(const seed of [1,42,-379914100]){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64}),plans=world.authored().all(),roadAt=createClueRoadQuery(world,plans),clues=world.authored().clues();
 assert.equal(clues.length,24,'bounded seeded search must retain all 12 billboard/map pairs');
 for(const c of clues.filter(c=>c.kind==='billboard'))assert.equal(billboardRoadObstruction(c,world.authored().plan(c.siteId).billboard.width,roadAt),null,c.id);
 if(seed===-379914100){
  const original={id:'orchard_screen:billboard',x:25.988837843969907,z:-10293,angle:2.7573185031009726};
  const obstruction=billboardRoadObstruction(original,world.authored().plan('orchard_screen').billboard.width,roadAt);
  assert.equal(obstruction.road,'reservoir_steps:exit','regression must detect the actual post that stalled both old and new physics');
  report.originalObstruction=obstruction;
 }
 report.legacy.push({seed,clues:clues.length,...actualPostsClear(world,clues,roadAt)});
}
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64}),plans=world.authored().all(),roadAt=createClueRoadQuery(world,plans),original=JSON.stringify(county.manifest.clues),clues=world.authored().clues();
assert.equal(JSON.stringify(county.manifest.clues),original,'runtime admission must not mutate the validated atlas');
assert.equal(clues.length,county.manifest.clues.length);
assert.equal(clues.filter(c=>c.kind==='billboard').length,24);
const changes=[];
for(const clue of clues){
 const old=county.manifest.clues.find(c=>c.id===clue.id);
 assert.equal(clue.angle,old.angle);assert.equal(clue.siteId,old.siteId);
 assert.deepEqual(clue.roadEye,old.roadEye);assert.deepEqual(clue.roadDirection,old.roadDirection);
 if(clue.kind==='billboard')assert.equal(billboardRoadObstruction(clue,world.authored().plan(clue.siteId).billboard.width,roadAt),null,clue.id);
 if(clue!==old)changes.push({id:clue.id,before:[old.x,old.y,old.z],after:[clue.x,clue.y,clue.z],distance:Math.hypot(clue.x-old.x,clue.z-old.z),oldObstruction:billboardRoadObstruction(old,world.authored().plan(clue.siteId).billboard.width,roadAt)});
}
assert.deepEqual(changes.map(c=>c.id),county.manifest.discoveryMigration?[]:['county-reference:departure_court','county-reference:echo_underpass']);
// An admitted future manifest is stable on the next load, rather than walking
// signs farther away every session. Exhaustion is an explicit error, not a
// missing sign or a collider-only disappearance.
const options={widthFor:c=>world.authored().plan(c.siteId).billboard.width,roadAt,heightAt:(x,z)=>world.heightAt(x,z,true)};
assert.deepEqual(clearBillboardRoads(clues,options),clues);
assert.throws(()=>clearBillboardRoads([clues.find(c=>c.kind==='billboard')],{...options,roadAt:()=>({clearance:0,road:'blocked'})}),/bounded search/);
const captureFiles=['01-02-03-04-05','06-07-08-09-10'].map(ids=>`artifacts/fidelity-execution-2026-11-04/captures/final-matched/capture-${ids}.json`);
const poses=captureFiles.filter(f=>fs.existsSync(f)).flatMap(f=>JSON.parse(fs.readFileSync(f)).shots).map(s=>({id:s.id,position:s.replay.camera.position}));
for(const c of changes)c.captureDistances=poses.map(p=>({id:p.id,metres:Math.hypot(c.after[0]-p.position[0],c.after[2]-p.position[2])})).sort((a,b)=>a.metres-b.metres);
report.county={roadHash:county.manifest.sha256,clues:clues.length,billboards:24,changes,...actualPostsClear(world,clues,roadAt)};
report.passed=true;texture.dispose();
fs.mkdirSync('artifacts/fidelity-execution-2026-11-04',{recursive:true});
fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/clue-road-clearance.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
