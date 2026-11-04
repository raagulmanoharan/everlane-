import fs from "node:fs";
import { readAtlas } from "./world/read-atlas.mjs";
const a = readAtlas(),
  m = a.manifest;
const crossing = m.overpasses
  .filter((p) => p.parent === "mere-city-crosstown-flyover")
  .sort((a, b) => Math.abs(a.x + 8000) - Math.abs(b.x + 8000))[0];
let flyover = null;
for (const r of m.roads.filter(
  (r) => r.parent === "mere-city-crosstown-flyover",
))
  for (let i = 0; i < r.count - 1; i++) {
    const p = (r.start + i) * 8,
      distance = Math.hypot(
        a.points[p] - crossing.x,
        a.points[p + 2] - crossing.z,
      );
    if (!flyover || distance < flyover.distance)
      flyover = { id: r.id, station: i / (r.count - 1), distance };
  }
let river = null;
for (const r of m.roads.filter((r) => r.parent === "greywater-coast"))
  for (let i = 0; i < r.count - 1; i++) {
    const p = (r.start + i) * 8,
      q = a.riverField.at(a.points[p], a.points[p + 2]);
    if (q && (!river || q.distance < river.distance))
      river = { id: r.id, station: i / (r.count - 1), distance: q.distance };
  }
const shots = [
  {
    id: flyover.id,
    station: flyover.station,
    name: "mere-flyover",
    overview: { x: 38, y: 16, z: 45, targetX: 0, targetY: -4, targetZ: -20 },
  },
  {
    id: river.id,
    station: river.station,
    name: "estuary-bridge",
    overview: { x: 45, y: 18, z: 35, targetX: 0, targetZ: -55 },
  },
  { id: "belt-8-3", station: 0.5, name: "pine-reach-highway" },
];
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/masterplan-captures.json",
  JSON.stringify(shots, null, 2),
);
console.log(shots);
