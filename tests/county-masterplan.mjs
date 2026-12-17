import assert from "node:assert/strict";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { coastX, coastDistance } from "../src/county-coast.js";
import { COUNTY } from "../src/county-config.js";
import { recoveryReason } from "../src/world-boundary.js";
const atlas = readAtlas(),
  m = atlas.manifest;
const world = Object.assign(Object.create(World.prototype), {
  county: atlas,
  seed: m.seedNumber,
  route: createCountyRoute(atlas),
  size: 64,
});
assert.equal(m.statistics.countyAreaKm2, 6144, "retain the larger county");
const center = [],
  coast = [];
for (let z = COUNTY.trunk.minZ; z < COUNTY.trunk.maxZ; z += 40) {
  center.push(world.roadCenter(z));
  coast.push(coastX(z));
}
assert(
  Math.max(...center) - Math.min(...center) > 8000,
  "valley route must meander between regions",
);
assert(
  Math.max(...coast) - Math.min(...coast) > 8500,
  "bays and headlands must shape coastal navigation",
);
const settlements = new Map(m.settlements.map((s) => [s.id, s]));
for (const [id, blocks] of [
  ["mere-city", 1000],
  ["dunwich", 600],
  ["greyhaven", 500],
])
  assert(
    settlements.get(id).blocks > blocks,
    `${id} needs multiple connected neighbourhoods`,
  );
// A shared graph node must be one physical road level, including bridge ramps.
const levels = new Map();
for (const road of m.roads)
  for (const [join, index] of [
    [road.connections[0], road.start],
    [road.connections.at(-1), road.start + road.count - 1],
  ]) {
    const y = atlas.points[index * 8 + 1],
      old = levels.get(join.node);
    if (old !== undefined)
      assert(
        Math.abs(y - old) < 0.25,
        `disconnected road elevations at ${join.node}: ${y} / ${old}`,
      );
    else levels.set(join.node, y);
  }
let nearSea = Infinity;
for (const road of m.roads)
  for (let i = road.start; i < road.start + road.count; i += 11) {
    const a = i * 8,
      x = atlas.points[a],
      z = atlas.points[a + 2];
    nearSea = Math.min(nearSea, coastDistance(x, z));
    assert(
      coastDistance(x, z) > road.width / 2,
      `road runs into sea: ${road.id} at ${x},${z}`,
    );
  }
assert.deepEqual(m.rivers.map(r=>r.id),m.peninsula
  ? ['mere-river','crescent','dawn-burn','otter','eel','saw'] : ['mere-river']);
const river = m.rivers[0];
assert(
  coastDistance(river.points[0].x, river.points[0].z) < 0,
  "river opens into sea",
);
let riverSamples = 0,
  riverDecks = 0;
for (const p of river.points.filter((_, i) => i % 7 === 0)) {
  if (coastDistance(p.x, p.z) < 0) continue;
  assert(world.heightAt(p.x, p.z) < p.y - 1, "river has a carved bed");
  assert.equal(recoveryReason(world, { x: p.x, z: p.z, y: p.y }), "water");
  riverSamples++;
}
for (const r of m.roads)
  for (let i = r.start; i < r.start + r.count - 1; i += 9) {
    const a = i * 8,
      q = atlas.riverField.at(atlas.points[a], atlas.points[a + 2]);
    if (!q) continue;
    assert(atlas.points[a + 6] & 4, `river crossing needs a deck: ${r.id}`);
    assert(
      atlas.points[a + 1] > q.level + 3,
      `river bridge clearance: ${r.id}`,
    );
    riverDecks++;
  }
assert(riverDecks > 20, "multiple real river crossings");
let flyovers = 0,
  minClearance = Infinity;
for (const p of m.overpasses) {
  // At Pump Street the new staggered junction shifted the lower centreline
  // 6.08 m under the existing flyover. Project the recorded point onto its
  // named street, still inside the original deck, before checking both roads.
  let crossing = p;
  if (m.crosstown && p.under === "mere-city:north:13") {
    const lower = atlas.nearest(p.x, p.z, { ground: true, radius: 8 });
    assert(lower?.road.crosstown && lower.road.parent === p.under);
    assert(lower.distance < 7.7, "lower street still passes under the deck");
    crossing = lower;
  }
  const found = atlas.candidates(crossing.x, crossing.z);
  const decks = found.filter(
      (q) => q.structure === "deck" && q.distance < q.width / 2,
    ),
    ground = found.filter(
      (q) => q.structure === "ground" && q.distance < q.width / 2,
    );
  assert(
    decks.length && ground.length,
    `flyover and lower street must both exist at ${p.x},${p.z}`,
  );
  const clearance =
    Math.min(...decks.map((q) => q.underY)) -
    Math.max(...ground.map((q) => q.surfaceY));
  assert(clearance > 6, `flyover clearance ${clearance}`);
  minClearance = Math.min(minClearance, clearance);
  for (const pier of atlas.supportsNear(crossing.x, crossing.z, 60, (x, z) =>
    world.groundHeightAt(x, z),
  )) {
    const lower = atlas.nearest(pier.x, pier.z, { ground: true, radius: 18 });
    assert(
      !lower || lower.distance >= lower.width / 2 + 4,
      "pier blocks the street below the flyover",
    );
  }
  flyovers++;
}
assert(flyovers >= 20);
console.log(
  JSON.stringify({
    countyKm2: 6144,
    roadKm: m.statistics.roadKilometres,
    riverSamples,
    riverDecks,
    flyovers,
    minClearance,
    minimumCoastSetback: nearSea,
  }),
);
