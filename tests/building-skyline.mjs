import assert from 'node:assert/strict';
import {createSettlementLots} from '../src/settlements.js';
import {buildingLotAt} from '../src/buildings.js';
import {World} from '../src/world.js';

let towns=0,villages=0,anchors=0,stepped=0;const heights=new Set(),anchorSlots=new Set();
for(let seed=0;seed<64;seed++){
 const village={id:'skyline:town',z:0,radius:180};
 const lots=createSettlementLots(village,seed,()=>0,()=>20),urban=lots[0].fogTown;
 assert.deepEqual(lots,createSettlementLots(village,seed,()=>0,()=>20),'revisiting must reproduce the same skyline');
 const tall=lots.filter(l=>l.skylineAnchor);
 assert.equal(tall.length,urban?1:0,'one tall anchor belongs to each town, never a rural village');
 if(urban){towns++;anchors++;anchorSlots.add(tall[0].id);assert(tall[0].height>25&&tall[0].height<35);assert.equal(tall[0].housing.kind,'apartments');assert(Math.max(...lots.map(l=>l.height))-Math.min(...lots.map(l=>l.height))>14,'a town must have a clearly varied skyline');}else villages++;
 for(const lot of lots){
  heights.add(lot.floors);if(!lot.housing)continue;
  const p=lot.housing;
  assert(p.floorHeight>=2.8&&p.floorHeight<=3.12,'actual human-scale floors, no stretched meshes');
  assert(Math.abs(p.height-(p.floors*p.floorHeight+.25))<1e-8);
  for(const b of p.bodies){
   assert(lot.colliders.some(c=>Math.abs(c.center[0]-b.x)<1e-8&&Math.abs(c.center[1]-(b.base+b.h/2))<1e-8&&Math.abs(c.center[2]-b.z)<1e-8&&Math.abs(c.halfExtents[1]*2-b.h)<1e-8),'each visible storey mass has matching collision');
   if(b.base>0){
    stepped++;const podium=p.bodies.find(q=>Math.abs(q.base+q.h-b.base)<1e-8);
    assert(podium&&Math.abs(b.x-podium.x)+b.w/2<podium.w/2&&Math.abs(b.z-podium.z)+b.d/2<podium.d/2,'upper floors must sit entirely on a wider podium');
   }
  }
  if(p.kind==='detached')assert(p.floors<=3);
  if(p.kind==='row_houses')assert(p.floors<=4);
 }
}
assert(towns>20&&villages>10&&anchorSlots.size>=4&&stepped>20);
assert(heights.has(1)&&heights.has(6)&&heights.has(11));
const towers=new Set();
for(let index=-1;index>=-40;index--){
 const lot=buildingLotAt(index,101,()=>0,()=>20,{type:'cafe',styles:['roadside_tower']});
 assert(lot.height>=18&&lot.height<35);towers.add(lot.floors);
 const main=lot.colliders[0];assert(Math.abs(main.center[1]+main.halfExtents[1]-lot.height)<1e-8,'roadside tower collider reaches its generated height');
}
assert(towers.size>=4);
// Moving a normal footprint by a metre once pushed a reference parcel across
// an exclusion boundary. The mirrored harbour approach and separate return
// road reserve six parcels; preserve the remaining ten and their tall anchor.
// Test the real world filter, not just the plan.
let worldSeed=2166136261;for(const c of 'evergreen')worldSeed=Math.imul(worldSeed^c.charCodeAt(0),16777619);
const world=Object.assign(Object.create(World.prototype),{seed:worldSeed|0});
const visible=world.buildingLotsNear(world.settlementStart(),220).filter(l=>l.fogTown);
assert.equal(visible.length,10,'height variation must retain town parcels outside the connected-road reservations');
const roadReservations=new Set([1,3,4,8,10,14]);
assert.deepEqual(visible.map(l=>l.id).sort(),Array.from({length:16},(_,i)=>i).filter(i=>!roadReservations.has(i)).map(i=>`village:-1:lot:${i}`).sort(),'only the six plots reserved by the revised Keeper Pier roads are omitted');
const anchor=visible.find(l=>l.skylineAnchor),c=Math.cos(anchor.angle),s=Math.sin(anchor.angle);
assert.equal(anchor.id,'village:-1:lot:2','the reference town must retain its skyline anchor');
for(const u of [-.45,0,.45])for(const v of [-.45,0,.45]){
 const x=anchor.x+c*anchor.width*u+s*anchor.depth*v,z=anchor.z-s*anchor.width*u+c*anchor.depth*v;
 assert(Math.abs(world.heightAt(x,z)-(anchor.y-.12))<.02,'the deeper anchor footprint must stay grounded');
}
console.log(JSON.stringify({passed:true,towns,villages,anchors,stepped,anchorSlots:anchorSlots.size,floors:[...heights].sort((a,b)=>a-b),towerFloors:[...towers].sort((a,b)=>a-b)}));
