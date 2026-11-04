import fs from "node:fs";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { createCountyDriver } from "../tools/world/drive-vehicle.mjs";
import { connectedDrive, routePoints } from "../tools/world/drive-path.mjs";
const atlas = readAtlas(),
  m = atlas.manifest;
const world = Object.assign(Object.create(World.prototype), {
  county: atlas,
  seed: m.seedNumber,
  route: createCountyRoute(atlas),
  size: 64,
});
const drive = createCountyDriver(world),
  results = [];
for (const id of ["mere-city", "dunwich"]) {
  const roads = m.roads.filter((r) => r.elevatedDistrict === id),
    main = roads.filter((r) => r.parent === `${id}-crosstown-flyover`);
  const route = connectedDrive(
    atlas,
    world,
    main[0].connections[0].node,
    main.at(-1).connections.at(-1).node,
    { allowTrunk: false, allowedRoads: new Set(roads.map((r) => r.id)) },
  );
  results.push(await drive(`${id} flyover: ramp, deck and descent`, route, 10));
  results.push(await drive(`${id} flyover return`, [...route].reverse(), 10));
}
for (const id of ["mere-city", "dunwich"]) {
  const crossing = m.overpasses
    .filter((p) => p.parent === `${id}-crosstown-flyover`)
    .sort(
      (a, b) =>
        Math.abs(a.x - (id === "mere-city" ? -8000 : 8000)) -
        Math.abs(b.x - (id === "mere-city" ? -8000 : 8000)),
    )[0];
  const street = atlas
    .candidates(crossing.x, crossing.z)
    .find((q) => q.structure === "ground" && q.road.parent === crossing.under);
  if (!street) throw Error(`Missing lower street in ${id}`);
  results.push(
    await drive(
      `${id} lower street beneath flyover`,
      routePoints(atlas, world, street.edge),
      8,
    ),
  );
}
const riverRoads = m.roads.filter(
  (r) =>
    r.parent === "greywater-coast" &&
    Array.from({ length: r.count - 1 }, (_, i) => r.start + i).some((i) => {
      const a = i * 8;
      return atlas.riverField.at(atlas.points[a], atlas.points[a + 2]);
    }),
);
const from = riverRoads[0].connections[0].node,
  to = riverRoads.at(-1).connections.at(-1).node;
const route = connectedDrive(atlas, world, from, to, {
  allowTrunk: false,
  allowedRoads: new Set(
    m.roads
      .filter(
        (r) => r.parent === "greywater-coast" || r.id.startsWith("coast:"),
      )
      .map((r) => r.id),
  ),
});
results.push(await drive("Greywater estuary bridge", route, 10));
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/masterplan-driving.json",
  JSON.stringify(results, null, 2),
);
console.log(
  JSON.stringify(
    results.map(({ name, ...r }) => ({
      name,
      maxError: r.maxError,
      resets: r.resets,
    })),
    null,
    2,
  ),
);
