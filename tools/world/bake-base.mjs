// Offline only: freeze the previously generated corridor and destination plans.
import fs from "node:fs";
import { World } from "../../src/world.js";
import { COUNTY } from "../../src/county-config.js";
const out = "public/world/mere-v1";
fs.mkdirSync(out, { recursive: true });
let seed = 2166136261;
for (const c of COUNTY.seed) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
seed |= 0;
const world = Object.assign(Object.create(World.prototype), { seed, size: 64 });
console.log("Freezing destination addresses…");
const sites = process.argv.includes("--reuse-sites")
  ? JSON.parse(fs.readFileSync(`${out}/sites.json`))
  : world.authored().all();
const siteData = JSON.parse(
  JSON.stringify(sites, (key, value) =>
    key === "world" || key === "grid" ? undefined : value,
  ),
);
const clueFile = "tools/world/county-clues.json";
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
    node(`j${row}:${col}`, col ? col * 1000 : x, z, 0);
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
        width: row % 2 ? 12 : 9,
        kind: bridge ? "arterial" : "county",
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
        edge(
          `ramp-${row}-${side}-${direction}`,
          "Greywater slip road",
          [
            { node: n, dx: 0, dz: -direction * 300 },
            { node: to, dx: 0, dz: -direction * 300 },
          ],
          {
            width: 7.8,
            speed: 11,
            kind: "ramp",
            crossing: { x, z },
            trunkJoin: rz,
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
        col * 1000 + offset * (row % 2 ? 1500 : -1200),
        midZ,
        0,
      ),
      run = (a.z - b.z) / 6;
    edge(
      `belt-${col}-${row}`,
      col < 0
        ? Math.abs(col) === 24
          ? "West Coast Road"
          : "Bracken Valley Road"
        : col === 24
          ? "Eastern Ridge Road"
          : "Mere Forest Road",
      [
        { node: a.id, dx: 0, dz: -run },
        { node: bend, dx: 0, dz: -run },
        { node: b.id, dx: 0, dz: -run },
      ],
      {
        width: Math.abs(col) === 24 ? 8.6 : 12,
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
const manifest = {
  ...COUNTY,
  seedNumber: seed,
  bridges,
  stations,
  nodes: Object.values(nodes),
  roads,
  siteIds: sites.map((p) => p.id),
  liminal,
};
fs.writeFileSync(
  "tools/world/county-layout.json",
  JSON.stringify(manifest, null, 2),
);
console.log(
  JSON.stringify({
    sites: sites.length,
    roads: roads.length,
    nodes: Object.keys(nodes).length,
    stations,
  }),
);
