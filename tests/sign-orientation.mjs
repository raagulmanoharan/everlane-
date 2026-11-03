import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';
import {AUTHORED_DISCOVERY_BY_ID} from '../src/authored-discovery-plans.js';
import {writeFileSync,mkdirSync} from 'node:fs';
const alignment=(angle,sign,eye)=>{
 const dx=eye.x-sign.x,dz=eye.z-sign.z;
 return (Math.sin(angle)*dx+Math.cos(angle)*dz)/Math.hypot(dx,dz);
};
let signs=0,billboards=0,minFront=1,minReturn=1;
for(const seed of [1,42,-379914100]){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64});
 for(const p of world.authored().all())for(const sign of journeyWayfinding(world,p)){
  const edge=p.journey.edges.find(e=>e.id===sign.edge);
  for(const travel of [-1,1]){
   let eye;
   if(['entrance','return-mouth'].includes(sign.role))eye={x:world.roadCenter(sign.z-travel*45),z:sign.z-travel*45};
   else{
    const station=sign.s+travel*30,q=sampleJourney(p,edge.id,Math.max(0,Math.min(edge.length,station))/edge.length);
    const extra=station<0?station:station>edge.length?station-edge.length:0;
    eye=sitePoint(p,q.x+q.tx*extra,q.z+q.tz*extra);
   }
   const dot=alignment(sign.heading+(travel===1?Math.PI:0),sign,eye);
   assert(dot>(travel<0?.95:.5),`${seed}/${sign.id}: printed face is edge-on or backwards on approach ${travel}`);
   if(travel<0)minFront=Math.min(minFront,dot);else minReturn=Math.min(minReturn,dot);
  }
  signs++;
 }
 for(const clue of world.authored().clues().filter(c=>c.kind==='billboard')){
  assert(alignment(clue.angle+Math.PI,clue,{x:world.roadCenter(clue.z+70),z:clue.z+70})>.999);
  assert(alignment(clue.angle,clue,{x:world.roadCenter(clue.z-95),z:clue.z-95})>.25,'return print must remain visible from the opposite approach');
  const width=AUTHORED_DISCOVERY_BY_ID[clue.siteId].billboard.width;
  for(const dx of [-width*.32,width*.32]){
   const x=clue.x+Math.cos(clue.angle)*dx,z=clue.z-Math.sin(clue.angle)*dx;
   assert(world.authored().groundcoverExcludes(x,z,.1),'rotated supports must retain their vegetation clearance');
  }
  billboards++;
 }
 const county=world.roadSigns().near(-2200,300)[0];assert(county);
 const panel=world.placeCollidersNear(county.z,2).find(c=>c.id===county.id+':panel');
 assert.equal(panel.rotationY,county.heading,'collision panel must rotate with the visible county sign');
}
assert.equal(billboards,30);
mkdirSync('artifacts',{recursive:true});
const report={passed:true,seeds:3,signs,billboards,minFront,minReturn,checks:['both driving directions','curved approaches','rotated support clearances','matching panel collisions']};
writeFileSync('artifacts/sign-orientation-checks.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
