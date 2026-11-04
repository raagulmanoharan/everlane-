import assert from "node:assert/strict";
import fs from "node:fs";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { prioritizeJourney } from "../src/world-streaming.js";
import { chunkWindow } from "../src/streaming.js";

const atlas = readAtlas(),
  m = atlas.manifest;
// Keep the former full-graph search as an independent equivalence oracle.
function fullScan(x, z, radius = 180) {
  const result = [];
  for (const n of m.nodes)
    if (Math.hypot(n.x - x, n.z - z) < radius)
      for (const e of m.graph)
        if (e.from === n.id || e.to === n.id) {
          const other = m.nodes.find(
            (v) => v.id === (e.from === n.id ? e.to : e.from),
          );
          if (!other) continue;
          const d = Math.hypot(other.x - n.x, other.z - n.z) || 1;
          result.push({
            x: n.x + ((other.x - n.x) / d) * 130,
            z: n.z + ((other.z - n.z) / d) * 130,
          });
        }
  return result;
}
const samples = m.nodes
  .filter((_, i) => i % 53 === 0)
  .map((n) => ({ x: n.x, z: n.z }));
samples.push(...m.districts.map((d) => ({ x: d.x, z: d.z })), {
  x: -40000,
  z: -20000,
});
const sort = (a) => a.sort((p, q) => p.x - q.x || p.z - q.z);
let oldMs = 0,
  newMs = 0,
  branches = 0;
for (const p of samples) {
  let start = performance.now();
  const expected = fullScan(p.x, p.z);
  oldMs += performance.now() - start;
  start = performance.now();
  const actual = atlas.streaming.targetsNear(p.x, p.z);
  newMs += performance.now() - start;
  assert.deepEqual(
    sort(actual),
    sort(expected),
    "keep every nearby fork and exit",
  );
  branches += actual.length;
  const world = {
    county: atlas,
    size: 64,
    streamHeading: { x: 0.6, z: -0.8 },
    authored: () => ({ near: () => [] }),
  };
  const before = prioritizeJourney(
    { ...world, county: { ...atlas, streaming: { targetsNear: fullScan } } },
    chunkWindow(p).wanted,
    p,
  );
  const after = prioritizeJourney(world, chunkWindow(p).wanted, p);
  assert.deepEqual(
    after,
    before,
    "prefetch order and 81-chunk reserve remain unchanged",
  );
}
let stripLots = 0,
  localLots = 0;
for (const lot of m.districtLots) {
  const x = Math.round(lot.x / 64) * 64,
    z = Math.round(lot.z / 64) * 64,
    radius = 90;
  const strip = atlas.districts.near(z, radius);
  const expected = strip.filter((l) => Math.abs(l.x - x) <= radius + 25);
  const actual = atlas.districts.within(x, z, radius);
  assert.deepEqual(
    actual,
    expected,
    "local search keeps every relevant lot in the original order",
  );
  assert(actual.includes(lot), "chunk owning a building always finds it");
  stripLots += strip.length;
  localLots += actual.length;
}
assert.equal(atlas.districts.within(-40000, -20000, 90).length, 0);
assert(branches > 100);
const report = {
  queries: samples.length,
  branches,
  fullScanMs: oldMs,
  indexedMs: newMs,
  lotQueries: m.districtLots.length,
  stripLots,
  localLots,
  residentChunks: 81,
  retentionCap: 121,
};
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/streaming.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(report);
