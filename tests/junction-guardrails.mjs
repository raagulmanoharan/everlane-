import assert from 'node:assert/strict';
import { World } from '../src/world.js';
import { createCountyRoute } from '../src/county-route.js';
import { readAtlas } from '../tools/world/read-atlas.mjs';
import { authoredRoadCellsForTile, authoredRoadCellsNear, deckRailQuads, receivingCell } from '../src/authored-road-surfaces.js';
import { siteReceivingRoad } from '../src/site-receiving-road.js';
import { vergeWalls } from '../src/road-corridor.js';

const county = readAtlas();
const world = Object.assign(Object.create(World.prototype), {
  county, size: 64, seed: county.manifest.seedNumber, route: createCountyRoute(county),
});
const tiles = new Map();
let panels = 0;
function check(cell, expected) {
  assert.deepEqual(cell.rails, expected, cell.id);
  const {x, z} = cell.center;
  const ox = Math.floor((x+32)/64)*64, oz = Math.floor((z+32)/64)*64, key = ox+','+oz;
  if (!tiles.has(key)) tiles.set(key, authoredRoadCellsForTile(world, ox, oz));
  const drawn = tiles.get(key).find(c => c.id === cell.id);
  assert.ok(drawn, cell.id+' has a render tile');
  assert.deepEqual(drawn.rails, expected, cell.id+' visual coverage');
  const faces = deckRailQuads(cell);
  assert.equal(faces.length, expected.filter(Boolean).length, cell.id+' physical coverage');
  for (const side of [0,1]) {
    if (!expected[side]) continue;
    const a = drawn.points[side], b = drawn.points[side+2], face = faces.shift();
    assert.deepEqual(face[0], [a[0], a[1]+.55, a[2]]);
    assert.deepEqual(face[2], [b[0], b[1]+.55, b[2]]);
    panels++;
  }
}
function run(edge, count, expected, fromEnd = false) {
  const road = county.roads.get(edge);
  for (let i=0; i<count; i++) {
    const raw = county.roadCell(edge, fromEnd ? road.count-2-i : i);
    const resolved = receivingCell(world, raw);
    assert.equal(receivingCell(world, raw), resolved, 'reuse the tile decision for collision');
    check(resolved, expected);
    assert.equal(vergeWalls(world, resolved).length, 0, 'no wall across a lane or behind a rail');
  }
}

// Approach the headland crossroads. Only the outside of each turning fan
// carries a rail. The straight through lane is inside the paved intersection.
run('coast-feeder-128', 6, [true,true], true);
run('network-junction-423/turn-0-2', 10, [true,false]);
run('network-junction-423/turn-0-3', 6, [false,true]);
run('coast-feeder-128/part-0-2', 11, [false,false]);

// Replacement right turn after missing the first cue, then the cockpit fork.
run('coast-feeder-128/part-1-2', 6, [true,true], true);
run('coast-feeder-128/part-1-3', 10, [true,false]);
run('j5:-24/turn-1-2', 10, [true,false], true);
run('regional-150/part-2-1', 3, [true,true], true);
run('valley--24-5:access:70/turn-1-2', 10, [true,false], true);
run('valley--24-5:access:70/turn-0-2', 4, [false,true], true);

// The lighthouse turnoff starts nearly parallel to the coast road. Keep the
// opposite shoulder intact and the shared strip of asphalt free of barriers.
const site = world.authored().all().find(p => p.id === 'keeper_pier');
const entrance = site.journey.junctions.find(j => j.edge === 'main');
const cells = authoredRoadCellsNear(world, entrance.x, entrance.z, 80);
const coast = cells.filter(c => c.edge === site.receivingRoad.id);
const mouth = county.nearest(entrance.x, entrance.z).s;
const spans = (min,max) => coast.filter(c => c.station-mouth > min && c.station-mouth < max);
assert.ok(spans(-50,-15).length >= 3 && spans(0,55).length >= 6);
for (const c of spans(-50,-15)) check(c, [true,true]);
for (const c of spans(0,55)) check(c, [false,true]);
const spur = cells.filter(c => c.edge === 'main' && c.fromS < 55);
assert.ok(spur.length > 15);
// The new flare starts exactly on the coast road. A rail on either of
// the first two tapered panels would place metal in the merging shoulder.
// Check both meshes from the very first panel beyond the clearance line.
const road = siteReceivingRoad(world,site);
const gap = ([x,,z]) => Math.abs(x-road.roadCenter(z))-road.roadHalfWidth(z);
spur.sort((a,b)=>a.fromS-b.fromS);
assert.ok(Math.abs(gap(spur[0].points[0]))<.05,'taper must begin at road edge');
assert.ok(spur[2].fromS<6,'keep the protected run close to the fork');
for(const [index,c] of spur.entries()){
  const setback=Math.min(gap(c.points[0]),gap(c.points[2]));
  assert.equal(setback>=2.5,index>=2,c.id+' coastal rail clearance');
  check(c,[index>=2,false]);
}
console.log({panels, tiles:tiles.size});
