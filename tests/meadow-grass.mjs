import assert from 'node:assert/strict';
import {createMeadowGrassGeometry} from '../src/meadow-grass.js';
import {World} from '../src/world.js';
import {createRegions} from '../src/regions.js';
import {utilityPoleAt} from '../src/utility-lines.js';
const g=createMeadowGrassGeometry(),p=g.attributes.position;
assert.equal(g.index.count/3,160);
for(let blade=0;blade<20;blade++){
 const center=level=>{const i=blade*10+level*2;return [(p.getX(i)+p.getX(i+1))/2,(p.getY(i)+p.getY(i+1))/2,(p.getZ(i)+p.getZ(i+1))/2];};
 const a=center(0),b=center(2),c=center(4);assert.equal(a[1],0,'the folded root center must be anchored');
 const left=p.getY(blade*10),right=p.getY(blade*10+1);
 assert(left<0&&right>0,'paired root edges straddle the anchored fold');assert(Math.max(Math.abs(left),Math.abs(right))<=.0023,'root edge embed must stay below 2.3 mm');
 assert(c[1]>.18&&c[1]<.88,'curved tips retain a small upright grass stature');
 const lean=Math.hypot(c[0]-a[0],c[2]-a[2]);assert(lean>.15&&lean<.74,'existing curved blades retain a bounded 16–73 cm tip offset');
 assert(Math.hypot(b[0]-(a[0]+c[0])/2,b[2]-(a[2]+c[2])/2)>.04,'blade curves rather than forming a straight line');
}
assert.deepEqual(g.attributes.position.array,createMeadowGrassGeometry().attributes.position.array);
let cores=0,maxDelta=0;
for(const seed of [1,42,105]){
 const w=Object.assign(Object.create(World.prototype),{seed,size:64,treeCache:new Map()});
 for(const biome of ['pasture','wild_meadow']){
  const z=w.grasslandStart(biome);assert.equal(w.regionAt(z).biome,biome);assert.equal(w.regionAt(z).grassland,1);
  for(let dz=-128;dz<=128;dz+=64){const q=z+dz;assert.equal(w.forestAt(0,q),0);assert.equal(w.branchAt(q),null);assert.equal(utilityPoleAt(w,Math.round(q/64)),null);assert.equal(w.siteAt(q).active,false);assert.equal(w.placeModules().ruralAt(Math.round((q-96)/640)),null);for(let cx=-2;cx<=2;cx++)assert.equal(w.treesAt(cx,Math.round(q/64)).length,0);}
  const x=w.roadCenter(z);const h=Array.from({length:30},(_,i)=>w.heightAt(x+90+i*6,z));assert(Math.max(...h)-Math.min(...h)>1,'rolling field must have visible height variation');cores++;
 }
 const r=createRegions(seed);let previous=r.sample(-30000);for(let z=-29999;z<30000;z++){const current=r.sample(z);for(const key of ['grassland','tallGrass'])maxDelta=Math.max(maxDelta,Math.abs(current[key]-previous[key]));previous=current;}
}
assert(maxDelta<.0063);g.dispose();console.log(JSON.stringify({passed:true,cores,trianglesPerTuft:160,maxBlendStep:maxDelta}));
