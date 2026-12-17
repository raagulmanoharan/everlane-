// Repeatable work counters on the shipping county. Run with node from repo root.
// Optionally supply a locally checked out baseline module for an A/B road test.
import {strict as assert} from 'node:assert';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readAtlas} from '../world/read-atlas.mjs';
import {engineerHeadland} from '../../src/headland-routes.js';
import {botanicalPlan} from '../../src/botanical-plan.js';
import {generateBotanical} from '../../src/botanical-geometry.js';
import * as current from '../../src/destination-road-network.js';
import Alea from 'alea';

const county=readAtlas();
const plans=county.sites.filter(p=>['north_observatory','keeper_pier'].includes(p.id)).map(p=>structuredClone(p));
for(const p of plans)engineerHeadland(p);
const calls=[],rand=Alea('headland-coverage');
for(const p of plans)for(const e of p.journey.edges)for(const q of e.points){
  for(let n=0;n<24;n++)calls.push([p.id,q.x+(rand()-.5)*72,q.z+(rand()-.5)*72,
    n%3===0?{height:q.y}:n%3===1?{structure:'ground'}:{}]);
}
function build(mod){
  const sites=new Map();
  for(const p of plans){
    const copy=structuredClone(p);
    mod.indexRoadNetwork(copy.journey);
    sites.set(p.id,copy);
  }
  return ([id,x,z,opts])=>mod.nearestRoadSurface(sites.get(id),x,z,opts);
}
const runs=[];
function add(label,mod){runs.push({label,get:build(mod),times:[]});}
if(process.argv[2])add('baseline',await import(pathToFileURL(resolve(process.argv[2]))));
add('headlands',current);
if(runs.length===2)for(const q of calls){
  const a=runs[0].get(q),b=runs[1].get(q);
  assert.deepEqual(b,a);
}
for(let n=0;n<7;n++){
  for(const run of runs){
    const start=performance.now();
    let sum=0;
    for(const q of calls)sum+=run.get(q)?.s??0;
    const ms=performance.now()-start;
    assert(sum>0);
    if(n>=2)run.times.push(ms);
  }
  runs.reverse();
}
for(const {label,times} of runs.reverse())console.log({label,queries:calls.length,medianMs:+times.sort((a,b)=>a-b)[2].toFixed(1)});
const totals=[];
for(const passTree of [false,true]){
  let tris=0,lower=0,bytes=0;
  for(let i=0;i<24;i++){
    const preset=['Pine Large','Pine Medium','Pine Large','Pine Medium','Ash Large','Oak Medium'][i%6];
    const {options}=botanicalPlan({id:'profile:'+i,preset,scale:2.4,passTree},county.manifest.seedNumber);
    const {full,far}=generateBotanical(options,'both',{webgpu:true});
    tris+=(full.bark.index.length+full.foliage.index.length)/3;
    lower+=(far.bark.index.length+far.foliage.index.length)/3;
    for(const g of [full.bark,full.foliage,far.bark,far.foliage])
      for(const v of Object.values(g))if(ArrayBuffer.isView(v))bytes+=v.byteLength;
  }
  totals.push(tris);console.log({passTree,trees:24,fullTriangles:tris,farTriangles:lower,workerBytes:bytes});
}
assert(totals[1]<totals[0]*.72);
