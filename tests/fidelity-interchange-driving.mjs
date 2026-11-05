import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readAtlas } from '../tools/world/read-atlas.mjs';
import { World } from '../src/world.js';
import { createCountyRoute } from '../src/county-route.js';
import { countyInterchanges } from '../src/county-interchanges.js';
import { highwaySurfaceAt } from '../src/road-profile.js';
import { routePoints } from '../tools/world/drive-path.mjs';
import { createCountyDriver } from '../tools/world/drive-vehicle.mjs';

// Shot 03 has an exit and an opposing-carriageway entry, not two legal exits.
// Test the actual physical fork in each permitted direction, including the
// trunk lane, the full ramp and the receiving road's swept junction connector.
const atlas = readAtlas(), m = atlas.manifest;
const world = Object.assign(Object.create(World.prototype), {
  county: atlas, seed: m.seedNumber, route: createCountyRoute(atlas), size: 64,
});
const drive = createCountyDriver(world), results = [];
const approaches = countyInterchanges(atlas).approaches.filter(a => a.fork.id === 'slip-1--1-1');
assert.equal(approaches.length, 2);
assert.equal(approaches.filter(a => a.exit).length, 1);
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const station = (p, id = p.id) => {
  const q = atlas.surfacesNear(p.x, p.z, 20).find(q => q.edge === id);
  let y = q?.surfaceY ?? p.y;
  if (Math.abs(p.x - world.roadCenter(p.z)) < world.roadHalfWidth(p.z))
    y = Math.max(y, highwaySurfaceAt(world, p.x, p.z));
  return { ...p, y };
};
const road = (id, reverse = false) => routePoints(atlas, world, id, reverse).map(p => station(p));

for (const a of approaches) {
  assert.equal(a.exit, a.flow === a.departureTravel);
  const trunk = [];
  // A centre-line trajectory would not verify the carriageway actually marked
  // for this movement. Stay in its outer lane before the taper/after the merge.
  for (let d = 180; d >= 0; d -= 4) {
    const z = a.fork.z - a.departureTravel * d;
    const x = world.roadCenter(z) + a.side * world.roadHalfWidth(z) * .65;
    trunk.push({x, z, y: highwaySurfaceAt(world, x, z), width: 6, id: 'trunk'});
  }
  const taper = road(a.taper.id).map(p => {
    const c = world.roadCenter(p.z), lane = world.roadHalfWidth(p.z) * .65;
    const lateral = Math.max(0, (p.x - c) * a.side);
    const x = p.x + a.side * lane * (1 - smooth(lateral / (lane * 1.8)));
    return station({...p, x});
  });
  const bend = road(a.bend.id);
  const turnId = a.exit ? 'j1:r-1/turn-0-3' : 'j1:r1/turn-1-3';
  const receivingId = a.exit ? 'cross-1-2' : 'cross-1-4';
  const receiving = road(receivingId, a.exit);
  const at = receiving[0];
  const nearby = receiving.filter(p => Math.hypot(p.x - at.x, p.z - at.z) <= 180);
  const outward = [...trunk, ...taper, ...bend, ...road(turnId, true), ...nearby];
  const path = a.exit ? outward : [...outward].reverse();
  assert.equal(path[0].id, a.exit ? 'trunk' : receivingId);
  assert.equal(path.at(-1).id, a.exit ? receivingId : 'trunk');
  const zTravel = a.exit ? taper.at(-1).z - taper[0].z : taper[0].z - taper.at(-1).z;
  assert.equal(Math.sign(zTravel), a.flow, 'respect signed carriageway flow');
  const name = `shot 03 ${a.exit ? 'southbound departure to Greywater west' : 'northbound entry from Greywater east'}`;
  try {
    results.push({...await drive(name, path, 11), classification: a.exit ? 'exit' : 'entry',
      flow: a.flow, fork: a.fork.id, taper: a.taper.id, bend: a.bend.id,
      turn: turnId, receivingRoad: receivingId, routeIds: [...new Set(path.map(p => p.id))]});
  } catch (error) {
    const trace = JSON.parse(fs.readFileSync('artifacts/county/drive-trace.json', 'utf8'));
    results.push({...trace, name, completed: false, error: error.stack, classification: a.exit ? 'exit' : 'entry'});
  }
  const artifactDirectory=process.env.FIDELITY_ARTIFACT_DIR||'artifacts/fidelity-execution-2026-11-04';
  fs.mkdirSync(artifactDirectory, {recursive: true});
  fs.writeFileSync(`${artifactDirectory}/terrain-interchange-physics.json`, JSON.stringify({
    atlas: m.sha256,
    kind: 'Production vehicle/Jolt physics; permitted lane directions, not rendered frames or hardware FPS evidence',
    interpretation: 'One southbound departure and one opposing northbound entry at the northern shot 03 split',
    results,
  }, null, 2));
}
const summary = {passed: results.every(r => r.completed), drives: results.length,
  km: results.reduce((n, r) => n + r.length, 0) / 1000,
  maxError: Math.max(...results.map(r => r.maxError)),
  recoveries: results.reduce((n, r) => n + r.recoveries, 0),
  failures: results.filter(r => !r.completed).map(r => ({name: r.name, error: r.error}))};
console.log(JSON.stringify(summary, null, 2));
assert(summary.passed, 'both legal shot 03 branch movements remain driveable');
