import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BotanicalBatches} from '../src/botanical-runtime.js';
import {botanicalPlan} from '../src/botanical-plan.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {Vegetation,TREE_PAGE_RESIDENCY} from '../src/vegetation.js';
import {isWorldReady} from '../src/world-streaming.js';

const MiB=1024*1024, bytes=b=>[...b.pools.values()].reduce((sum,{mesh:{geometry:g}})=>sum+g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0),0);
const mat=()=>new THREE.MeshBasicMaterial();
function fixture(policy,covered=()=>true){
  const slots=new Map(),materials=new Map();
  const v=Object.assign(Object.create(Vegetation.prototype),{
    anchor:new THREE.Vector3(),disposed:false,records:new Map(),uploads:[],settling:1,poolVersion:0,pageResidency:policy,highStart:110,highEnd:150,fadeEnd:210,
    batches:new BotanicalBatches(new THREE.Scene()),
    generator:{setPaused(){}},impostors:{hasCoverage:covered,setReady:(id,flags)=>slots.set(id,flags)},
    uploadStats:{completed:0,discarded:0,deferredToCards:0,uncoveredAdmissions:0,peakPageBytes:0,peakNewPageBytesPerFlush:0,maxSliceMs:0},
    material(data,leaf,high){
      const key=[leaf?data.leafType:data.barkType,leaf,high].join();
      if(!materials.has(key))materials.set(key,mat());return materials.get(key);
    },
  });
  const add=(t,plan,detail,data)=>{
    let record=v.records.get(t.id);if(!record){record={t,plan};v.records.set(t.id,record);v.applyVisibility(record);}
    v.uploads.push({record,detail,data,resolve(){},reject(error){throw error;}});
    v.flushUploads(Infinity,1);return record;
  };
  return {v,add,slots};
}
const root=(id,d,preset)=>({id:String(id),wx:d,wz:0,y:0,rotation:0,scale:1,forest:.8,preset});
const mix=['Pine Large','Oak Large','Ash Large','Aspen Large','Pine Medium','Oak Medium','Ash Medium','Aspen Medium'];
const baseline=fixture(null),candidate=fixture(TREE_PAGE_RESIDENCY),lightA=fixture(null),lightB=fixture(TREE_PAGE_RESIDENCY);
for(let i=0;i<420;i++){
 const t=root(i, i<56?22+i/2:90+(i-56)%55,mix[i%mix.length]), plan=botanicalPlan(t,17);
 const detail=i<335?'full':'far', data=generateBotanical(plan.options,detail);
 baseline.add(t,plan,detail,data);candidate.add(t,plan,detail,data);
 if(i<65){lightA.add(t,plan,detail,data);lightB.add(t,plan,detail,data);}
 if(i%32===0){assert.equal(bytes(candidate.v.batches),candidate.v.batches.bytes);assert.equal(bytes(baseline.v.batches),baseline.v.batches.bytes);}
}
const a=baseline.v,b=candidate.v;
assert.equal(bytes(b.batches),b.batches.bytes);
assert(a.batches.bytes>TREE_PAGE_RESIDENCY.limit);
assert(b.batches.bytes<=TREE_PAGE_RESIDENCY.limit);
assert(b.uploadStats.deferredToCards>0);
assert.equal(b.uploadStats.uncoveredAdmissions,0);
assert.equal(lightA.v.batches.bytes,lightB.v.batches.bytes);
for(let i=0;i<56;i++)assert(b.records.get(String(i)).full,'close tree retained');
for(const [id,r]of b.records){if(r.budgetHolds){
 assert.equal(candidate.slots.get(id)??0,(r.full?1:0)+(r.far?2:0));
 assert(Object.keys(r.budgetHolds).every(detail=>b.detailHeld(r,detail)));
}}
const t=root('edge',128,'Pine Large'),p=botanicalPlan(t,17),data=generateBotanical(p.options);
const strict={limit:1,closeReserve:0,closeDistance:64,retryTravel:24};
const kept=fixture(strict,()=>false),held=fixture(strict);
assert(kept.add(t,p,'full',data).full);assert.equal(kept.v.uploadStats.uncoveredAdmissions,1);
assert(!held.add(t,p,'full',data).full);assert.equal(held.v.batches.bytes,0);assert.equal(held.slots.get(t.id),0);
const r=held.v.records.get(t.id);assert(held.v.detailHeld(r,'full'));held.v.anchor.x=80;assert(!held.v.detailHeld(r,'full'),'retry after entering the close reserve');
const readyWorld={vegetation:held.v,size:64,radius:0,chunks:new Map([['1,0',{}]])};
assert(isWorldReady(readyWorld,held.v.anchor),'deliberately retained, actually visible card counts for recovery');
held.v.impostors.hasCoverage=()=>false;
assert(!isWorldReady(readyWorld,held.v.anchor),'an absent card does not count for recovery');
const freed=kept.v.batches.bytes;kept.v.release(kept.v.records.get(t.id));assert.equal(kept.v.batches.bytes,0);assert(freed>0);
console.log(JSON.stringify({scenario:'Deterministic native tree geometry, illustrated root sets (not driving or FPS)',roots:b.records.size,baselineMiB:a.batches.bytes/MiB,candidateMiB:b.batches.bytes/MiB,detailsKept:a.uploadStats.completed-b.uploadStats.deferredToCards,deferredToCards:b.uploadStats.deferredToCards,lightMiB:lightB.v.batches.bytes/MiB,closeDetailPreserved:56}));
