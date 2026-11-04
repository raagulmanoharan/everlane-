import fs from "node:fs";
import { readAtlas } from "./world/read-atlas.mjs";
const atlas = readAtlas(),
  roads = atlas.manifest.roads;
function near(parent, x, z, name, overview = false) {
  let best = Infinity,
    result;
  for (const r of roads.filter((r) => r.parent === parent))
    for (let i = 0; i < r.count; i++) {
      const a = (r.start + i) * 8,
        d = Math.hypot(atlas.points[a] - x, atlas.points[a + 2] - z);
      if (d < best) {
        best = d;
        result = { id: r.id, station: i / (r.count - 1), name, overview };
      }
    }
  return result;
}
const country = roads.filter((r) => r.parent === "detour-2--1").at(-1);
const shots = [
  { id: "terminal-fork-0--1", station: 0.09, name: "sweeping-fork" },
  { id: country.id, station: 1 - 85 / country.length, name: "country-fork" },
  {
    id: "cross-1-3",
    station: 0.5,
    name: "flyover-underpass",
    overview: { x: -4, y: -5.3, z: 55, targetX: -4, targetY: -2 },
  },
  near("belt--24-2", -22101, -12350, "lakeside-bridge"),
  near("belt-24-3", 25350, -27000, "ridge-viaduct", {
    x: 55,
    y: 15,
    z: 95,
    targetY: -12,
  }),
  near("detour-4-1", 16300, -49968, "reservoir-shore"),
];
fs.writeFileSync(
  "artifacts/county/scenic-capture-plan.json",
  JSON.stringify(shots, null, 2),
);
console.log(JSON.stringify(shots));
