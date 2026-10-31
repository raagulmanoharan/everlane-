import assert from 'node:assert/strict';
import {neonPlan,neonPower} from '../src/neon-state.js';
import {acousticGain} from '../src/world-audio.js';
import {buildingLotAt} from '../src/buildings.js';
const types=new Set(),seeds=new Set();
for(let i=0;i<40;i++){const lot=buildingLotAt(i,51,()=>0,()=>10),p=neonPlan(lot);assert(p);assert.deepEqual(p,neonPlan(lot));types.add(p.style);seeds.add(p.seed);assert(Number.isFinite(p.x)&&Number.isFinite(p.z));assert.equal(neonPlan({...lot,settlement:true}),null);let low=0,high=0;for(let t=0;t<32;t+=.01){const power=neonPower(p.seed,t);assert(power>=0&&power<=1);if(power<.4)low++;if(power>.9)high++;}assert(low>0&&high>low*10);}
assert(seeds.size>30);assert(types.size>4);assert(acousticGain(3)>acousticGain(20)*3);assert.equal(acousticGain(70),0);assert.equal(acousticGain(0),1);
console.log(JSON.stringify({passed:true,checks:['seeded distinct signs','brief infrequent electrical faults','distance falloff','settlement exclusions'],styles:[...types]}));
