import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {createNightLighting,registerPracticalLights} from '../src/night-lighting.js';
import {nearestJourney,sampleJourney} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';

const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const makeWorld=seed=>Object.assign(Object.create(World.prototype),{seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const world=makeWorld(42),renderer=createAuthoredDiscoveryRenderer(world),summary={passed:false,sites:[],seeds:[]};
try{
 // Woodland discoveries deliberately have no institutional checkpoint or perimeter lamps.
 for(const spec of AUTHORED_DISCOVERIES.filter(s=>!['old_growth','cemetery'].includes(s.placement.context))){
  const plan={...spec,x:0,y:0,z:0,angle:0},group=renderer.build(plan),fixtures=group.userData.campusLightFixtures;
  assert(fixtures.length>=10,`${spec.id}: a campus needs a visible practical-light rhythm`);
  assert.equal(new Set(fixtures.map(f=>f.id)).size,fixtures.length,'stable unique local fixture IDs');
  for(const f of fixtures){
   assert([...f.position,...f.target,f.power,f.range,f.angle].every(Number.isFinite),`${f.id}: finite source/cone`);
   assert(f.power>0&&f.range>0&&f.angle>0&&f.angle<Math.PI/2);
   assert(['warm','red'].includes(f.zone),'campus lamps are warm or red; cool shadows must come from the sky');
   const color=new THREE.Color(f.color);assert(color.r>=color.b,'no new artificial blue/cyan lamp source');
   assert(group.userData.practicalLights.some(p=>p.position.every((v,i)=>v===f.position[i])),'each visible fixture has a real pooled source');
   if(f.poleBase){
    const b=group.userData.authoredColliders[f.poleColliderIndex];
    assert(Math.abs(b.center[1]-b.halfExtents[1]-f.poleBase[1])<1e-8,'pole collision is grounded with its visible base');
   }
  }
  const entry=group.userData.campusAccess?.entry;
  if(entry){
   const checkpoints=fixtures.filter(f=>f.kind==='checkpoint-bulkhead'),tasks=fixtures.filter(f=>f.kind==='checkpoint-task');
   assert.equal(checkpoints.length,2,'both real front columns need red security fittings');
   assert.equal(tasks.length,2,'the covered lane needs dim warm task fittings');
   for(const f of checkpoints){
    const dx=f.position[0]-entry.x,dz=f.position[2]-entry.z,u=dx*entry.tz-dz*entry.tx,v=dx*entry.tx+dz*entry.tz;
    assert(Math.abs(Math.abs(u)-(entry.halfSpan??6.5))<1e-7&&Math.abs(v+8.02)<1e-7,'security lamps follow the rotated canopy columns, including wider multi-lane entries');
    assert.equal(f.zone,'red');assert(f.spillPower>0,'a real checkpoint fitting needs local red surface spill');
   }
   assert(tasks.every(f=>f.zone==='warm'&&f.position[1]-entry.roadY>5.4),'task fittings preserve driving headroom without blue emitters');
   const streamed=new THREE.Group();registerPracticalLights(streamed,group,{id:spec.id,x:0,y:0,z:0,angle:0});
   streamed.userData.localLights=group.userData.lightSources.filter(s=>s.kind==='campus-spill').map((s,i)=>({...s,id:`${spec.id}:entry-spill:${i}`}));
   const scene=new THREE.Scene(),lighting=createNightLighting(scene,{chunks:new Map([[0,{group:streamed}]]),streamRevision:0});
   lighting.update(0,new THREE.Vector3(entry.x-entry.tx*10,entry.roadY+1.5,entry.z-entry.tz*10),{daylight:0,mist:.8});
   assert(lighting.state.sources.some(s=>checkpoints.some(f=>f.position.every((v,i)=>Math.abs(v-s.position[i])<1e-8))&&s.intensity>150),'covered entry has actual selected red illumination');
   assert.equal(lighting.state.totalCapacity,12);assert.equal(scene.children.filter(o=>o.isLight).length,12);lighting.dispose();
  }
  if(spec.campus?.hall){
   const pendants=fixtures.filter(f=>f.kind==='hall-pendant'),bulkheads=fixtures.filter(f=>f.kind==='wall-bulkhead');
   assert(pendants.length>=4&&bulkheads.length>=8,'a hall needs overhead, wall and portal fittings');
   assert(pendants.every(f=>f.position[1]>spec.campus.hall.portalHeight+2),'fittings cannot intrude into vehicle headroom');
   const streamed=new THREE.Group();registerPracticalLights(streamed,group,{id:spec.id,x:0,y:0,z:0,angle:0});
   streamed.userData.localLights=group.userData.lightSources.filter(s=>s.kind==='campus-spill').map((s,i)=>({...s,id:`${spec.id}:spill:${i}`}));
   const scene=new THREE.Scene(),chunks=new Map([[0,{group:streamed}]]),lights=createNightLighting(scene,{chunks,streamRevision:0});
   const point=new THREE.Vector3(spec.campus.hall.x,1.5,spec.campus.hall.z-22);
   lights.update(0,point,{daylight:0,mist:.8});
   assert.equal(lights.state.totalCapacity,12);assert.equal(lights.state.streetActive,4);
   assert(lights.state.sources.some(s=>s.intensity>300),'practicals must provide real hall illumination rather than only emissive lenses');
   const active=scene.children.filter(o=>o.isLight&&o.intensity>300);
   assert(active.some(l=>l.color.r>l.color.b*2&&l.color.r>l.color.g*2),'the machinery bank needs actual selected red illumination');
   assert(scene.children.filter(o=>o.isLight&&o.intensity>0).every(l=>l.color.r>=l.color.b),'actual selected lights cannot introduce artificial blue fill');
   assert(lights.state.spillActive>0,'wall fittings need real red spill on the machinery within the existing point pool');
   assert(scene.children.some(o=>o.isPointLight&&o.intensity>20&&o.color.r>o.color.b*2),'the red point spill is an actual physical light');
   const redPendants=pendants.filter(f=>f.zone==='red'),warmPendants=pendants.filter(f=>f.zone==='warm');
   assert.equal(redPendants.length,warmPendants.length,'both hall banks retain their coherent fixture rhythm');
   assert(pendants.every(f=>f.angle<=.6&&Math.abs(f.target[0]-spec.campus.hall.x)>=11),'hall light cones must aim at the equipment banks instead of flooding the centre lane');
   const original=scene.children.filter(o=>o.isLight);assert(original.every(l=>!l.castShadow));
   chunks.clear();lights.update(0,point,{daylight:0,mist:.8});assert.equal(lights.state.streetActive,0);
   assert.deepEqual(scene.children.filter(o=>o.isLight),original,'eviction cannot allocate replacement lights');lights.dispose();
  }
  assert.deepEqual(renderer.build(plan).userData.campusLightFixtures,fixtures,'revisits preserve the exact shared source plan');
  summary.sites.push({id:spec.id,fixtures:fixtures.length,poles:fixtures.filter(f=>f.poleBase).length,zones:Object.fromEntries(['warm','red'].map(zone=>[zone,fixtures.filter(f=>f.zone===zone).length])),triangles:group.userData.authoredDiscovery.triangles});
 }
 assert.equal(renderer.state.sharedTextures,3,'two print/map atlases plus the shared water ripple; lighting introduces no texture family');

 // Opt-in generated-world audit checks actual grades and the complete production
 // chassis at both traffic-lane offsets on every road, across independent seeds.
 // The quick suite retains source/ownership checks without repeating world planning.
 for(const seed of process.env.CAMPUS_LIGHTING_SEEDS?.split(',').map(Number)||[]){
  const w=makeWorld(seed),r=createAuthoredDiscoveryRenderer(w),entry={seed,poles:0,samples:0,maxGroundError:0};
  try{for(const p of w.authored().all().filter(s=>!['old_growth','cemetery'].includes(s.placement.context))){
   const group=r.build(p),poles=group.userData.campusLightFixtures.filter(f=>f.poleBase),colliders=group.userData.authoredColliders;
   const checkpoint=group.userData.campusAccess?.entry;
   if(checkpoint)for(const f of group.userData.campusLightFixtures.filter(f=>f.kind==='checkpoint-bulkhead')){
    const dx=f.position[0]-checkpoint.x,dz=f.position[2]-checkpoint.z,u=dx*checkpoint.tz-dz*checkpoint.tx;
    assert(Math.abs(Math.abs(u)-(checkpoint.halfSpan??6.5))<1e-7,'generated wide checkpoint lamps must stay mounted on their actual columns');
   }
   for(const f of poles){
    const [x,y,z]=f.poleBase,q=sitePoint(p,x,z),ground=w.groundHeightAt(q.x,q.z),error=Math.abs(p.y+y-ground),road=nearestJourney(p,x,z);
    entry.maxGroundError=Math.max(entry.maxGroundError,error);entry.poles++;
    assert(error<1e-6,`${seed}/${f.id}: floating or buried lamp base`);
    assert(!road||road.distance>=road.width/2+1.15-1e-6,`${seed}/${f.id}: pole intrudes into the paved lane`);
    for(const edge of p.journey.edges)for(let s=0;s<=edge.length;s+=5){
     const q=sampleJourney(p,edge.id,s/edge.length),b=colliders[f.poleColliderIndex];
     if(Math.abs(q.y-p.y-b.center[1])>b.halfExtents[1]+2)continue;
     const forward=[q.tx,q.tz],right=[q.tz,-q.tx],bx=[1,0],bz=[0,1],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
     for(const offset of [-1.8,0,1.8]){
      entry.samples++;const delta=[q.x+right[0]*offset-b.center[0],q.z+right[1]*offset-b.center[2]];
      const hit=[forward,right,bx,bz].every(axis=>Math.abs(dot(delta,axis))<2.35*Math.abs(dot(forward,axis))+1.02*Math.abs(dot(right,axis))+b.halfExtents[0]*Math.abs(axis[0])+b.halfExtents[2]*Math.abs(axis[1])-.025);
      assert(!hit,`${seed}/${f.id}: full vehicle footprint hits lamp on ${edge.id} at ${s}m`);
     }
    }
   }
  }}finally{r.dispose();}
  summary.seeds.push(entry);
 }
 summary.passed=true;mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/campus-lighting-fixtures.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
}finally{renderer.dispose();texture.dispose();}
