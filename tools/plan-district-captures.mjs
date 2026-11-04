import fs from "node:fs";
import { readAtlas } from "./world/read-atlas.mjs";
const atlas = readAtlas(),
  m = atlas.manifest;
const shots = [];
for (const [district, name] of [
  ["mere-city", "mere-city"],
  ["bracken-village", "bracken-village"],
]) {
  const lots = m.districtLots.filter((l) => l.countyDistrict === district);
  const sorted = [...lots].sort((a, b) => {
    const score = (l) =>
      lots.filter((q) => Math.hypot(l.x - q.x, l.z - q.z) < 180).length;
    return score(b) - score(a);
  });
  const lot = sorted[0],
    r = atlas.roads.get(lot.countyRoad);
  shots.push({
    id: r.id,
    station: Math.max(0.01, (lot.station - 40) / r.length),
    name,
  });
}
function near(parent, x, z, name) {
  let best = Infinity,
    result;
  for (const r of m.roads.filter((r) => r.parent === parent))
    for (let i = 0; i < r.count; i++) {
      const a = (r.start + i) * 8,
        d = Math.hypot(atlas.points[a] - x, atlas.points[a + 2] - z);
      if (d < best) {
        best = d;
        result = { id: r.id, station: i / (r.count - 1), name };
      }
    }
  shots.push(result);
}
near("detour-3--1", -17000, -28800, "blackwater-track");
near("detour-5-1", 21500, -62000, "ash-basin-track");
const w = m.roadworks[0],
  r = atlas.roads.get(w.road);
shots.push({
  id: r.id,
  station: (w.start - 30) / r.length,
  name: "tapered-diversion",
});
const last = shots.at(-1),
  station = (w.start + 30) / r.length,
  a = (r.start + Math.round(station * (r.count - 1))) * 8,
  tx = atlas.points[a + 4],
  tz = atlas.points[a + 5];
Object.assign(last, {
  station,
  overview: {
    x: -tx * 42 + tz * 13,
    y: 9,
    z: -tz * 42 - tx * 13,
    targetX: tx * 75,
    targetZ: tz * 75,
  },
});
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/district-capture-plan.json",
  JSON.stringify(shots, null, 2),
);
console.log(JSON.stringify(shots));
