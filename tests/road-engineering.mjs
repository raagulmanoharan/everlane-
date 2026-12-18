import assert from "node:assert/strict";
import fs from "node:fs";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { deckRailQuads } from "../src/authored-road-surfaces.js";
import { countySigns } from "../src/county-wayfinding.js";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
const atlas = readAtlas(),
  m = atlas.manifest;
const world = Object.assign(Object.create(World.prototype), {
  county: atlas,
  seed: m.seedNumber,
  route: createCountyRoute(atlas),
  size: 64,
});
const aprons = m.nodes.filter((n) => n.highwayApron);
assert.equal(
  aprons.length,
  16,
  "every interchange slip needs a parallel approach",
);
const slopes = [];
for (const n of aprons)
  assert(
    Math.abs(n.y - atlas.trunkAt(n.z).y) < 0.03,
    "ramp apron remains on highway grade",
  );
for (const district of ["mere-city", "dunwich"]) {
  const roads = m.roads.filter(
    (r) => r.parent === `${district}-crosstown-flyover`,
  );
  assert(roads.length > 5);
  for (const r of roads) {
    assert.equal(r.laneLayout, "four-lane");
    assert.equal(r.width, 15.4);
    for (let i = r.start + 1; i < r.start + r.count; i++) {
      const a = (i - 1) * 8,
        b = i * 8;
      slopes.push(
        Math.abs(atlas.points[b + 1] - atlas.points[a + 1]) /
          Math.hypot(
            atlas.points[b] - atlas.points[a],
            atlas.points[b + 2] - atlas.points[a + 2],
          ),
      );
    }
  }
  const middle = roads[Math.floor(roads.length / 2)],
    index = middle.start + Math.floor(middle.count / 2);
  const cell = atlas
    .cellsNear(atlas.points[index * 8], atlas.points[index * 8 + 2], 15)
    .find((c) => c.edge === middle.id && c.structure === "deck");
  assert(cell, "real deck exists");
  assert(
    deckRailQuads(cell).length >= 4,
    "solid parapet faces are also collision surfaces",
  );
}
assert(Math.max(...slopes) < 0.066, "flyovers must not kick upward sharply");
assert.equal(
  countySigns(atlas).filter((s) => s.id.startsWith("flyover-advance:")).length,
  4,
);
const transitions = m.roads.filter((r) => r.accessTransition);
assert(transitions.length > 20, "mixed-surface junctions need a gradual apron");
let mouths = 0;
let filledCorners = 0;
const checkedSplits = new Set();
for (const r of m.roads.filter((r) => r.kind === "fork")) {
  const split = atlas.splitJunctions.has(r.junction);
  if (!split && filledCorners >= 100) continue;
  const index = r.start + Math.floor((r.count - 2) / 2),
    p = index * 8;
  if (!(atlas.points[p + 6] & 32)) continue;
  const c = atlas
    .cellsNear(atlas.points[p], atlas.points[p + 2], 8)
    .find((c) => c.edge === r.id && c.index === index - r.start);
  if (split) {
    assert(c && [0, 1].includes(c.splitInside), "rural fork has an island side");
    for (const i of [0, 2]) {
      const a = c.points[i], b = c.points[i + 1];
      assert(Math.abs(Math.hypot(a[0]-b[0], a[2]-b[2])-r.width)<.01,
        "turn keeps its surveyed width instead of filling the island");
    }
    checkedSplits.add(r.junction);
  } else {
    assert(
      c?.markingPoints && c.pavement,
      "junction has one published rounded pavement surface",
    );
  }
  const center = c.points.reduce(
    (s, p) => ({ x: s.x + p[0] / 4, z: s.z + p[2] / 4 }),
    { x: 0, z: 0 },
  );
  assert(
    atlas.excludes(center.x, center.z, 0.1),
    "no grass island inside the paved turning radius",
  );
  const surface = world.driveSurfaceAt(center.x, center.z, c.center.y + 1.2);
  assert(surface, "filled corner is recognised as a driving surface");
  const clearance = surface.surfaceY - world.heightAt(center.x, center.z);
  if (c.structure === "deck") {
    assert(clearance >= c.deckThickness + .79, "allow clearance below the entire turning deck");
  } else {
    assert(Math.abs(clearance) < 0.2, "terrain does not poke through the junction fill");
  }
  if (!split) filledCorners++;
}
assert.equal(checkedSplits.size, atlas.splitJunctions.size, "check every narrowed fork");
assert(filledCorners === 100, "cover junctions throughout the city network");
for (const r of transitions) {
  const a = r.start * 8,
    b = (r.start + r.count - 2) * 8;
  const first = atlas
    .cellsNear(atlas.points[a], atlas.points[a + 2], 15)
    .find((c) => c.edge === r.id && c.index === 0);
  const last = atlas
    .cellsNear(atlas.points[b], atlas.points[b + 2], 15)
    .find((c) => c.edge === r.id && c.index === r.count - 2);
  assert(
    first?.finish && last?.finish,
    "apron must use the shared wet road transition material",
  );
  assert.equal(
    first.finish[0][0],
    r.accessTransition.from === "asphalt" ? 0 : 1,
  );
  assert.equal(last.finish[1][0], r.accessTransition.to === "asphalt" ? 0 : 1);
  for (let i = r.start; i < r.start + r.count - 1; i++) {
    const f = atlas.points[i * 8 + 6];
    assert(!(f & 8) || !(f & 1), "open mouth must not have left railing");
    assert(!(f & 16) || !(f & 2), "open mouth must not have right railing");
    if (f & 24) mouths++;
  }
}
const result = {
  passed: true,
  parallelRampApproaches: aprons.length,
  flyoverMaxGrade: Math.max(...slopes),
  surfaceTransitions: transitions.length,
  openMarkingCells: mouths,
  splitJunctions: checkedSplits.size,
  filledCorners,
};
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/road-engineering.json",
  JSON.stringify(result, null, 2),
);
console.log(result);
