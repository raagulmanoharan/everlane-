import assert from "node:assert/strict";
import fs from "node:fs";
import { connectedDrive, parentDrive } from "../tools/world/drive-path.mjs";
import { COUNTY } from "../src/county-config.js";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { createCountyDriver } from "../tools/world/drive-vehicle.mjs";
import { readAtlas } from "../tools/world/read-atlas.mjs";
const atlas = readAtlas(),
  world = Object.assign(Object.create(World.prototype), {
    county: atlas,
    seed: atlas.manifest.seedNumber,
    route: createCountyRoute(atlas),
    size: 64,
  });
function edge(id, reverse = false) {
  const r = atlas.roads.get(id),
    p = [];
  for (let i = r.start; i < r.start + r.count; i++) {
    const a = i * 8;
    p.push({
      x: atlas.points[a],
      y: atlas.points[a + 1] + 0.055,
      z: atlas.points[a + 2],
      width: r.width,
      id,
    });
  }
  return reverse ? p.reverse() : p;
}
const drive = createCountyDriver(world);
const crossing = atlas.roads.get("cross-1-3"),
  start = atlas.roads.get("ramp-1--1-1").connections[0].node,
  end = atlas.roads.get("ramp-1-1--1").connections[0].node;
const route = [
  ...connectedDrive(atlas, world, start, crossing.connections[0].node, {
    allowTrunk: false,
  }),
  ...edge("cross-1-3"),
  ...connectedDrive(atlas, world, crossing.connections.at(-1).node, end, {
    allowTrunk: false,
  }),
];
const results = [];
results.push(
  await drive(
    "curved interchange: entrance, bridge, exit at 40 km/h",
    route,
    40 / 3.6,
  ),
);
results.push(
  await drive(
    "curved interchange: return journey at 40 km/h",
    [...route].reverse(),
    40 / 3.6,
  ),
);
const remote = parentDrive(atlas, world, "belt--8-3"),
  middle = Math.floor(remote.length / 2);
results.push(
  await drive(
    "regional bends outside the city at 72 km/h",
    remote.filter((p) => p.z < -26000 && p.z > -29000),
    20,
  ),
);
for (const [name, endpoint, direction, row, side] of [
  ["north", COUNTY.trunk.maxZ, 1, 0, -1],
  ["south", COUNTY.trunk.minZ, -1, 5, 1],
]) {
  const trunk = [];
  for (let distance = 200; distance >= 0; distance -= 4) {
    const z = endpoint - direction * distance;
    trunk.push({
      x: world.roadCenter(z),
      y: world.roadHeight(z) + 0.055,
      z,
      width: world.roadHalfWidth(z) * 2,
      id: "trunk",
    });
  }
  const turn = connectedDrive(
    atlas,
    world,
    `terminal-${row}`,
    `j${row}:${side * 8}`,
    { allowTrunk: false },
  );
  results.push(
    await drive(
      `${name} terminal sweeping fork`,
      [...trunk, ...turn.slice(0, 125)],
      9,
    ),
  );
}
for (const [name, parent, x, z] of [
  ["Bracken inlet bridge", "belt--24-2", -22101, -12600],
  ["Black Fell viaduct", "belt-24-3", 25350, -27000],
  ["reservoir shore route", "detour-4-1", 16300, -49968],
]) {
  const all = parentDrive(atlas, world, parent);
  let closest = 0,
    best = Infinity;
  all.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) {
      best = d;
      closest = i;
    }
  });
  results.push(
    await drive(
      name,
      all.slice(
        Math.max(0, closest - 150),
        Math.min(all.length, closest + 150),
      ),
      10,
    ),
  );
}
const countryApproach = parentDrive(atlas, world, "detour-2--1").slice(-80);
const countryTurn = connectedDrive(
  atlas,
  world,
  "bracken-country-fork/arm-2",
  "bracken-country-fork/arm-1",
  { allowTrunk: false },
);
const onward = atlas.manifest.roads.filter(
  (r) =>
    r.parent === "belt--24-2" &&
    r.connections.some((n) => n.node === "bracken-country-fork/arm-1"),
);
const incoming = countryTurn.at(-1),
  previous = countryTurn.at(-2);
const countryExit = onward
  .map((r) =>
    edge(r.id, r.connections[0].node !== "bracken-country-fork/arm-1"),
  )
  .find(
    (p) =>
      (p[1].x - p[0].x) * (incoming.x - previous.x) +
        (p[1].z - p[0].z) * (incoming.z - previous.z) >
      0,
  )
  .slice(0, 80);
results.push(
  await drive(
    "countryside Y fork through the turn",
    [...countryApproach, ...countryTurn, ...countryExit],
    10,
  ),
);
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/driving.json",
  JSON.stringify({ passed: true, results }, null, 2),
);
