import assert from "node:assert/strict";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { districtWeight, districtAt } from "../src/county-districts.js";
import { drivingSurfaceAt } from "../src/driving-surfaces.js";
import { buildingVegetationExcludes } from "../src/overgrowth.js";
const atlas = readAtlas(),
  m = atlas.manifest,
  world = Object.assign(Object.create(World.prototype), {
    county: atlas,
    seed: m.seedNumber,
    route: createCountyRoute(atlas),
    size: 64,
  });
assert.deepEqual(
  new Set(m.districts.map((d) => d.kind)),
  new Set(["city", "village", "lakeside", "forest", "countryside", "desert"]),
);
for (const d of m.districts) {
  assert.equal(districtWeight(d, d.x, d.z), 1);
  assert.equal(districtWeight(d, d.x + d.rx * 1.11, d.z), 0);
  assert(
    Math.abs(
      districtWeight(d, d.x + d.rx * 0.9, d.z) -
        districtWeight(d, d.x + d.rx * 0.9 + 1, d.z),
    ) <
      4 / d.rx,
    "soft ecological boundary",
  );
  if (["city", "village"].includes(d.kind)) {
    const lots = m.districtLots.filter((l) => l.countyDistrict === d.id);
    assert(
      lots.length >= (d.kind === "city" ? 200 : 30),
      d.id + " needs real frontage",
    );
    assert(new Set(lots.map((l) => l.height)).size > 1, "varied skyline");
  }
}
for (let x = -30000; x < 30000; x += 1103)
  for (let z = -72000; z < 4000; z += 1701)
    assert.deepEqual(
      atlas.districts.at(x, z),
      districtAt(x, z, m.districts),
      "spatial district lookup preserves soft overlaps",
    );
for (const l of m.districtLots) {
  assert(
    Number.isFinite(l.index),
    "numeric seed for existing building/plant kits",
  );
  assert(atlas.roads.has(l.countyRoad));
  assert(atlas.districts.near(l.z, 1).includes(l));
  assert(
    buildingVegetationExcludes(world, l.x, l.z),
    "no foliage inside buildings",
  );
  assert(
    Math.abs(world.groundHeightAt(l.x, l.z) - (l.y - 0.12)) < 0.02,
    "grounded foundation " + l.id,
  );
  const c = Math.cos(l.angle),
    s = Math.sin(l.angle);
  for (const side of [-1, 1])
    for (let t = -1; t <= 1.001; t += 0.25)
      for (const [u, v] of [
        [(side * l.width) / 2, (t * l.depth) / 2],
        [(t * l.width) / 2, (side * l.depth) / 2],
      ]) {
        const x = l.x + c * u + s * v,
          z = l.z - s * u + c * v,
          q = atlas.nearest(x, z);
        if (q)
          assert(
            q.distance - q.width / 2 > 1.7,
            `building blocks road ${l.id}`,
          );
      }
}
for (const [parent, surface] of [
  ["detour-3--1", "dirt"],
  ["detour-5-1", "gravel"],
]) {
  const r = m.roads.find((r) => r.parent === parent && r.length > 300),
    i = r.start + Math.floor(r.count / 2),
    a = i * 8,
    p = {
      x: atlas.points[a],
      y: atlas.points[a + 1] + 0.055,
      z: atlas.points[a + 2],
    };
  assert.equal(r.surface, surface);
  assert.equal(
    drivingSurfaceAt(world, p),
    surface,
    "wheel audio follows unpaved surface",
  );
}
assert.equal(world.regionAt(-62000, 21500).aridity, 1);
assert.equal(world.regionAt(-28800, -17000).woodland, 1);
assert.equal(m.roadworks.length, 3);
for (const w of m.roadworks) {
  assert.equal(w.signs.length, 2, "advance warning in both directions");
  const r = atlas.roads.get(w.road);
  assert(w.start > 180 && w.start + w.length + 180 < r.length);
  for (const p of w.path) {
    const q = atlas.nearest(p.x, p.z);
    assert(
      q.distance + p.width / 2 < r.width / 2 + 0.02,
      "diversion stays on paved carriageway",
    );
    assert(
      Math.abs(q.surfaceY - p.y) < 0.02,
      "temporary paint on actual road grade",
    );
    for (const b of w.barriers) {
      const dx = p.x - b.x,
        dz = p.z - b.z,
        c = Math.cos(b.rotationY),
        s = Math.sin(b.rotationY),
        u = c * dx - s * dz,
        v = s * dx + c * dz;
      if (Math.abs(v) < 4)
        assert(
          Math.abs(u) - b.halfExtents[0] > 2.75,
          "both lanes clear the barrier with vehicle-width margin",
        );
    }
  }
  for (let i = 1; i < w.path.length - 1; i++) {
    const a = w.path[i - 1],
      b = w.path[i],
      c = w.path[i + 1],
      u = [b.x - a.x, b.z - a.z],
      v = [c.x - b.x, c.z - b.z];
    assert(
      (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)) >
        0.999,
      "gentle lane taper",
    );
  }
}
console.log(
  JSON.stringify({
    passed: true,
    districts: m.districts.length,
    lots: m.districtLots.length,
    roadworks: m.roadworks.length,
  }),
);
