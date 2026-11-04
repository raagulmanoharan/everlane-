import fs from "node:fs";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { createCountyDriver } from "../tools/world/drive-vehicle.mjs";
import { routePoints, parentDrive } from "../tools/world/drive-path.mjs";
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
const coast = parentDrive(atlas, world, "greywater-coast");
let start = coast.findIndex((p) => p.z < -6000);
results.push(
  await drive(
    "Greywater cliff road and coastal junctions",
    coast.slice(start, start + 220),
    10,
  ),
);
for (const district of ["mere-city", "dunwich", "greyhaven"]) {
  const turn = m.roads.find(
    (r) =>
      r.kind === "fork" &&
      r.settlement === district &&
      r.length > 45 &&
      r.length < 100 &&
      r.junction?.includes(":block:") === (district !== "greyhaven"),
  );
  if (!turn) throw Error("No urban turn " + district);
  const tp = routePoints(atlas, world, turn.id),
    pick = (node, end) => {
      const tangent = end
        ? { x: tp.at(-1).x - tp.at(-2).x, z: tp.at(-1).z - tp.at(-2).z }
        : { x: tp[1].x - tp[0].x, z: tp[1].z - tp[0].z };
      return m.roads
        .filter(
          (r) =>
            r.id !== turn.id &&
            r.kind !== "fork" &&
            r.connections.some((c) => c.node === node),
        )
        .map((r) => {
          let p = routePoints(atlas, world, r.id),
            starts = r.connections[0].node === node;
          if (end ? !starts : starts) p.reverse();
          const a = end ? p[0] : p.at(-2),
            b = end ? p[1] : p.at(-1),
            dot =
              ((b.x - a.x) * tangent.x + (b.z - a.z) * tangent.z) /
              (Math.hypot(b.x - a.x, b.z - a.z) *
                Math.hypot(tangent.x, tangent.z));
          return { p, dot };
        })
        .sort((a, b) => b.dot - a.dot)[0]?.p;
    };
  const before = pick(turn.connections[0].node, false),
    after = pick(turn.connections.at(-1).node, true);
  if (!before || !after) throw Error("Missing turn approach");
  results.push(
    await drive(
      district + " street junction",
      [...before.slice(-65), ...tp, ...after.slice(0, 65)],
      5,
    ),
  );
}
const forest = m.roads.find(
  (r) =>
    r.parent.startsWith("regional-") &&
    r.scenic === "forest" &&
    r.surface === "dirt" &&
    r.length > 700,
);
if (!forest) throw Error("Missing forest track");
results.push(
  await drive(
    "Remote forest track",
    routePoints(atlas, world, forest.id).slice(0, 130),
    7,
  ),
);
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/coastal-driving.json",
  JSON.stringify(results, null, 2),
);
console.log(JSON.stringify(results.map(({ trace, ...r }) => r)));
