// Offline only: freeze the previously generated corridor and destination plans.
import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { consolidateJunctions } from "./consolidate-junctions.mjs";
import { refineRoads } from "./refine-roads.mjs";
import { expandCounty } from "./expand-county.mjs";
import { World } from "../../src/world.js";
import { COUNTY } from "../../src/county-config.js";
import { createRoute } from "../../src/route.js";
import { MASTERPLAN, plannedCenter } from "./county-masterplan.mjs";
import { planMereRiver } from "./plan-river.mjs";
import { createRiverField } from "../../src/county-rivers.js";
import {candidatePaths} from './candidate-paths.mjs';
const workspace=candidatePaths(),out=workspace.atlas;
fs.mkdirSync(workspace.inputs,{recursive:true});
if(!process.argv.includes('--reuse-sites'))throw Error('Frozen site preservation is required; use --reuse-sites until selective rebuilding is specified');
fs.mkdirSync(out, { recursive: true });
let seed = 2166136261;
for (const c of COUNTY.seed) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
seed |= 0;
const world = Object.assign(Object.create(World.prototype), {
  seed,
  size: 64,
  route: createRoute(seed, { centerline: plannedCenter }),
});
const rivers = planMereRiver(world.landscape().uplift(-47700) - 12),
  riverField = createRiverField(rivers),
  riverBridges = [];
let riverStart = null,
  riverLevel = 0;
for (let z = COUNTY.trunk.minZ; z <= COUNTY.trunk.maxZ; z += 4) {
  const q = riverField.at(world.roadCenter(z), z, 30);
  if (q) {
    riverStart ??= z - 24;
    riverLevel = Math.max(riverLevel, q.level);
  } else if (riverStart !== null) {
    riverBridges.push({
      id: `bridge:mere-river:${riverBridges.length}`,
      lakeId: "mere-river",
      start: riverStart,
      end: z + 24,
      span: z + 24 - riverStart,
      waterLevel: riverLevel,
      kind: "bridge",
    });
    riverStart = null;
  }
}
const baseRoute = world.route;
world.route = {
  ...baseRoute,
  bridgeAt: (z) =>
    riverBridges.find((b) => z >= b.start && z <= b.end) ||
    baseRoute.bridgeAt(z),
};
console.log("Freezing destination addresses…");
const sites = process.argv.includes("--reuse-sites")
  ? JSON.parse(fs.readFileSync(`${out}/sites.json`))
  : world.authored().all();
const siteData = JSON.parse(
  JSON.stringify(sites, (key, value) =>
    key === "world" || key === "grid" ? undefined : value,
  ),
);
const clueFile = `${workspace.inputs}/county-clues.json`;
const clues =
  process.argv.includes("--reuse-sites") && fs.existsSync(clueFile)
    ? JSON.parse(fs.readFileSync(clueFile))
    : world.authored().clues();
fs.writeFileSync(clueFile, JSON.stringify(clues));
const trunk = [];
for (let z = COUNTY.trunk.minZ; z <= COUNTY.trunk.maxZ; z += COUNTY.trunk.step)
  trunk.push(world.roadCenter(z), world.roadHeight(z), world.roadHalfWidth(z));
const bridges = [];
for (let z = COUNTY.trunk.minZ; z <= COUNTY.trunk.maxZ; z += 16) {
  const b = world.bridgeAt(z);
  if (b && !bridges.some((v) => v.id === b.id)) bridges.push(b);
}
const regions = [];
for (let z = COUNTY.bounds.minZ - 2048; z <= COUNTY.bounds.maxZ + 2048; z += 32)
  regions.push(world.regionAt(z));
fs.writeFileSync(
  `${out}/trunk.bin`,
  Buffer.from(new Float32Array(trunk).buffer),
);
fs.writeFileSync(`${out}/sites.json`, JSON.stringify(siteData));
fs.writeFileSync(
  `${out}/regions.json`,
  JSON.stringify({
    minZ: COUNTY.bounds.minZ - 2048,
    step: 32,
    samples: regions,
  }),
);
// Keep crossings out of all destination approach and shore reservations.
const crossing = (request) => {
  let best = null;
  for (let z = request - 4200; z <= request + 4200; z += 32) {
    if (
      sites.some(
        (p) =>
          z > p.journey.worldBounds.minZ - 1000 &&
          z < p.journey.worldBounds.maxZ + 1000,
      ) ||
      bridges.some((b) => z > b.start - 1000 && z < b.end + 1000)
    )
      continue;
    const score = Math.abs(z - request);
    if (!best || score < best.score) best = { z, score };
  }
  if (!best) throw Error(`No clear interchange near ${request}`);
  return best.z;
};
const stations = [
  2000,
  crossing(-3600),
  crossing(-20000),
  crossing(-38000),
  crossing(-54000),
  -70000,
];
const roads = [],
  nodes = {};
const node = (id, x, z, heading) => {
  nodes[id] = { id, x, z, heading };
  return id;
};
// A node's tangent is per road, so a true T junction need not fake a smooth merge.
const edge = (
  id,
  name,
  points,
  { width = 9, speed = 16, kind = "county", ...extra } = {},
) => roads.push({ id, name, width, speed, kind, points, ...extra });
for (let row = 0; row < stations.length; row++) {
  const z = stations[row],
    x = world.roadCenter(z),
    bridge = row > 0 && row < stations.length - 1;
  for (const col of [-24, -8, 0, 8, 24])
    node(
      `j${row}:${col}`,
      col ? MASTERPLAN.regionalColumns[col][row] : x,
      z + (col ? MASTERPLAN.regionalZ[col][row] : 0),
      0,
    );
  if (bridge)
    for (const side of [-1, 1]) node(`j${row}:r${side}`, x + side * 350, z, 0);
  const xs = bridge ? [-24, -8, "r-1", "r1", 8, 24] : [-24, -8, 0, 8, 24];
  for (let i = 1; i < xs.length; i++) {
    const a = nodes[`j${row}:${xs[i - 1]}`],
      b = nodes[`j${row}:${xs[i]}`],
      handle = (b.x - a.x) / 3;
    edge(
      `cross-${row}-${i}`,
      [
        "Northshore Road",
        "Greywater Crossing",
        "Morrow Road",
        "Black Fell Highway",
        "West Reach Road",
        "Southern Shore Road",
      ][row],
      [
        { node: a.id, dx: handle, dz: 0 },
        { node: b.id, dx: handle, dz: 0 },
      ],
      {
        width: row === 3 ? 15.4 : row % 2 ? 12 : 9,
        kind: row === 3 ? "highway" : bridge ? "arterial" : "county",
        crossing: bridge ? { x, z } : null,
      },
    );
  }
  if (bridge) {
    for (const side of [-1, 1])
      for (const direction of [-1, 1]) {
        const rz = z + direction * 760,
          rx = world.roadCenter(rz),
          n = node(`slip-${row}-${side}-${direction}`, rx, rz, 0),
          to = `j${row}:r${side}`;
        const apronZ = rz - direction * 220,
          apron = node(
            `ramp-apron-${row}-${side}-${direction}`,
            world.roadCenter(apronZ) +
              side * (world.roadHalfWidth(apronZ) + 3.2),
            apronZ,
            0,
          );
        nodes[apron].highwayApron = true;
        edge(
          `ramp-${row}-${side}-${direction}`,
          "Greywater slip road",
          [
            {
              node: n,
              dx: world.route.derivative(rz) * -direction * 74,
              dz: -direction * 74,
            },
            {
              node: apron,
              dx: world.route.derivative(apronZ) * -direction * 110,
              dz: -direction * 110,
              inDx: world.route.derivative(apronZ) * -direction * 74,
              inDz: -direction * 74,
            },
            { node: to, dx: 0, dz: -direction * 300 },
          ],
          {
            width: 6,
            speed: 11,
            kind: "ramp",
            crossing: { x, z },
            trunkJoin: rz,
            engineeredProfile: true,
            laneLayout: "slip",
          },
        );
      }
  }
}
// Four regional spines give multiple connected circuits, not parallel dead ends.
for (const col of [-24, -8, 8, 24])
  for (let row = 1; row < stations.length; row++) {
    const a = nodes[`j${row - 1}:${col}`],
      b = nodes[`j${row}:${col}`],
      midZ = (a.z + b.z) / 2,
      offset = col < 0 ? -1 : 1;
    const bend = node(
        `valley-${col}-${row}`,
        (a.x + b.x) / 2 + offset * (row % 2 ? 1500 : -1200),
        midZ,
        0,
      ),
      run = (a.z - b.z) / 6;
    edge(
      `belt-${col}-${row}`,
      col < 0
        ? Math.abs(col) === 24
          ? "West Coast Road"
          : "A2 · Mere Regional Highway"
        : col === 24
          ? "Eastern Ridge Road"
          : "A3 · Pine Reach–Dunwich Highway",
      [
        { node: a.id, dx: 0, dz: -run },
        { node: bend, dx: 0, dz: -run },
        { node: b.id, dx: 0, dz: -run },
      ],
      {
        width: Math.abs(col) === 24 ? 8.6 : 15.4,
        speed: Math.abs(col) === 24 ? 14 : 20,
        kind: Math.abs(col) === 24 ? "coast" : "highway",
      },
    );
  }
// Long quieter diversions join at both ends. The middle is a landscape stop,
// never a repeated copy of an iconic destination.
for (let row = 1; row < stations.length; row++)
  for (const side of [-1, 1]) {
    const a = nodes[`valley-${side * 8}-${row}`],
      b = nodes[`valley-${side * 24}-${row}`],
      id = `detour-${row}-${side}`;
    const middle = node(`${id}:bend`, side * 16300, (a.z + b.z) / 2 - 1800, 0);
    edge(
      id,
      side < 0 ? "Old Quarry Detour" : "High Moor Detour",
      [
        { node: a.id, dx: side * 2200, dz: 0 },
        { node: middle, dx: side * 2600, dz: 0 },
        { node: b.id, dx: side * 2200, dz: 0 },
      ],
      { width: 7.2, speed: 12, kind: "detour" },
    );
  }
const liminal = [];
for (let i = 3; i >= -110; i--) {
  const p = world.placeModules().ruralAt(i);
  if (
    p &&
    [
      "underpass",
      "overpass",
      "fountain_plaza",
      "playground",
      "monumental_billboard",
      "lonely_tower",
    ].includes(p.type) &&
    !liminal.some((q) => q.type === p.type)
  )
    liminal.push({ id: p.id, type: p.type });
}
// Break up the former straight cross-county grid with terrain-following sweeps.
for (const road of roads.filter((r) => r.id.startsWith("cross-"))) {
  const [a, b] = road.points,
    p = nodes[a.node],
    q = nodes[b.node],
    run = q.x - p.x;
  if (run < 2000) continue;
  const row = Number(road.id.split("-")[1]),
    offset = Math.sin(row * 2.7 + p.x * 0.0003) * Math.min(1150, run * 0.14);
  const m = node(`${road.id}:meander`, (p.x + q.x) / 2, p.z + offset, 0);
  road.points = [
    { ...a, dx: run / 6 },
    { node: m, dx: run / 6, dz: 0 },
    { ...b, dx: run / 6 },
  ];
}
// A road hugging the actual shore, with a short bridge across a connected inlet.
const lake = {
  id: "bracken-water",
  name: "Bracken Lake",
  x: -23300,
  z: -12600,
  rx: 1100,
  rz: 2400,
  level: world.landscape().uplift(-12600) - 7,
};
const inlet = {
  id: "bracken-inlet",
  x: -22180,
  z: -12600,
  rx: 420,
  rz: 240,
  level: lake.level,
};
const eastLake = {
  id: "mere-eastern-water",
  name: "Mere Reservoir",
  x: 16300,
  z: -47700,
  rx: 1500,
  rz: 2100,
  level: world.landscape().uplift(-47700) - 12,
};
function shore(roadId, water, angles, radius, name) {
  const r = roads.find((r) => r.id === roadId),
    ends = [r.points[0], r.points.at(-1)],
    step = Math.abs(angles[1] - angles[0]),
    direction = Math.sign(angles[1] - angles[0]),
    handle = (4 / 3) * Math.tan(step / 4);
  r.points = [
    ends[0],
    ...angles.map((angle, i) => ({
      node: node(
        `${roadId}:shore-${i}`,
        water.x + water.rx * radius * Math.cos(angle),
        water.z + water.rz * radius * Math.sin(angle),
        0,
      ),
      dx: -Math.sin(angle) * water.rx * radius * direction * handle,
      dz: Math.cos(angle) * water.rz * radius * direction * handle,
    })),
    ends[1],
  ];
  const first = r.points[1],
    last = r.points.at(-2);
  for (const [point, neighbor, prefix] of [
    [first, ends[0], "in"],
    [last, ends[1], "out"],
  ]) {
    const a = nodes[point.node],
      b = nodes[neighbor.node],
      run = Math.min(2000, Math.hypot(a.x - b.x, a.z - b.z) / 3),
      mag = Math.hypot(point.dx, point.dz);
    point[prefix + "Dx"] = (point.dx / mag) * run;
    point[prefix + "Dz"] = (point.dz / mag) * run;
  }
  r.name = name;
  r.scenic = "lakeside";
  r.shore = water.id;
  r.speed = 13;
}
shore(
  "belt--24-2",
  lake,
  [Math.PI / 2, Math.PI / 4, 0, -Math.PI / 4, -Math.PI / 2],
  1.09,
  "Bracken Lakeside Drive",
);
const lakeApproach = node("bracken-country-fork", -23800, -8000, 0);
roads
  .find((r) => r.id === "belt--24-2")
  .points.splice(1, 0, { node: lakeApproach, dx: 0, dz: -1400 });
roads.find((r) => r.id === "detour-2--1").points.at(-1).node = lakeApproach;

shore(
  "detour-4-1",
  eastLake,
  [Math.PI, Math.PI * 1.25, Math.PI * 1.5, Math.PI * 1.75, Math.PI * 2],
  1.025,
  "Mere Reservoir Shore Road",
);
const viaduct = {
  id: "black-fell-viaduct",
  road: "belt-24-3",
  x: 25350,
  z: -27000,
  rx: 900,
  rz: 570,
};
const ridge = roads.find((r) => r.id === viaduct.road);
// The bridge control is private to the ridge route. The detour junction stays
// beyond the abutment instead of sharing a graph node forty metres below it.
ridge.points.splice(1, 0, {
  node: node("black-fell:bridge-control", viaduct.x, viaduct.z, 0),
  dx: 0,
  dz: -650,
});
ridge.viaduct = viaduct;
ridge.name = "Black Fell Ridge Road";
ridge.scenic = "ridge";
for (const r of roads)
  if (r.id.startsWith("detour") && !r.scenic) r.scenic = "countryside";
// End the trunk at a broad Y neck, before the old perpendicular end node.
for (const [row, end, travel] of [
  [0, COUNTY.trunk.maxZ, 1],
  [5, COUNTY.trunk.minZ, -1],
]) {
  const x = world.roadCenter(end),
    anchor = node(`terminal-${row}`, x, end, 0);
  nodes[anchor].trunkJoin = true;
  for (const side of [-1, 1]) {
    const crossRoad = roads.find(
        (r) => r.id === `cross-${row}-${side < 0 ? 2 : 3}`,
      ),
      old = `j${row}:0`,
      outer = crossRoad.points.find((p) => p.node !== old),
      target = node(
        `terminal-${row}-${side}`,
        world.roadCenter(stations[row]) + side * 340,
        stations[row],
        0,
      );
    // Insert a through-road merge station; retain the main cross-county route.
    const idx = crossRoad.points.findIndex((p) => p.node === old),
      join = {
        node: target,
        dx: 113,
        dz: 0,
        inDx: side < 0 ? 900 : 113,
        outDx: side < 0 ? 113 : 900,
      };
    crossRoad.points.splice(side < 0 ? idx : idx + 1, 0, join);
    crossRoad.points[crossRoad.points.findIndex((p) => p.node === old)].dx =
      113;
    edge(
      `terminal-fork-${row}-${side}`,
      row === 0 ? "Northshore Road" : "Southern Shore Road",
      [
        {
          node: anchor,
          dx: world.route.derivative(end) * travel * 155,
          dz: travel * 155,
        },
        { node: target, dx: side * 190, dz: 0 },
      ],
      { width: 9, speed: 13, kind: "fork", trunkJoin: end },
    );
  }
}
const unrefined = {
  ...COUNTY,
  seedNumber: seed,
  bridges,
  stations,
  nodes: Object.values(nodes),
  roads,
  siteIds: sites.map((p) => p.id),
  liminal,
  masterplan: MASTERPLAN,
  rivers,
  lakes: [lake, inlet, eastLake],
  viaducts: [viaduct],
};
for (const r of roads) {
  if (r.id === "detour-3--1") {
    r.surface = "dirt";
    r.name = "Blackwater Forest Track";
    r.width = 6.4;
    r.speed = 9;
    r.scenic = "forest";
  }
  if (r.id === "detour-5-1") {
    r.surface = "gravel";
    r.name = "Ash Basin Scrub Track";
    r.width = 6.4;
    r.speed = 10;
    r.scenic = "desert";
  }
}
const expanded = expandCounty(unrefined);
const manifest = refineRoads(consolidateJunctions(expanded));
fs.writeFileSync(
  `${workspace.inputs}/county-layout.json.gz`,
  gzipSync(Buffer.from(JSON.stringify(manifest)), { level: 9 }),
);
console.log(
  JSON.stringify({
    sites: sites.length,
    roads: manifest.roads.length,
    nodes: manifest.nodes.length,
    stations,
  }),
);
