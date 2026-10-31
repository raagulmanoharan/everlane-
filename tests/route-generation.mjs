import assert from 'node:assert/strict';
import { createRoute, ROUTE_LIMITS } from '../src/route.js';

const seed = 'scenic-route-regression';
const route = createRoute(seed);
const reordered = createRoute(seed);
const points = [-50123.5, -720, -480, -180, -0.01, 0, 180, 651.1, 50749.5];
const expected = points.map(z => route.sample(z));
for (const z of [...points].reverse()) {
  assert.deepEqual(reordered.sample(z), expected[points.indexOf(z)], 'Generation order changed route');
}
assert.notEqual(route.center(-651.1), createRoute('another-route').center(-651.1), 'Seed is ignored');

let maxGrade = 0;
let maxCurvature = 0;
let minHeight = Infinity;
let maxCenter = 0;
// Includes negative and positive coordinates and crosses hundreds of knot joins.
for (let z = -50000; z <= 50000; z += 5) {
  const s = route.sample(z);
  assert.ok(Object.values(s).every(Number.isFinite), `Nonfinite sample at ${z}`);
  maxGrade = Math.max(maxGrade, Math.abs(s.grade));
  maxCurvature = Math.max(maxCurvature, s.curvature);
  minHeight = Math.min(minHeight, s.y);
  maxCenter = Math.max(maxCenter, Math.abs(s.x));
  assert.ok(Math.abs(s.x) <= ROUTE_LIMITS.corridorHalfWidth, `Corridor exceeded at ${z}`);
  assert.ok(s.y >= ROUTE_LIMITS.minimumElevation && s.y <= ROUTE_LIMITS.maximumElevation);
  assert.ok(Math.abs(s.dy) <= ROUTE_LIMITS.maximumGrade + 1e-12);
  assert.ok(s.curvature <= ROUTE_LIMITS.maximumCurvature + 1e-12);
  // A normal offset for a 7.5m verge has no local cusp at this curvature.
  assert.ok(s.curvature * 7.5 < 1);
  assert.ok(route.cacheSize <= ROUTE_LIMITS.cacheLimit, 'Knot cache grew without bound');
  assert.ok(route.sampleCacheSize <= ROUTE_LIMITS.sampleCacheLimit, 'Exact coordinate caches grew without bound');
}
for (let i = 0; i < points.length; i++) {
  assert.deepEqual(route.sample(points[i]), expected[i], 'Cache eviction changed route');
}
route.clearCache();
assert.equal(route.cacheSize, 0);
assert.equal(route.sampleCacheSize, 0);
assert.deepEqual(route.sample(points[0]), expected[0], 'Cache reset changed route');

for (const spacing of [110, 180, 600, 720, 1980]) {
  for (let knot = -20; knot <= 20; knot++) {
    const z = knot * spacing;
    const epsilon = 1e-4;
    for (const [fn, tolerance] of [
      ['center', 1e-4], ['height', 2e-5], ['derivative', 2e-6],
      ['heightDerivative', 2e-6], ['secondDerivative', 5e-8], ['heightSecondDerivative', 1e-8],
    ]) {
      assert.ok(Math.abs(route[fn](z - epsilon) - route[fn](z + epsilon)) < tolerance,
        `${fn} is discontinuous around ${z}`);
    }
    const numericDx = (route.center(z + epsilon) - route.center(z - epsilon)) / (2 * epsilon);
    const numericDy = (route.height(z + epsilon) - route.height(z - epsilon)) / (2 * epsilon);
    assert.ok(Math.abs(numericDx - route.derivative(z)) < 1e-8);
    assert.ok(Math.abs(numericDy - route.heightDerivative(z)) < 1e-8);
  }
}
for (const bad of [NaN, Infinity, -Infinity]) assert.throws(() => route.center(bad), RangeError);
assert.ok(ROUTE_LIMITS.minimumTurnRadius > 80);
assert.ok(ROUTE_LIMITS.maximumGrade < 0.08);
assert.ok(ROUTE_LIMITS.minimumElevation >= 3);
console.log(JSON.stringify({ passed: true, testedDistanceKm: 100, maxGrade, maxCurvature,
  minimumObservedRadius: 1 / maxCurvature, minHeight, maxCenter, limits: ROUTE_LIMITS }, null, 2));
