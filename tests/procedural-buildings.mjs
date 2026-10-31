import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildingLotAt } from '../src/buildings.js';
import { World } from '../src/world.js';
import { createPhysics } from '../src/physics.js';

const terrain = Object.create(World.prototype);
let seed = 2166136261;
for (const c of 'evergreen') seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
terrain.seed = seed | 0;
const roadCenter = terrain.roadCenter.bind(terrain), roadHeight = terrain.roadHeight.bind(terrain);
const point = (lot, x, z) => ({ x: lot.x + Math.cos(lot.angle) * x + Math.sin(lot.angle) * z,
  z: lot.z - Math.sin(lot.angle) * x + Math.cos(lot.angle) * z });
const result = { checks: [], lots: 0, activeLots: 0, types: [], maxFoundationError: 0, minimumRoadClearance: Infinity };

const types = new Set();
for (let index = -100; index <= 100; index++) {
  const lot = buildingLotAt(index, terrain.seed, roadCenter, roadHeight);
  assert.deepEqual(lot, buildingLotAt(index, terrain.seed, roadCenter, roadHeight), 'a site must regenerate identically');
  assert([lot.x, lot.y, lot.z, lot.angle, lot.width, lot.depth, lot.height].every(Number.isFinite));
  assert(lot.width > 5 && lot.width < 40 && lot.depth > 4 && lot.depth < 25, 'building dimensions must remain human scale');
  assert(lot.colliders.length > 0, 'solid structures need collision boxes');
  types.add(lot.type);
  for (const box of lot.colliders) {
    assert(box.center.every(Number.isFinite) && box.halfExtents.every(v => Number.isFinite(v) && v > 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const p = point(lot, box.center[0] + sx * box.halfExtents[0], box.center[2] + sz * box.halfExtents[2]);
      const clearance = Math.abs(p.x - roadCenter(p.z));
      result.minimumRoadClearance = Math.min(result.minimumRoadClearance, clearance);
      assert(clearance > 4.2, 'building colliders must not obstruct the carriageway');
    }
  }
  const activeLot = terrain.buildingLotsNear(lot.routeZ, 1).find(candidate => candidate.index === index && !candidate.settlement);
  if (activeLot) {
    result.activeLots++;
    for (const u of [-.45, 0, .45]) for (const v of [-.45, 0, .45]) {
      const p = point(activeLot, activeLot.width * u, activeLot.depth * v);
      const error = Math.abs(terrain.heightAt(p.x, p.z) - (activeLot.y - .12));
      result.maxFoundationError = Math.max(result.maxFoundationError, error);
      assert(error < .04, 'an active foundation must sit on its level terrain pad');
    }
    assert(terrain.buildingAccess(activeLot.side, activeLot.routeZ), 'active site entrance must open the matching roadside');
    assert(!terrain.buildingAccess(-activeLot.side, activeLot.routeZ), 'the driveway must not cut an unrelated opposite entrance');
    assert(!terrain.buildingAccess(activeLot.side, activeLot.routeZ + 30), 'site entrance must end beyond its driveway');
  }
  for (const dz of [-12, 0, 12]) {
    const z = lot.routeZ + dz;
    for (const x of [-3.4, 0, 3.4]) assert(Math.abs(terrain.heightAt(roadCenter(z) + x, z) - roadHeight(z)) < .019,
      'lot grading must not deform the driving lanes');
  }
  result.lots++;
}
assert.deepEqual([...types].sort(), ['cafe', 'lodge', 'service']);
assert.notDeepEqual(buildingLotAt(-7, terrain.seed, roadCenter, roadHeight),
  buildingLotAt(-7, terrain.seed + 31, roadCenter, roadHeight), 'seed must affect procedural variety');
result.types = [...types];
assert(result.activeLots > 0 && result.activeLots < result.lots, 'regional placement must retain some legacy sites and suppress others');
result.checks.push('201 deterministic sites spanning 128 km', 'all three building types',
  'all structural colliders clear the road', 'level foundations and driveway access for active sites', 'unchanged carriageway height');

// The closed café is solid, including where its visual façade has glass and doors.
// Driving directly toward it must be stopped by the streamed physics geometry.
const cafe = terrain.buildingAt(0), start = point(cafe, 0, -cafe.depth / 2 - 7);
const physics = await createPhysics(terrain, start.x, start.z);
const yaw = cafe.angle + Math.PI;
physics.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
for (let i = 0; i < 120; i++) physics.step(1 / 60, new Set());
const before = physics.body.translation();
for (let i = 0; i < 600; i++) physics.step(1 / 60, new Set(['gas']));
const hit = physics.body.translation();
const localDepth = (hit.x - cafe.x) * Math.sin(cafe.angle) + (hit.z - cafe.z) * Math.cos(cafe.angle);
assert(Math.hypot(hit.x - before.x, hit.z - before.z) > 1, 'vehicle must actually approach the façade');
assert(localDepth < -cafe.depth / 2 - .7, 'vehicle must stop before penetrating the building');
assert(hit.y > cafe.y + .3, 'vehicle must remain above the lot surface');
result.collision = { start, final: hit, localDepth, facadeDepth: -cafe.depth / 2, speed: physics.speed() };
physics.dispose();
result.checks.push('vehicle collides with the generated café');
result.passed = true;
fs.mkdirSync('artifacts', { recursive: true });
fs.writeFileSync('artifacts/procedural-buildings-results.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
