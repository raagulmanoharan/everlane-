import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {coastX} from '../src/county-coast.js';
import {countySigns} from '../src/county-wayfinding.js';
import {countyBuildingMassing,buildingForLot} from '../src/county-building-massing.js';
import {approachWingWalls} from '../src/authored-road-surfaces.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
});
world.authored().all();
const signs=countySigns(county).filter(s=>s.id.startsWith('county-sign:'));
assert.equal(signs.length,959,'no warnings removed');
assert.equal(signs.filter(s=>s.subtitle==='JUNCTION AHEAD').length,945);
for(const s of signs){
  assert(s.oneSided,s.id);
  assert.equal(county.waterLevelAt(s.x,s.z),null,s.id);
  const nearest=county.nearest(s.x,s.z,{radius:24});
  assert.equal(nearest?.edge,s.road,s.id);
  for(const dx of [-1.25,0,1.25]){
    const x=s.x+Math.cos(s.heading)*dx,z=s.z-Math.sin(s.heading)*dx;
    assert.equal(county.candidates(x,z,1.25).length,0,s.id);
  }
}
console.log('Directional signs clear of adjacent lanes',signs.length);

const district=county.districts;
const parcels=district.within(-32360,-34801,208).filter(l=>l.countyRoad==='greyhaven-radial-8/part-2-2');
const block=parcels.map(buildingForLot);
assert.equal(block.length,16);
const physical=world.buildingLotsNear(-34801,208,-32360);
for(const parcel of parcels){
  const building=buildingForLot(parcel);
  assert(physical.includes(building));
  assert(district.near(parcel.z,1).includes(parcel));
  assert(district.localLots(parcel.x,parcel.z).includes(parcel));
  assert(district.within(parcel.x,parcel.z,1).includes(parcel));
  assert.deepEqual(countyBuildingMassing(parcel),countyBuildingMassing(building));
}
for(const lot of block){
  const plan=countyBuildingMassing(lot);
  assert.deepEqual(lot.colliders,plan.masses.map(m=>({
    center:[m.x,m.y,m.z],halfExtents:[m.w/2,m.h/2,m.d/2],
  })));
  for(const m of plan.masses){
    assert(m.d>0&&Math.abs(m.z)+m.d/2<=lot.depth/2+.001);
    assert(Math.abs(m.x)+m.w/2<=lot.width/2+.001);
  }
}
for(const side of [-1,1]){
  const lots=block.filter(l=>l.side===side);
  assert(new Set(lots.map(l=>l.architectureFamily)).size>=3);
  assert(new Set(lots.map(l=>l.floors)).size>=3);
}
console.log('Greyhaven frontages and colliders',block.length);

for(const [id,index] of [['cross-0-3',382],['peninsula-crescent',1656],
    ['peninsula-crescent',1995],['peninsula-sound',281],['peninsula-sound',778]]){
  const cell=county.roadCell(id,index);
  const walls=approachWingWalls(world,cell);
  assert(walls?.length,id+' '+index);
  for(const face of walls){
    for(const i of [0,2]){
      const [x,y,z]=face[i+1];
      assert(y<=world.groundHeightAt(x,z),'wall reaches the bank');
      assert(face[i][1]<cell.centers[i/2][1],'below deck height');
    }
  }
  assert(!approachWingWalls(world,county.roadCell(id,index-1)),'open span stays clear');
  console.log(id,index,walls.length);
}

// Sample the landward edge between vertices too. Estuaries are intentionally
// submerged, but a dry query here must always have terrain covering the seam.
assert(world.groundHeightAt(-31670.239,-9520)>0);
let checked=0;
for(let z=6000;z>-74000;z-=32){
  const start=coastX(z),end=coastX(z-32);
  for(const t of [0,.25,.5,.75]){
    const x=start+(end-start)*t+24,pz=z-t*32;
    if(county.waterLevelAt(x,pz)!==null)continue;
    assert(world.groundHeightAt(x,pz)>=0,'exposed sea edge at '+x+','+pz);
    checked++;
  }
}
console.log('Dry shoreline covered',checked);
