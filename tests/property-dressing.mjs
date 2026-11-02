import assert from 'node:assert/strict';
import {createSettlementLots} from '../src/settlements.js';
const histories=new Set(),boundaries=new Set(),surfaces=new Set();let trees=0,plants=0,mixedRows=0,properties=0,play=0;
for(let seed=0;seed<40;seed++)for(const l of createSettlementLots({id:'village:yard',z:0,radius:180},seed,()=>0,()=>10)){
 const p=l.housing;if(!p)continue;properties++;histories.add(p.history);boundaries.add(p.boundary);surfaces.add(p.surface);trees+=p.trees.length;plants+=p.plantings.length;play+=p.amenity==='play_area';
 assert(p.plantings.length<100);assert(p.trees.length===0||p.trees.length===2);assert(p.patches.length<35);
 if(p.kind==='row_houses'&&new Set(p.treatments).size>1)mixedRows++;
 for(const t of p.trees){assert(Math.abs(t.x)<p.halfWidth);assert(t.z<p.back);assert(!p.bodies.some(b=>Math.abs(t.x-b.x)<b.w/2+t.scale*3.2&&Math.abs(t.z-b.z)<b.d/2+t.scale*3.2));}
 for(const q of [...p.plantings,...p.details]){assert(Number.isFinite(q.x)&&Number.isFinite(q.z));assert(Math.abs(q.x)<p.halfWidth+.1);assert(q.z<p.back);}
 const rebuilt=createSettlementLots({id:'village:yard',z:0,radius:180},seed,()=>0,()=>10).find(v=>v.id===l.id);assert.deepEqual(rebuilt.housing,p);
}
assert.equal(histories.size,5);assert.equal(boundaries.size,5);assert.equal(surfaces.size,4);assert(mixedRows>40);assert(trees>100);assert(play/properties<.2);
console.log(JSON.stringify({passed:true,properties,histories:[...histories],boundaries:[...boundaries],surfaces:[...surfaces],mixedRows,trees,plants,playgrounds:play}));
