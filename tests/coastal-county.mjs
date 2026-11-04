import assert from "node:assert/strict";
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { loadCountyAtlas } from "../src/county-atlas.js";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { coastX, coastDistance } from "../src/county-coast.js";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { recoveryReason } from "../src/world-boundary.js";
const atlas = readAtlas(),
  m = atlas.manifest,
  world = Object.assign(Object.create(World.prototype), {
    county: atlas,
    seed: m.seedNumber,
    route: createCountyRoute(atlas),
    size: 64,
  });
assert(
  m.statistics.roadKilometres > 2500,
  "regional network has substantial journeys",
);
assert(
  m.graph.length - m.nodes.length + 1 > 1000,
  "many connected circuits, not one long path",
);
assert.equal(m.settlements.length, 6);
for (const id of ["mere-city", "dunwich", "greyhaven"])
  assert(
    m.roads.filter((r) => r.settlement === id).length > 100,
    `${id} needs real connected streets`,
  );
let coastLength = 0;
for (const r of m.roads.filter((r) => r.parent === "greywater-coast")) {
  coastLength += r.length;
  for (let i = r.start; i < r.start + r.count; i++) {
    const a = i * 8;
    assert(
      coastDistance(atlas.points[a], atlas.points[a + 2]) > 20,
      `coast road reaches sea ${r.id}`,
    );
    assert(atlas.points[a + 1] > 2, "coastal carriageway above water");
  }
}
assert(coastLength > 70000, "long coastal journey");
for (let z = -68000; z < 0; z += 2111) {
  const x = coastX(z) - 100;
  assert.equal(atlas.waterLevelAt(x, z), 0);
  assert(world.heightAt(x, z) < -0.1, "sea terrain stays below the surface");
  assert(
    recoveryReason(world, { x, y: -1, z }),
    "entering sea triggers recovery",
  );
}
assert.equal(m.discoveryReserves.length, 32);
for (const p of m.discoveryReserves) {
  assert.equal(p.status, "unbuilt");
  assert(!m.siteIds.includes(p.id));
  assert(atlas.roads.has(p.access.road));
  assert(coastDistance(p.x, p.z) > p.radius);
  const q = atlas.nearest(p.x, p.z, { radius: p.radius + 40 });
  assert(!q || q.distance > p.radius, "future parcel has room around it");
}
assert(m.pavementFloats > 0);
assert(
  !m.pavement,
  "do not parse every city polygon into JavaScript objects at startup",
);
for (let i = 0; i < 12000; i++) {
  const r = m.roads[i % m.roads.length];
  atlas.cellsNear(atlas.points[r.start * 8], atlas.points[r.start * 8 + 2], 12);
}
assert(atlas.cacheSize <= 4096, "resident polygon decoding remains bounded");
console.log(
  JSON.stringify({
    coastalKm: coastLength / 1000,
    roadKm: m.statistics.roadKilometres,
    settlements: m.settlements.length,
    futureParcels: 32,
  }),
);

// Browser fetch can remove HTTP gzip before the loader sees the asset.
const decoded = await loadCountyAtlas(async (url) => {
  const raw = fs.readFileSync(process.env.COUNTY_ATLAS_ROOT
    ? process.env.COUNTY_ATLAS_ROOT+'/'+url.split('/').at(-1)
    : new URL("../public" + url, import.meta.url));
  return new Response(url.endsWith(".gz") ? gunzipSync(raw) : raw, {
    headers: url.endsWith(".gz") ? { "content-encoding": "gzip" } : {},
  });
});
assert.equal(
  decoded.manifest.sha256,
  m.sha256,
  "HTTP-decoded and ordinary gzip files load the same atlas",
);
