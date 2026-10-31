import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {World} from '../src/world.js';
import catalog from '../src/landmark-catalog.js';
import {createLandmarkPlanner,LANDMARK_TYPES} from '../src/landmark-plan.js';
function makeWorld(name){const w=Object.create(World.prototype);let seed=2166136261;for(const c of name)seed=Math.imul(seed^c.charCodeAt(0),16777619);w.seed=seed|0;return w;}
const w=makeWorld('evergreen'),targets={},seen=new Map();let foundationError=0;
for(let z=0;z>-65000;z-=350){
 for(const l of w.buildingLotsNear(z,180))if(l.landmark&&!seen.has(l.id)){
  seen.set(l.id,l);targets[l.landmark.kind]??=l;
  assert.equal(l.district,l.landmark.kind==='church'?'village_edge':'town_edge');
  assert.deepEqual(w.buildingLotsNear(l.routeZ,1).find(x=>x.id===l.id),l,'stable after revisiting');
  const c=Math.cos(l.angle),s=Math.sin(l.angle),point=(x,z)=>({x:l.x+x*c+z*s,z:l.z-x*s+z*c});
  for(const b of l.colliders)for(const dx of [-1,1])for(const dz of [-1,1]){
   const p=point(b.center[0]+dx*b.halfExtents[0],b.center[2]+dz*b.halfExtents[2]);assert(Math.abs(p.x-w.roadCenter(p.z))>w.roadHalfWidth(p.z)+2,'solids clear the highway');
  }
  for(const x of [-l.width*.45,0,l.width*.45])for(const z of [-l.depth*.45,0,l.depth*.45]){
   const p=point(x,z);const error=Math.abs(w.heightAt(p.x,p.z)-(l.y-.12));foundationError=Math.max(error,foundationError);assert(error<.05,'foundation is graded');assert(!w.waterAt(p.x,p.z),'landmark does not occupy water');
  }
  for(const z of [l.routeZ-10,l.routeZ,l.routeZ+10])assert(Math.abs(w.heightAt(w.roadCenter(z),z)-w.roadHeight(z))<.02,'grading preserves road');
  assert(w.buildingAccess(l.side,l.routeZ),'arrival opens roadside barrier');
  assert(l.landmark.plantings.every(p=>Math.abs(p.x)>5||p.z>l.depth/2),'planting leaves the arrival path open');
 }
}
assert.deepEqual(Object.keys(targets).sort(),[...LANDMARK_TYPES].sort());assert(w.landmarkPlanner.size<=24);
// Wet and precipitous sites are skipped, not forced into a huge artificial pad.
const village={id:'rejected-site',z:0},base={roadCenter:()=>0,roadHeight:()=>0,terrainHeight:()=>0,waterAt:()=>false,bridgeAt:()=>null,branchAt:()=>null};
assert.equal(createLandmarkPlanner(1,{...base,waterAt:()=>true}).plan(village),null);
assert.equal(createLandmarkPlanner(1,{...base,terrainHeight:x=>x}).plan(village),null);
let totalBytes=0;
for(const [kind,m]of Object.entries(catalog.models)){
 assert(m.nativeOperations.window>=10&&m.nativeOperations.floorplan>=3,'actual Building Tools operations generate the major masses');
 assert(m.near.triangles<20000&&m.far.triangles<m.near.triangles*.75,'bounded geometry with meaningful LOD reduction');
 for(const stage of ['near','far']){const b=fs.readFileSync('public/assets/landmarks/'+m[stage].file);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),m[stage].sha256);assert.equal(b.readUInt32LE(0),0x46546c67);totalBytes+=b.length;}
}
assert(totalBytes<4_000_000,'all eight assets stay below 4 MB raw');
fs.writeFileSync('artifacts/landmark-targets.json',JSON.stringify(targets,null,2));
const report={passed:true,uniqueSites:seen.size,types:Object.keys(targets),foundationError,totalBytes,targets:Object.fromEntries(Object.entries(targets).map(([k,l])=>[k,{id:l.id,z:l.routeZ}]))};fs.writeFileSync('artifacts/landmark-tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
