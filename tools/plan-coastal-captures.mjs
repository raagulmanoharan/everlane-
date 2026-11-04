import fs from "node:fs";
import { readAtlas } from "./world/read-atlas.mjs";
const a = readAtlas(),
  m = a.manifest,
  nearest = (parent, x, z) =>
    m.roads
      .filter((r) => r.parent === parent)
      .sort((r, s) => {
        const d = (q) => {
          const i = (q.start + Math.floor(q.count / 2)) * 8;
          return Math.hypot(a.points[i] - x, a.points[i + 2] - z);
        };
        return d(r) - d(s);
      })[0];
const shots = [
  {
    id: nearest("greywater-coast", -30000, -6000).id,
    station: 0.5,
    name: "greywater-coast",
    overview: { x: 85, y: 38, z: 40, targetX: -120, targetZ: -90 },
  },
];
for (const [id, name] of [
  ["mere-city", "mere-city-streets"],
  ["greyhaven", "greyhaven-streets"],
]) {
  const lots = m.districtLots.filter((l) => l.countyDistrict === id),
    scored = m.roads
      .filter(
        (r) => r.settlement === id && r.kind === "street" && r.length > 70,
      )
      .map((r) => {
        const i = (r.start + Math.floor(r.count / 2)) * 8,
          x = a.points[i],
          z = a.points[i + 2];
        return {
          r,
          score: lots.filter((l) => Math.hypot(l.x - x, l.z - z) < 130).length,
        };
      })
      .sort((a, b) => b.score - a.score);
  shots.push({
    id: scored[0].r.id,
    station: 0.5,
    name,
    overview: { x: 55, y: 29, z: 70, targetX: 0, targetZ: -40 },
  });
}
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/coastal-captures.json",
  JSON.stringify(shots, null, 2),
);
console.log(shots);
