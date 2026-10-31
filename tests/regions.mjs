import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRegions, REGION_LIMITS } from '../src/regions.js';

const checks = [], plan = createRegions('place-regression'), types = ['countryside', 'village', 'mountain'];
let maximumWeightStep = 0;
let previous = plan.sample(-50000);
const observedTypes = new Set();
for (let z = -49999; z <= 50000; z++) {
  const current = plan.sample(z);
  const sum = types.reduce((n, type) => n + current.weights[type], 0);
  assert(Math.abs(sum - 1) < 1e-12, `Weights do not sum to one at ${z}`);
  assert(types.every(type => current.weights[type] >= 0 && current.weights[type] <= 1));
  for (const property of ['vegetation', 'rockiness', 'openness']) assert(Number.isFinite(current[property]) && current[property] >= 0 && current[property] <= 1);
  assert(current.mountainSide >= -1 && current.mountainSide <= 1);
  for (const type of types) maximumWeightStep = Math.max(maximumWeightStep, Math.abs(current.weights[type] - previous.weights[type]));
  observedTypes.add(current.type); previous = current;
  assert(plan.cacheSize <= REGION_LIMITS.anchorCacheLimit);
  assert(plan.sampleCacheSize <= REGION_LIMITS.sampleCacheLimit);
  assert(plan.transitionCacheSize <= REGION_LIMITS.anchorCacheLimit);
  assert(plan.coreCacheSize <= REGION_LIMITS.anchorCacheLimit);
}
assert.equal(observedTypes.size, 3);
assert(maximumWeightStep <= 1.875 / REGION_LIMITS.minimumTransitionWidth + 1e-9, 'Blend changes too sharply across one metre');
checks.push('100 km normalized, bounded and continuous region fields with bounded caches');

for (const seed of ['evergreen', 'another-world', 0, -7291083, 2147483647]) {
  const regions = createRegions(seed), openingTypes = new Set();
  assert.equal(regions.sample(180).weights.countryside, 1);
  for (let z = 180; z >= -2820; z -= 10) openingTypes.add(regions.sample(z).type);
  assert.equal(openingTypes.size, 3, 'Opening 3 km must show all three place types');
  assert.equal(regions.anchor(-1).type, 'village');
  assert.equal(regions.anchor(-2).type, 'mountain');
}
checks.push('opening 3 km contains countryside, village and mountain across different seeds');

const endpoints = [];
for (let i = -50; i < 50; i++) {
  const t = plan.transition(i);
  assert(t.width >= REGION_LIMITS.minimumTransitionWidth && t.width <= REGION_LIMITS.maximumTransitionWidth);
  const gap = plan.anchor(i + 1).z - plan.anchor(i).z;
  assert(gap >= REGION_LIMITS.minimumAnchorSeparation && gap <= REGION_LIMITS.maximumAnchorSeparation);
  endpoints.push(t.start, t.center, t.end, plan.anchor(i).z);
}
const epsilon = .01;
let maxJoinValueJump = 0, maxJoinSlopeJump = 0;
for (const z of endpoints) {
  const a = plan.sample(z - epsilon), b = plan.sample(z), c = plan.sample(z + epsilon);
  for (const key of types) {
    const left = (b.weights[key] - a.weights[key]) / epsilon;
    const right = (c.weights[key] - b.weights[key]) / epsilon;
    maxJoinValueJump = Math.max(maxJoinValueJump, Math.abs(c.weights[key] - a.weights[key]));
    maxJoinSlopeJump = Math.max(maxJoinSlopeJump, Math.abs(right - left));
    assert(Math.abs(right - left) < 1e-6, `Region derivative is discontinuous at ${z}`);
  }
}
checks.push('transition endpoints, centres and anchor joins preserve continuous values and derivatives');

const locations = [-99184.2, -3000, -1450, -.01, 0, 180, 17892.9];
const expectations = locations.map(z => plan.sample(z));
const reloaded = createRegions('place-regression');
for (const z of [...locations].reverse()) assert.deepEqual(reloaded.sample(z), expectations[locations.indexOf(z)]);
for (let i = 0; i < 2000; i++) plan.sample(i * 1333.333);
for (let i = 0; i < locations.length; i++) assert.deepEqual(plan.sample(locations[i]), expectations[i], 'Cache eviction changed the plan');
assert.notDeepEqual(createRegions('different').sample(-4000), plan.sample(-4000));
checks.push('seeded layout survives reordered visits and cache eviction');

const villages = plan.villageCentersNear(0, 50000);
assert(villages.length > 10);
const ids = new Set();
for (const village of villages) {
  assert(!ids.has(village.id)); ids.add(village.id);
  assert(village.radius >= (REGION_LIMITS.minimumAnchorSeparation-REGION_LIMITS.maximumTransitionWidth)*.45 && village.radius <= 260);
  assert.equal(village.extent, village.radius * 2);
  assert(plan.villageCentersNear(village.z + village.radius - .01, 0).some(v => v.id === village.id), 'Overlapping village radius was omitted');
  assert(!plan.villageCentersNear(village.z + village.radius + .01, 0).some(v => v.id === village.id), 'Non-overlapping village was returned');
  for (const z of [village.z - village.radius, village.z, village.z + village.radius]) assert.equal(plan.sample(z).weights.village, 1, 'Settlement extends beyond the village core');
}
const gaps = new Set(), sequence = [];
for (let i = 3; i < 103; i++) { gaps.add(Math.round(plan.anchor(i + 1).z - plan.anchor(i).z)); sequence.push(plan.anchor(i).type); }
assert(gaps.size > 40, 'Regions have fixed lengths');
assert(sequence.some((type, i) => i > 0 && type === sequence[i - 1]), 'Adjacent matching regions should sometimes merge naturally');
for (const period of [3, 4, 5, 6]) assert(sequence.some((type, i) => i >= period && type !== sequence[i - period]), 'Place sequence is a short repeating cycle');
checks.push('village lots fit inside pure cores and region lengths/order vary without a short fixed cycle');

assert.throws(() => plan.sample(NaN), RangeError);
assert.throws(() => plan.villageCentersNear(0, -1), RangeError);
const report = { passed: true, checks, testedDistanceKm: 100, maximumWeightStep, maxJoinValueJump, maxJoinSlopeJump, villages: villages.length, cacheLimits: REGION_LIMITS };
fs.mkdirSync('artifacts', { recursive: true });
fs.writeFileSync('artifacts/regions-results.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
