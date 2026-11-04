import fs from "node:fs";
import assert from "node:assert/strict";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { createCountyDriver } from "../tools/world/drive-vehicle.mjs";
import { routePoints, connectedDrive } from "../tools/world/drive-path.mjs";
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
const at = (r, end = false) => {
  const i = (end ? r.start + r.count - 1 : r.start) * 8;
  return { x: atlas.points[i], z: atlas.points[i + 2] };
};
// Start on the receiving avenue, not already on the ramp. A deck-only drive
// misses a discontinuity at the place where the player actually turns off.
for (const district of ["mere-city", "dunwich"]) {
  const roads = m.roads.filter(
    (r) => r.parent === `${district}-crosstown-flyover`,
  );
  for (const reverse of [false, true]) {
    const r = reverse ? roads.at(-1) : roads[0],
      p = at(r, reverse),
      idx = (reverse ? r.start + r.count - 1 : r.start) * 8,
      dir = reverse ? -1 : 1,
      tx = atlas.points[idx + 4] * dir,
      tz = atlas.points[idx + 5] * dir,
      q = atlas.nearest(p.x - tx * 140, p.z - tz * 140, {
        ground: true,
        radius: 75,
      });
    assert(q, `${district} ground avenue`);
    const entry = q.road,
      from =
        entry.connections[
          tx * atlas.points[entry.start * 8 + 4] +
            tz * atlas.points[entry.start * 8 + 5] >
          0
            ? 0
            : entry.connections.length - 1
        ].node,
      to = r.connections[reverse ? 0 : r.connections.length - 1].node,
      allowedRoads = new Set(
        m.roads
          .filter((v) =>
            [at(v), at(v, true)].some(
              (n) => Math.hypot(n.x - p.x, n.z - p.z) < 650,
            ),
          )
          .map((v) => v.id),
      );
    const route = connectedDrive(atlas, world, from, to, {
      allowTrunk: false,
      allowedRoads,
    });
    assert(
      route.some((v) => v.id === r.id),
      `${district} must actually take the ramp`,
    );
    results.push(
      await drive(
        `${district} avenue into ${reverse ? "west" : "east"} flyover ramp`,
        route,
        11,
      ),
    );
  }
}
const selected = [];
for (const surface of ["dirt", "gravel"]) {
  const turns = m.roads.filter(
    (r) =>
      r.accessTransition &&
      [r.accessTransition.from, r.accessTransition.to].includes(surface) &&
      r.length > 100 &&
      !r.urban,
  );
  // Test different geometries instead of several short pieces of one turn.
  const origins = new Set();
  for (const r of turns) {
    if (origins.has(r.junction)) continue;
    origins.add(r.junction);
    selected.push(r);
    if (origins.size === 2) break;
  }
}
assert.equal(selected.length, 4, "drive two distinct dirt and two gravel entrances");
function continuation(turn, start) {
  const node = turn.connections[start ? 0 : turn.connections.length - 1].node,
    p = routePoints(atlas, world, turn.id),
    a = start ? p[0] : p.at(-1),
    b = start ? p[1] : p.at(-2),
    dx = b.x - a.x,
    dz = b.z - a.z,
    len = Math.hypot(dx, dz);
  const options = m.roads.filter(
    (r) => r.id !== turn.id && r.connections.some((c) => c.node === node),
  );
  for (const r of options.sort(
    (a, b) => (a.kind === "fork") - (b.kind === "fork"),
  )) {
    let path = routePoints(atlas, world, r.id),
      reverse = r.connections[0].node !== node;
    if (reverse) path.reverse();
    const d = path[1],
      dot =
        ((d.x - a.x) * dx + (d.z - a.z) * dz) /
        (Math.hypot(d.x - a.x, d.z - a.z) * len);
    if (dot > -0.99) continue;
    path = path.filter((v) => Math.hypot(v.x - a.x, v.z - a.z) < 130);
    return start ? path.reverse() : path;
  }
  throw Error("No smooth approach for " + turn.id);
}
for (const r of selected) {
  const route = [
    ...continuation(r, true),
    ...routePoints(atlas, world, r.id),
    ...continuation(r, false),
  ];
  for (const reverse of [false, true])
    results.push(
      await drive(
        `${r.name}: ${r.junction} ${reverse ? "return" : "entry"}`,
        reverse ? [...route].reverse() : route,
        9,
      ),
    );
}
fs.writeFileSync(
  "artifacts/county/road-engineering-driving.json",
  JSON.stringify(results, null, 2),
);
console.log(
  JSON.stringify({
    passed: true,
    drives: results.length,
    km: results.reduce((n, r) => n + r.length, 0) / 1000,
    maxError: Math.max(...results.map((r) => r.maxError)),
    recoveries: results.reduce((n, r) => n + r.recoveries, 0),
  }),
);
