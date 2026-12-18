import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {mapRoads} from '../src/map-roads.js';
import {destinations} from '../src/map-chart.js';
import {createRoutePlanner} from '../src/county-route-planner.js';
import {westReach,REACH,STOP,PORTAL_EAST,PORTAL_WEST} from '../src/west-reach.js';
import {vergeWalls} from '../src/road-corridor.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const reach=westReach(county),drive=createCountyDriver(world);
const planner=createRoutePlanner(county,mapRoads(county,[]));
const places=destinations(county,[]);
for(const id of ['west-reach','dunwich']){
  const target=places.find(p=>p.id===id);
  const job=planner.search(reach.start(true),target,180);
  let step;
  do step=job.next();while(!step.done);
  const path=step.value;
  assert.ok(path?.metres>1080);
  assert.ok(path.legs[0].arc.reverse);
  assert.ok(path.legs[0].to.s<=reach.east.s+22);
  console.log('From the lay-by to '+target.name,Math.round(path.metres),'metres');
}
const clear=vergeWalls(world,county.roadCell(REACH,STOP)).find(w=>w.side===1);
assert.ok(clear);
const [x,,z]=clear.face[0];
assert.ok(Math.hypot(x-reach.man.x,z-reach.man.z)>1.7,'Wall obstructs the walk to the door');
assert.equal(reach.coverage(reach.stop),0);
assert.equal(reach.coverage(reach.west),0);
assert.equal(reach.coverage(reach.east),0);
for(let i=PORTAL_WEST;i<PORTAL_EAST;i++){
  assert.deepEqual(county.roadCell(REACH,i).rails,[true,true]);
  if(i>PORTAL_WEST+3&&i<PORTAL_EAST-3){
    assert.equal(reach.coverage(reach.station(i,3)),1);
    assert.equal(reach.coverage(reach.station(i,-3)),1);
    assert.equal(reach.coverage(reach.station(i,12)),0);
  }
}
for(const direction of [-1,1]){
  const track=Array.from({length:189},(_,n)=>{
    const i=(direction===-1?298:110)+direction*n;
    return {...reach.station(i,-direction*2.35),width:8};
  });
  const result=await drive(direction<0?'Dunwich bound':'West Reach return',track,15,{passengerKg:70});
  assert.ok(result.completed&&result.maxError<.55&&result.recoveries===0);
}
