import assert from 'node:assert/strict';
import {createSettlementLots} from '../src/settlements.js';
import {blockLanes,neighborhoodPlantings,laneInfluence} from '../src/residential-blocks.js';
import {World} from '../src/world.js';
let blocks=0,rearHomes=0,plants=0,trees=0;const variants=new Set();
for(let seed=0;seed<80;seed++){
 const village={id:'village:test',z:0,radius:180},lots=createSettlementLots(village,seed,()=>0,()=>10),block=lots[0].neighborhood;
 if(!block)continue;blocks++;const lanes=blockLanes(block);assert(lots.length<=20);assert.deepEqual(lots,createSettlementLots(village,seed,()=>0,()=>10));
 for(const a of lots.filter(l=>l.residentialRow)){
  rearHomes++;variants.add(a.housing.kind);assert(a.housing.trees.length<=2);assert(a.side*Math.sin(a.angle)<0,'rear homes face the outer lane');
  for(const b of lots.filter(l=>!l.residentialRow&&l.side===a.side))assert(a.offset-a.housing.back>b.far+1,'back-to-back gardens must not intersect');
  assert(a.offset+10<block.laneOffset-3.3,'entrance paths must not cross the carriageway');
 }
 for(const side of block.sides)for(const dz of [-block.end,0,block.end])assert.equal(laneInfluence(lanes,side*block.laneOffset,dz,()=>0),1);
 const f=neighborhoodPlantings(lots,seed,64,0,()=>0,()=>8.1,lanes);assert.deepEqual(f,neighborhoodPlantings(lots,seed,64,0,()=>0,()=>8.1,lanes));assert(f.plants.length<=280&&f.trees.length<=64);plants+=f.plants.length;trees+=f.trees.length;
 for(const p of [...f.plants,...f.trees]){assert(laneInfluence(lanes,p.x,p.z,()=>0)<=.02,'lanes stay unplanted');for(const l of lots.filter(l=>l.housing)){const c=Math.cos(l.angle),s=Math.sin(l.angle),dx=p.x-l.x,dz=p.z-l.z,u=c*dx-s*dz,v=s*dx+c*dz;assert(!l.housing.parts.some(q=>(q.solid||/path|driveway|walk|surface/.test(q.role))&&Math.abs(u-q.x)<q.w/2&&Math.abs(v-q.z)<q.d/2),'buildings, paths and play surfaces remain clear');}}
}
assert(blocks>10&&rearHomes>70&&plants>5000&&trees>250,'neighborhood gaps receive substantial canopy and understory');
assert.deepEqual(neighborhoodPlantings([],5,0,0,()=>0,()=>8.1,[]),{plants:[],trees:[]},'open country remains unplanted');assert.equal(variants.size,2);
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);const w=Object.assign(Object.create(World.prototype),{seed:seed|0}),z=w.settlementStart('village');const block=w.buildingLotsNear(z,200).find(l=>l.neighborhood).neighborhood;
for(const lane of blockLanes(block))for(let q=lane.z0;q<lane.z1;q+=8){const x=w.roadCenter(q)+lane.side*(lane.min+lane.max)/2;assert(Math.abs(w.heightAt(x,q)-w.roadHeight(q))<.03,'lane terrain and physics share a level road profile');}
console.log(JSON.stringify({passed:true,blocks,rearHomes,plants,trees}));
