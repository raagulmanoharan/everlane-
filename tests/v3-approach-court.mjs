// Verify rendered box plans, shared collision and the full width of the
// link beyond the schoolteacher's turnout. No change to the road plan.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {createTurnouts,roadStation} from '../src/narrative/turnouts.js';
import {sitePoint} from '../src/authored-sites.js';
import {journeyFixtures,journeyFixtureColliders} from '../src/journey-fixtures.js';
import {ROAD_SHOULDER} from '../src/road-corridor.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const bays=createTurnouts(world,true),drive=createCountyDriver(world);
const {road}=bays.entry('court'),{width}=county.roads.get(road);
const court=world.authored().plan('departure_court');
const fixtures=journeyFixtures(court),boxes=journeyFixtureColliders(world,court);
const apartment=boxes.find(b=>b.id==='departure_court:journey:27');
const pole=boxes.find(b=>b.id==='departure_court:journey:342');
const front=fixtures.boxes[27];
assert.equal(front.material,'brick');
const centre=sitePoint(court,front.x,front.z);
assert.equal(apartment.x,centre.x);
assert.equal(apartment.z,centre.z);
assert.equal(apartment.rotationY,court.angle+front.angle);
assert.deepEqual(apartment.halfExtents,[front.w/2,front.h/2,front.d/2]);
const anchor=fixtures.wires[0].a;
const start=sitePoint(court,anchor.x,anchor.z);
assert.equal(pole.x,start.x);
assert.equal(pole.z,start.z);

let clearance=Infinity;
for(const box of [apartment,pole]){
  const c=Math.cos(box.rotationY),s=Math.sin(box.rotationY);
  const [w,h,d]=box.halfExtents;
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
    const x=box.x+c*w*i/8+s*d*j/8,z=box.z-s*w*i/8+c*d*j/8;
    const hit=county.nearest(x,z,{radius:45});
    assert.equal(hit.edge,road);
    clearance=Math.min(clearance,hit.distance-width/2);
    assert.ok(!world.waterAt(x,z));
    assert.ok(world.groundHeightAt(x,z)>=box.y-h-.015,'unsupported foundation');
  }
  // Separating axes for each pair of rotated footprints.
  for(const other of boxes){
    if(other===box)continue;
    const reach=(item,axis)=>Math.abs(Math.cos(item.rotationY-axis))*item.halfExtents[0]+
      Math.abs(Math.sin(item.rotationY-axis))*item.halfExtents[2];
    const separate=axis=>Math.abs((box.x-other.x)*Math.cos(axis)-(box.z-other.z)*Math.sin(axis))>
      reach(box,axis)+reach(other,axis);
    assert.ok([box,other].some(b=>separate(b.rotationY)||separate(b.rotationY+Math.PI/2)),other.id);
  }
}
assert.ok(clearance>ROAD_SHOULDER,'clear the entire shoulder');
console.log('Minimum lateral distance from court fixtures to edge paint (m)',clearance);
for(const dir of [-1,1])for(const offset of [width/8,3*width/8,width/2+.45]){
  const path=Array.from({length:25},(_,i)=>({
    ...roadStation(county,road,231+(i-12)*dir,dir,offset),width
  }));
  const result=await drive('Departure Court '+dir+'/'+offset,path,14,{passengerKg:70});
  assert.equal(result.recoveries,0);
  assert.equal(result.maxFlight,0);
  assert.equal(result.finalContacts,4);
  assert.ok(result.completed&&result.maxError<.4&&result.maxSpeed>13);
}
bays.dispose();
