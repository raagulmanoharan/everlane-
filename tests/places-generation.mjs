import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { World } from '../src/world.js';
import { createRegions } from '../src/regions.js';
import { createRoadsidePlanner, createBarriers, getBarrierCells } from '../src/roadside.js';
import { createPhysics } from '../src/physics.js';

let seed = 2166136261;
for (const c of 'evergreen') seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
seed |= 0;
const world = Object.assign(Object.create(World.prototype), { seed });
const regions = createRegions(seed), result = { checks: [], regions: {}, lots: {}, barriers: {}, continuity: {} };
const point = (lot, u, v) => ({ x: lot.x + Math.cos(lot.angle) * u + Math.sin(lot.angle) * v,
  z: lot.z - Math.sin(lot.angle) * u + Math.cos(lot.angle) * v });
const axes = lot => [[Math.cos(lot.angle), -Math.sin(lot.angle)], [Math.sin(lot.angle), Math.cos(lot.angle)]];
const separated = (a, b) => [...axes(a), ...axes(b)].some(([x, z]) => {
  const radius = lot => { const [u, v] = axes(lot); return Math.abs(u[0] * x + u[1] * z) * lot.width / 2 + Math.abs(v[0] * x + v[1] * z) * lot.depth / 2; };
  return Math.abs((a.x - b.x) * x + (a.z - b.z) * z) >= radius(a) + radius(b);
});

const typeCounts = {}, regionSamples = [];
for (let z = -16000; z <= 1000; z += 10) {
  const a = regions.sample(z), b = createRegions(seed).sample(z);
  assert.deepEqual(a, b, 'regions must regenerate independently of cache or visit order');
  const weights = Object.values(a.weights);
  assert(weights.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
  assert(Math.abs(weights.reduce((n, v) => n + v, 0) - 1) < 1e-8, 'region weights must form a partition of unity');
  typeCounts[a.type] = (typeCounts[a.type] || 0) + 1;
  if (z % 1000 === 0) regionSamples.push({ z, type: a.type, weights: a.weights });
}
for (const kind of ['countryside', 'village', 'mountain']) assert(typeCounts[kind] > 0, `the route must contain ${kind}`);
assert.equal(regions.sample(180).type, 'countryside');
assert.equal(regions.sample(regions.anchor(-1).z).type, 'village');
assert.equal(regions.sample(regions.anchor(-2).z).type, 'mountain');
result.regions = { typeCounts, samples: regionSamples, firstVillage: regions.anchor(-1), firstMountain: regions.anchor(-2) };
result.checks.push('17 km of deterministic mixed regions, including the promised first sequence');

let maxHeightJump = 0, maxWeightJump = 0;
for (let index = -12; index <= 2; index++) {
  const t = regions.transition(index);
  for (const position of [t.center - t.width, t.center - t.width / 2, t.center, t.center + t.width / 2, t.center + t.width]) {
    const a = regions.sample(position - .001), b = regions.sample(position + .001);
    for (const key of ['countryside', 'village', 'mountain']) maxWeightJump = Math.max(maxWeightJump, Math.abs(a.weights[key] - b.weights[key]));
    for (const offset of [-300, -140, -35, -8, 0, 8, 35, 140, 300]) {
      const x = world.roadCenter(position) + offset;
      const left = world.heightAt(x, position - .001), right = world.heightAt(x, position + .001);
      assert(Number.isFinite(left) && Number.isFinite(right));
      maxHeightJump = Math.max(maxHeightJump, Math.abs(left - right));
    }
  }
}
assert(maxHeightJump < .03, 'region boundaries must not introduce terrain steps');
assert(maxWeightJump < .0001, 'region blending must not jump at boundaries');
for (let z = -14000; z < 200; z += 11) for (const x of [-3.4, 0, 3.4])
  assert(Math.abs(world.heightAt(world.roadCenter(z) + x, z) - world.roadHeight(z)) < 1e-8, 'regional terrain must preserve the carriageway');
result.continuity = { maxHeightJumpAcross2mm: maxHeightJump, maxWeightJumpAcross2mm: maxWeightJump };
result.checks.push('continuous region boundaries and undisturbed road height');

const lots = new Map();
for (let z = -14500; z < 500; z += 96) for (const lot of world.buildingLotsNear(z, 100)) lots.set(String(lot.id ?? lot.index), lot);
let minimumRoadClearance = Infinity, maxFoundationError = 0, villageLots = 0;
const buildingTypes = new Set();
for (const lot of lots.values()) {
  assert([lot.x, lot.y, lot.z, lot.angle, lot.width, lot.depth].every(Number.isFinite));
  assert(lot.width > 2 && lot.width < 40 && lot.depth > 2 && lot.depth < 30);
  assert(lot.colliders.length > 0, 'each visible solid building needs collision');
  buildingTypes.add(lot.type); villageLots += Number(Boolean(lot.settlement));
  const revisit = world.buildingLotsNear(lot.routeZ, 100).find(other => String(other.id ?? other.index) === String(lot.id ?? lot.index));
  assert.deepEqual(revisit, lot, 'a building must regenerate identically on revisit');
  for (const box of lot.colliders) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = point(lot, box.center[0] + sx * box.halfExtents[0], box.center[2] + sz * box.halfExtents[2]);
    const d = Math.abs(p.x - world.roadCenter(p.z)); minimumRoadClearance = Math.min(minimumRoadClearance, d);
    assert(d > 4.2, 'village and legacy colliders must clear the road');
  }
  for (const u of [-.4, 0, .4]) for (const v of [-.4, 0, .4]) {
    const p = point(lot, lot.width * u, lot.depth * v);
    const error = Math.abs(world.heightAt(p.x, p.z) - (lot.y - .12));
    maxFoundationError = Math.max(maxFoundationError, error);
    assert(error < .06, `building ${lot.id ?? lot.index} must meet its graded terrain`);
  }
  assert(world.buildingAccess(lot.side, lot.routeZ), 'driveway must open the matching roadside');
  assert.equal(world.barrierAt(lot.side, lot.routeZ).kind, 'none', 'access gaps must also clear collision/render cells');
}
const allLots = [...lots.values()];
for (let i = 0; i < allLots.length; i++) for (let j = i + 1; j < allLots.length; j++) {
  const a = allLots[i], b = allLots[j];
  if (Math.hypot(a.x - b.x, a.z - b.z) > 80) continue;
  assert(separated(a, b), `building footprints must not overlap: ${a.id ?? a.index}, ${b.id ?? b.index}`);
}
assert(villageLots >= 8 && buildingTypes.has('cottage') && buildingTypes.has('shop'), 'abandoned villages must contain a coherent building cluster');
result.lots = { total: lots.size, villageLots, types: [...buildingTypes].sort(), minimumRoadClearance, maxFoundationError };
result.checks.push('village clusters, deterministic lots, clear carriageway, level foundations and nonoverlapping footprints');

// Isolate lateral collision behavior from terrain slopes while keeping the real
// procedural planner and the real streamed Rapier wall/rail implementation.
const flat = { heightAt: () => 0, roadCenter: () => 0, roadHeight: () => 0, buildingLotsNear: () => [] };
const planner = createRoadsidePlanner(seed, { regionAt: z => regions.sample(z), heightAt: flat.heightAt,
  roadCenter: flat.roadCenter, roadHeight: flat.roadHeight, accessAt: () => false });
flat.barrierAt = (side, z) => planner.sample(side, z);
const selected = {};
for (let z = -14000; z <= 200 && Object.keys(selected).length < 3; z += 2) for (const side of [-1, 1]) {
  const sample = flat.barrierAt(side, z), kind = sample.kind;
  if (!selected[kind] && [-6, -4, 0, 4, 6].every(d => flat.barrierAt(side, z + d).kind === kind)) selected[kind] = { side, z, ...sample };
}
for (const kind of ['none', 'stone', 'guardrail']) assert(selected[kind], `roadside must contain ${kind} sections`);
const cells = getBarrierCells(flat, -14000, 200);
assert(cells.every(c => c.kind !== 'none' && c.z1 > c.z0 && c.height > c.bottom));
assert(cells.filter(c => c.kind === 'guardrail').every(c => c.bottom >= .4), 'guardrails must not conceal full-height wall collision');
for (const cell of cells) assert.equal(flat.barrierAt(cell.side, (cell.z0 + cell.z1) / 2).kind, cell.kind);
const materials = ['wallMaterial', 'capMaterial', 'roadsideRoof', 'roadsideMetal', 'roadsideReflector'];
const visualFixture = { ...flat };
for (const key of materials) visualFixture[key] = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
for (const oz of [128, ...Object.values(selected).map(s => Math.round(s.z / 64) * 64)]) {
  const group = new THREE.Group();
  createBarriers(visualFixture, 0, oz, group);
  assert.deepEqual(group.userData.barriers, getBarrierCells(flat, oz - 32, oz + 32), 'rendered segments and physics must consume identical cells');
  for (const geometry of group.userData.ownedGeometries) {
    assert([...geometry.attributes.position.array].every(Number.isFinite), 'roadside geometry must have finite vertices');
    geometry.dispose();
  }
  group.traverse(mesh => { if (mesh.isInstancedMesh) mesh.dispose(); });
  if (oz === 128) assert.equal(group.children.length, 0, 'the open starting stretch must not render hidden stone or rail');
}
for (const key of materials) visualFixture[key].dispose();

async function driveAcross(terrain, z, side) {
  const p = await createPhysics(terrain, side * 1.5, z), yaw = -side * Math.PI / 2;
  try {
    p.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    for (let i = 0; i < 120; i++) p.step(1 / 60, new Set());
    const start = { ...p.body.translation() };
    for (let i = 0; i < 480 && p.body.translation().x * side < 14; i++) p.step(1 / 60, new Set(['gas']));
    return { start, end: { ...p.body.translation() }, speed: Math.abs(p.speed()), side, z };
  } finally { p.dispose(); }
}
for (const kind of ['none', 'stone', 'guardrail']) {
  const sample = selected[kind], driven = await driveAcross(flat, sample.z, sample.side);
  assert((driven.end.x - driven.start.x) * sample.side > 1, 'test vehicle must actually drive toward the roadside');
  if (kind === 'none') assert(driven.end.x * sample.side > 12, 'open verge must allow driving off the road');
  else assert(driven.end.x * sample.side < 7.8 && driven.speed < .8, `${kind} barrier must stop the vehicle`);
  result.barriers[kind] = driven;
}
const gapAt = selected.stone;
const gapPlanner = createRoadsidePlanner(seed, { regionAt: z => regions.sample(z), heightAt: flat.heightAt,
  roadCenter: flat.roadCenter, roadHeight: flat.roadHeight,
  accessAt: (side, z) => side === gapAt.side && Math.abs(z - gapAt.z) < 4 });
const gapTerrain = { ...flat, barrierAt: (side, z) => gapPlanner.sample(side, z) };
assert.equal(gapTerrain.barrierAt(gapAt.side, gapAt.z).kind, 'none');
assert(!getBarrierCells(gapTerrain, gapAt.z - 2, gapAt.z + 2).some(c => c.side === gapAt.side), 'driveway must remove the same physics cells as visuals');
result.barriers.driveway = await driveAcross(gapTerrain, gapAt.z, gapAt.side);
assert(result.barriers.driveway.end.x * gapAt.side > 12, 'no invisible collider may block an open driveway');
result.checks.push('shared barrier cells, open-verge departure, solid stone/rail impact, and a physically open driveway');
result.passed = true;
fs.mkdirSync('artifacts', { recursive: true });
fs.writeFileSync('artifacts/places-generation-results.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
