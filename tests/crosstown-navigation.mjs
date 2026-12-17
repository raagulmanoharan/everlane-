import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {avenueAt} from '../src/crosstown.js';
import {createRoutePlanner,traceRoute} from '../src/county-route-planner.js';
import {mapPin,routeGuide} from '../src/route-guidance.js';
const atlas=readAtlas(),paths=atlas.manifest.roads.map(r=>{
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=r.start*8;i<(r.start+r.count)*8;i+=8){
    const x=atlas.points[i],z=atlas.points[i+2];
    bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z);
    bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z);
  }
  return {r,bounds};
});
const plan=createRoutePlanner(atlas,paths),base=850/76800;
const sea=mapPin(plan,atlas,{x:-6400-370/base,z:-34000},base);
assert.match(sea.error,/water/);
// The former point moved beyond the 150 m catchment when Regional 93
// was re-graded. Verify that the original limit still rejects it.
if(atlas.manifest.peninsula)assert(mapPin(plan,atlas,{x:-6400,z:-34000},base).error);
const verge={x:-6400,z:atlas.manifest.peninsula?-34400:-34000};
const far=mapPin(plan,atlas,verge,base);
assert(far.confirm&&far.hit.offset<150);
assert(mapPin(plan,atlas,verge,base*60).error);
const origin=avenueAt(atlas,0),end=avenueAt(atlas,983);
const dest=mapPin(plan,atlas,end,base*60);
assert(dest.hit&&!dest.confirm);
const direct=plan(origin,dest.hit);
assert(Math.abs(direct.metres-983)<.2);
assert.equal(direct.name,'Crosstown Hill');
const guide=routeGuide(direct);
for(let s=0;s<=962;s+=8){
  const cue=guide(avenueAt(atlas,s));
  assert.equal(cue.arrow,'●');
  assert(Math.abs(983-s-cue.metres)<.5);
}
assert(guide(end).arrived);
assert(guide({x:end.x,z:end.z+100}).lost);
const side=atlas.manifest.roads.find(r=>r.parent==='mere-city:north:11'&&r.crosstown&&r.length>100);
const k=(side.start+Math.floor(side.count*.5))*8;
const target={x:atlas.points[k],z:atlas.points[k+2]};
const route=plan(origin,target),turn=routeGuide(route)(origin);
assert.equal(turn.name,'Foundry Street');
assert(['↱','↰'].includes(turn.arrow));
assert(turn.metres>330&&turn.metres<400);
const job=plan.search(origin,target,90);
let result;
do result=job.next();while(!result.done);
assert.equal(result.value.metres,route.metres);
// Follow the actual road polyline past four turns and into the destination.
const street=atlas.roads.get('mere-city:east:10/part-11-2');
const index=8*(street.start+Math.floor(street.count*.5));
const block=plan(origin,{x:atlas.points[index],z:atlas.points[index+2]});
const follow=routeGuide(block),instructions=[];
function record(x,y){
  const cue=follow({x,z:-y});
  assert(!cue.lost);
  const label=cue.arrived?'arrived':cue.arrow+cue.name;
  if(instructions.at(-1)!==label)instructions.push(label);
}
traceRoute({moveTo:record,lineTo:record},block);
assert.deepEqual(instructions,['↱Alder Avenue','↰Mere Street 10 E–W','↱Mere Street 12 N–S','↰Mere Avenue 11 E–W','●Mere Avenue 11 E–W','arrived']);
console.log('Map pins, hill progress, arrival, off-route, Foundry Street and four consecutive turns passed.');
