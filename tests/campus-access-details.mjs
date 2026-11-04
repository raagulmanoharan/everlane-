import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';
import catalog from '../src/landmark-catalog.js';

const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),annexMaterial=new THREE.MeshBasicMaterial(),annexGeometry=new Map();
// Account for the exact admitted near-GLB triangle counts in the runtime's
// annex layout, without substituting a zero-triangle asset during this budget
// test. Actual model appearance is inspected in the full gameplay captures.
const landmarks={state:{types:4},cloneAsset(kind){
 if(!annexGeometry.has(kind)){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(catalog.models[kind].near.triangles*9),3));annexGeometry.set(kind,g);}
 const group=new THREE.Group();group.add(new THREE.Mesh(annexGeometry.get(kind),annexMaterial));return group;
}};
const makeWorld=seed=>Object.assign(Object.create(World.prototype),{seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}},buildingKit:{landmarks}});
const world=makeWorld(42),renderer=createAuthoredDiscoveryRenderer(world),summary={passed:false,sites:[],seeds:[]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function chassisHits(q,p,box,offset){
 const roadY=q.y-(p.y||0);
 if(box.center[1]-box.halfExtents[1]>roadY+2.4||box.center[1]+box.halfExtents[1]<roadY+.3)return false;
 const forward=[q.tx,q.tz],right=[q.tz,-q.tx],c=Math.cos(box.rotationY||0),s=Math.sin(box.rotationY||0),bx=[c,-s],bz=[s,c];
 const delta=[q.x+right[0]*offset-box.center[0],q.z+right[1]*offset-box.center[2]];
 // Separating-axis test uses a 4.70 x 2.04 m chassis envelope including margin,
 // at both traffic lanes and the road centre; no point-only clearance shortcut.
 return [forward,right,bx,bz].every(axis=>Math.abs(dot(delta,axis))<2.35*Math.abs(dot(forward,axis))+1.02*Math.abs(dot(right,axis))+box.halfExtents[0]*Math.abs(dot(bx,axis))+box.halfExtents[2]*Math.abs(dot(bz,axis))-.025);
}
try{
 // Woodland discoveries deliberately have no institutional checkpoint or perimeter lamps.
 for(const spec of AUTHORED_DISCOVERIES.filter(s=>!['old_growth','cemetery'].includes(s.placement.context))){
  const plan={...spec,x:0,y:0,z:0,angle:0},group=renderer.build(plan),access=group.userData.campusAccess,stats=group.userData.authoredDiscovery;
  assert(access,`${spec.id}: missing restricted-access geometry`);
  assert(access.entry,`${spec.id}: no covered open vehicle entry`);
  assert(access.entry.clearWidth>=10.5&&access.entry.headroom>=6.3,'checkpoint keeps normal driving width and headroom');
  assert(access.closedGate,'a closed side gate should distinguish restricted space from the open main lane');
  assert(access.fences.some(f=>!f.hall)&&access.fences.reduce((sum,f)=>sum+f.length,0)>70,'substantial fencing defines the precinct');
  assert(access.newColliderCount<=11,'access detail must fit the existing collision-solid headroom');
  assert.equal(access.colliderIndices.length,access.newColliderCount,'every physical access boundary has inspectable metadata');
  assert(group.userData.authoredColliders.length<=spec.budget.colliders,`${spec.id}: existing 64-solid limit`);
  assert(stats.triangles<=spec.budget.triangles,`${spec.id}: existing 85k budget includes the actual admitted annex triangle counts`);
  assert(stats.drawCalls<=spec.budget.drawCalls,`${spec.id}: existing draw budget`);
  if(spec.campus?.hall)assert.equal(access.fences.filter(f=>f.hall).length,2,'both equipment banks are fenced separately from the vehicle lane');
  const closed=group.userData.authoredColliders[access.closedGate.colliderIndex];
  assert(closed,'closed service gate is physically closed, not only a decorative wire plane');
  assert.deepEqual(renderer.build(plan).userData.campusAccess,access,'revisit shares the exact deterministic boundary plan');
  summary.sites.push({id:spec.id,newColliders:access.newColliderCount,fenceMetres:access.fences.reduce((sum,f)=>sum+f.length,0),triangles:stats.triangles,colliders:group.userData.authoredColliders.length});
 }
 assert.equal(renderer.state.sharedTextures,3,'two print/map atlases plus the shared water ripple; access detail allocates no texture');
 const seeds=process.env.CAMPUS_ACCESS_SEEDS?.split(',').map(Number)||[];
 for(const seed of seeds){
  const w=makeWorld(seed),r=createAuthoredDiscoveryRenderer(w),entry={seed,sites:0,roadSamples:0,chassisChecks:0,groundSamples:0,maxGroundError:0};
  try{for(const p of w.authored().all().filter(s=>!['old_growth','cemetery'].includes(s.placement.context))){
   const group=r.build(p),access=group.userData.campusAccess,boxes=group.userData.authoredColliders;
   assert(access.entry,`${seed}/${p.id}: actual generated approach needs a covered entry`);
   assert(access.closedGate,`${seed}/${p.id}: actual generated precinct needs a closed service gate`);
   assert(boxes.length<=p.budget.colliders,`${seed}/${p.id}: generated collision-solid ceiling`);
   assert(group.userData.authoredDiscovery.triangles<=p.budget.triangles,`${seed}/${p.id}: generated geometry ceiling including annexes`);
   for(const support of access.grounding){
    const q=sitePoint(p,support.x,support.z),expected=support.support==='hall-floor'?.06:w.groundHeightAt(q.x,q.z)-p.y,error=Math.abs(support.y-expected);
    entry.groundSamples++;entry.maxGroundError=Math.max(entry.maxGroundError,error);
    assert(error<1e-6,`${seed}/${p.id}: fence/column support floats or buries`);
   }
   for(const edge of p.journey.edges)for(let s=0;s<=edge.length;s+=2){
    const q=sampleJourney(p,edge.id,s/edge.length);entry.roadSamples++;
    for(const index of access.colliderIndices)for(const offset of [-1.8,0,1.8]){
     entry.chassisChecks++;
     assert(!chassisHits(q,p,boxes[index],offset),`${seed}/${p.id}: access solid ${index} blocks ${edge.id} at ${s.toFixed(1)}m, lane ${offset}`);
    }
   }
   entry.sites++;
  }}finally{r.dispose();}
  summary.seeds.push(entry);
 }
 summary.passed=true;mkdirSync('artifacts',{recursive:true});writeFileSync(`artifacts/campus-access-details${seeds.length>=3?'-three-seed':''}.json`,JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
}finally{renderer.dispose();texture.dispose();annexMaterial.dispose();annexGeometry.forEach(g=>g.dispose());}
