import fs from "node:fs";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { createCountyDriver } from "../tools/world/drive-vehicle.mjs";
import { routePoints } from "../tools/world/drive-path.mjs";
const atlas = readAtlas(),
  m = atlas.manifest,
  world = Object.assign(Object.create(World.prototype), {
    county: atlas,
    seed: m.seedNumber,
    route: createCountyRoute(atlas),
    size: 64,
  }),
  drive = createCountyDriver(world),
  results = [];
for (const w of m.roadworks)
  for (const direction of [1, -1]) {
    const r = atlas.roads.get(w.road),
      path = [];
    for (let s = -100; s <= w.length + 100; s += 4) {
      const station = w.start + s;
      let i = r.start;
      while (
        i < r.start + r.count - 2 &&
        atlas.points[(i + 1) * 8 + 3] < station
      )
        i++;
      const a = i * 8,
        b = a + 8,
        t =
          (station - atlas.points[a + 3]) /
          (atlas.points[b + 3] - atlas.points[a + 3]),
        f = Math.max(0, Math.min(1, s / 100, (w.length - s) / 100)),
        shift = 2.6 * f * f * (3 - 2 * f) + direction * 1.5,
        x = atlas.points[a] + (atlas.points[b] - atlas.points[a]) * t,
        z =
          atlas.points[a + 2] + (atlas.points[b + 2] - atlas.points[a + 2]) * t;
      path.push({
        x: x + atlas.points[a + 5] * shift,
        z: z - atlas.points[a + 4] * shift,
        y:
          atlas.points[a + 1] +
          (atlas.points[b + 1] - atlas.points[a + 1]) * t +
          0.055,
        width: 3.2,
      });
    }
    results.push(
      await drive(
        `${w.id} ${direction === 1 ? "outbound" : "return"} lane`,
        direction === 1 ? path : path.reverse(),
        30 / 3.6,
      ),
    );
  }
for (const [name, parent, district] of [
  ["Mere City street", null, "mere-city"],
  ["Bracken village street", null, "bracken-village"],
  ["Blackwater dirt track", "detour-3--1"],
  ["Ash Basin gravel track", "detour-5-1"],
]) {
  let r, center;
  if (district) {
    const l = m.districtLots.filter((l) => l.countyDistrict === district)[20];
    r = atlas.roads.get(l.countyRoad);
    center = l.station / r.length;
  } else {
    r = m.roads
      .filter((r) => r.parent === parent)
      .sort((a, b) => b.length - a.length)[0];
    center = 0.5;
  }
  const all = routePoints(atlas, world, r.id),
    i = Math.round((all.length - 1) * center);
  results.push(
    await drive(
      name,
      all.slice(Math.max(0, i - 50), Math.min(all.length, i + 80)),
      30 / 3.6,
    ),
  );
}
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/district-driving.json",
  JSON.stringify({ passed: true, results }, null, 2),
);
