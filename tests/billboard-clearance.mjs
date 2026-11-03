import assert from 'node:assert/strict';
import {World} from '../src/world.js';
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const w=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64});
const boards=[];for(let cell=-160;cell<160;cell++){const b=w.billboardAt(cell);if(b)boards.push(b);}
assert(boards.length>2);assert.equal(w.billboardAt(0),null,'no forced opening spectacle');
let trees=0;
for(const b of boards.slice(0,8)){
 assert(Math.abs(Math.atan2(w.roadCenter(b.z+60)-b.x,60)-b.angle)<1e-12,'campaign board aims down its actual road approach');
 assert(w.billboardExcludes(b.x,b.z));assert(!w.billboardExcludes(b.x,b.z-120));assert(w.billboardExcludes((b.x+w.roadCenter(b.z+85))/2,b.z+42.5));
 const host=w.buildingLotsNear(b.z,280).find(l=>(l.id||String(l.index))===b.hostId);
 assert(host&&!host.settlement);assert(b.z-host.routeZ>45&&b.z-host.routeZ<260);
 assert(w.regionAt(b.z).grassland<.15);assert(b.posterIndex>=0&&b.posterIndex<24);
 const cx=Math.round(b.x/64),cz=Math.round(b.z/64);
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const t of w.treesAt(cx+dx,cz+dz)){assert(!w.signTreeExcludes(t.wx,t.wz));assert(!w.discoveryExcludes(t.wx,t.wz,2.8));trees++;}
}
assert(trees>50);assert(w.billboardCache.size<=96);
console.log(JSON.stringify({passed:true,boards:boards.length,trees,checks:['commercial approaches','open-field exclusion','shared tree clearance','bounded cache']}));
