import fs from "node:fs";
import { createHash } from "node:crypto";
import { COUNTY } from "../../src/county-config.js";
import { createLandscape } from "../../src/landscape.js";
import { createWorldBoundary } from "../../src/world-boundary.js";
import { prepareRoadPaving } from "../../src/road-paving.js";
import { roadCurvature } from "../../src/road-guardrails.js";
import { highwayCrossSection } from "../../src/road-profile.js";
const root = "public/world/mere-v1",
  layout = JSON.parse(fs.readFileSync("tools/world/county-layout.json")),
  plan = JSON.parse(fs.readFileSync("tools/world/plan-view.json"));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
// Buffer.byteOffset is not guaranteed to be zero for small Node buffers.
const readFloats = (path) => {
  const b = fs.readFileSync(path);
  return new Float32Array(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
  );
};
const trunkData = readFloats(`${root}/trunk.bin`);
function trunkAt(z) {
  const u = clamp((z - COUNTY.trunk.minZ) / 4, 0, trunkData.length / 3 - 1),
    i = Math.min(Math.floor(u), trunkData.length / 3 - 2),
    t = u - i;
  return {
    x: mix(trunkData[i * 3], trunkData[(i + 1) * 3], t),
    y: mix(trunkData[i * 3 + 1], trunkData[(i + 1) * 3 + 1], t),
    half: mix(trunkData[i * 3 + 2], trunkData[(i + 1) * 3 + 2], t),
  };
}
const landscape = createLandscape(String(layout.seedNumber)),
  oldBoundary = createWorldBoundary(layout.seedNumber, {
    roadCenter: (z) => trunkAt(z).x,
    baseHeight: landscape.rawHeight,
    uplift: landscape.uplift,
  });
const lakes = [
  {
    id: "mere-eastern-water",
    x: 16300,
    z: -47700,
    rx: 1500,
    rz: 2100,
    level: landscape.uplift(-47700) - 12,
  },
];
function naturalHeight(x, z) {
  const d = Math.abs(x - trunkAt(z).x),
    base = landscape.rawHeight(x, z),
    b = COUNTY.bounds;
  const hill =
    (Math.sin(x / 2100 + Math.sin(z / 6100)) * 0.5 + 0.5) *
    (Math.sin(z / 3300 + x / 5200) * 0.5 + 0.5);
  const ridges =
    Math.pow(1 - Math.abs(Math.sin(x / 3800 + Math.sin(z / 7300) * 0.6)), 2) *
    (0.5 + 0.5 * Math.sin(z / 8900 + 1)) *
    210;
  let h = base + hill * 65 + ridges * smooth(2000, 5000, d);
  // Preserve the approved mountain foreground around the historic spine.
  if (d < 2600) h = mix(oldBoundary.heightAt(x, z), h, smooth(900, 2600, d));
  const border = Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z);
  h +=
    (1 - smooth(800, 4200, border)) *
    (900 + 450 * Math.sin(x / 900 + z / 2100) ** 2);
  // Interchanges occupy broad engineered valley floors, not narrow trenches.
  for (const station of layout.stations.slice(1, -1)) {
    const weight =
      (1 - smooth(450, 1500, Math.abs(x - trunkAt(z).x))) *
      (1 - smooth(900, 1600, Math.abs(z - station)));
    h = mix(h, trunkAt(z).y, weight);
  }
  for (const l of lakes) {
    const r = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz);
    h = mix(h, l.level - 18, 1 - smooth(0.72, 1.12, r));
  }
  return h;
}
const terrain = [];
for (let z = COUNTY.bounds.minZ; z <= COUNTY.bounds.maxZ; z += 128)
  for (let x = COUNTY.bounds.minX; x <= COUNTY.bounds.maxX; x += 128)
    terrain.push(naturalHeight(x, z));
fs.writeFileSync(
  `${root}/terrain.bin`,
  Buffer.from(new Float32Array(terrain).buffer),
);
const nodes = new Map(
  layout.nodes.map((n) => [n.id, { ...n, y: naturalHeight(n.x, n.z) }]),
);
for (const n of nodes.values()) {
  if (n.id.startsWith("slip-") || n.id.endsWith(":0")) n.y = trunkAt(n.z).y;
  if (/:r-?1$/.test(n.id)) n.y = trunkAt(n.z).y + 8.4;
}
const roads = [],
  samples = [],
  cells = [];
let maxGrade = 0,
  minRadius = Infinity,
  totalLength = COUNTY.trunk.maxZ - COUNTY.trunk.minZ;
for (const spec of layout.roads) {
  const list = plan[spec.id].map(([x, z]) => ({
    x,
    z,
    y: naturalHeight(x, z),
  }));
  let s = 0;
  list.forEach((p, i) => {
    if (i) s += Math.hypot(p.x - list[i - 1].x, p.z - list[i - 1].z);
    p.s = s;
  });
  const anchors = spec.points.map((k) => {
    const n = nodes.get(k.node);
    let index = 0,
      best = Infinity;
    list.forEach((p, i) => {
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d < best) {
        index = i;
        best = d;
      }
    });
    if (best > 0.05) throw Error(`OpenDRIVE missed node ${n.id}: ${best}`);
    return { ...n, index, s: list[index].s };
  });
  for (let a = 1; a < anchors.length; a++) {
    const from = anchors[a - 1],
      to = anchors[a],
      length = to.s - from.s;
    for (let i = from.index; i <= to.index; i++) {
      const p = list[i],
        t = (p.s - from.s) / length;
      const baseline = mix(from.y, to.y, smooth(0, 1, t));
      // Gentle vertical design, flat at junction nodes. Terrain retains its relief
      // beside the graded shoulders, instead of jolting the car over every noise hill.
      p.y =
        baseline +
        Math.sin(t * Math.PI) ** 2 *
          clamp(naturalHeight(p.x, p.z) - baseline, -18, 18);
    }
  }
  for (const p of list) {
    if (spec.kind === "ramp")
      p.y = mix(trunkAt(p.z).y, p.y, smooth(100, 320, p.s));
    for (const lake of lakes) {
      const r = Math.hypot((p.x - lake.x) / lake.rx, (p.z - lake.z) / lake.rz);
      p.y += Math.max(0, lake.level + 5 - p.y) * (1 - smooth(1.12, 1.7, r));
    }
  }
  // Smooth the interior grade without moving authored junction elevations.
  const fixed = new Set(anchors.map((n) => n.index));
  for (let pass = 0; pass < 24; pass++) {
    const y = list.map((p) => p.y);
    for (let i = 1; i < list.length - 1; i++)
      if (!fixed.has(i)) list[i].y = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
  }
  for (let pass = 0; pass < 8; pass++)
    for (const direction of [1, -1])
      for (let j = 1; j < list.length; j++) {
        const i = direction === 1 ? j : list.length - 1 - j,
          prev = i - direction;
        if (fixed.has(i)) continue;
        const max = 0.065 * Math.abs(list[i].s - list[prev].s);
        list[i].y = clamp(list[i].y, list[prev].y - max, list[prev].y + max);
      }
  const road = {
    id: spec.id,
    name: spec.name,
    width: spec.width,
    speed: spec.speed,
    kind: spec.kind,
    start: samples.length,
    count: list.length,
    length: s,
    connections: anchors.map((n) => ({ node: n.id, s: n.s })),
  };
  roads.push(road);
  totalLength += s;
  for (let i = 0; i < list.length; i++) {
    const p = list[i],
      a = list[Math.max(0, i - 1)],
      c = list[Math.min(list.length - 1, i + 1)],
      run = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    p.tx = (c.x - a.x) / run;
    p.tz = (c.z - a.z) / run;
    const cross = spec.crossing,
      bridge =
        !!cross &&
        Math.abs(p.x - trunkAt(p.z).x) < 75 &&
        Math.abs(p.z - cross.z) < 45;
    const water = lakes.some(
      (l) => Math.hypot((p.x - l.x) / l.rx, (p.z - l.z) / l.rz) < 1.12,
    );
    p.deck = bridge || water;
    p.flags = 0;
    samples.push(p);
  }
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1],
      b = list[i],
      previous = list[Math.max(0, i - 2)],
      next = list[Math.min(list.length - 1, i + 1)],
      grade = Math.abs(b.y - a.y) / (b.s - a.s),
      curvature = Math.max(
        roadCurvature(previous, a, b),
        roadCurvature(a, b, next),
      );
    maxGrade = Math.max(maxGrade, grade);
    if (curvature > 0) minRadius = Math.min(minRadius, 1 / curvature);
    const point = (p, side) => [
        p.x + ((p.tz * road.width) / 2) * side,
        p.y + 0.055,
        p.z - ((p.tx * road.width) / 2) * side,
      ],
      deck = a.deck || b.deck,
      index = road.start + i - 1;
    cells.push({
      id: `county:${index}`,
      index: i - 1,
      pointIndex: index,
      edge: road.id,
      role: road.kind,
      width: road.width,
      fromS: a.s,
      toS: b.s,
      structure: deck ? "deck" : "ground",
      deckThickness: 1.2,
      points: [point(a, 1), point(a, -1), point(b, 1), point(b, -1)],
      center: {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2 + 0.055,
        z: (a.z + b.z) / 2,
      },
      rail: deck || curvature > 1 / 900 || grade > 0.035,
    });
  }
}
console.log(
  JSON.stringify({
    roads: roads.length,
    km: totalLength / 1000,
    maxGrade,
    minRadius,
    points: samples.length,
  }),
);
if (maxGrade > 0.085) throw Error(`Unsafe county grade ${maxGrade}`);
if (minRadius < 75) throw Error(`Unsafe county turn radius ${minRadius}`);
const buckets = new Map();
for (const c of cells) {
  const k = `${Math.floor(c.center.x / 64)},${Math.floor(c.center.z / 64)}`;
  if (!buckets.has(k)) buckets.set(k, []);
  buckets.get(k).push(c);
}
const access = [];
for (const c of cells) {
  const q = samples[c.pointIndex];
  q.flags = c.structure === "deck" ? 4 : 0;
  for (let side = 0; side < 2; side++)
    if (c.rail) {
      const a = c.points[side],
        d = c.points[side + 2],
        x = (a[0] + d[0]) / 2,
        z = (a[2] + d[2]) / 2,
        y = (a[1] + d[1]) / 2;
      let blocked = false;
      const t = trunkAt(z);
      if (
        z >= COUNTY.trunk.minZ &&
        z <= COUNTY.trunk.maxZ &&
        Math.abs(x - t.x) < t.half + 2.5 &&
        Math.abs(y - t.y) < 0.6
      )
        blocked = true;
      for (
        let ix = Math.floor(x / 64) - 1;
        ix <= Math.floor(x / 64) + 1 && !blocked;
        ix++
      )
        for (
          let iz = Math.floor(z / 64) - 1;
          iz <= Math.floor(z / 64) + 1 && !blocked;
          iz++
        )
          for (const other of buckets.get(`${ix},${iz}`) || []) {
            if (other.edge === c.edge) continue;
            const p = samples[other.pointIndex],
              r = samples[other.pointIndex + 1],
              dx = r.x - p.x,
              dz = r.z - p.z,
              u = clamp(
                ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz),
              );
            if (
              Math.hypot(x - p.x - dx * u, z - p.z - dz * u) <
                other.width / 2 + 2 &&
              Math.abs(y - mix(p.y, r.y, u)) < 0.7
            )
              blocked = true;
          }
      if (!blocked) q.flags |= side ? 2 : 1;
    }
  const t = trunkAt(c.center.z);
  if (
    c.structure === "ground" &&
    Math.abs(c.center.x - t.x) < t.half + c.width / 2 + 3
  )
    access.push({
      side: Math.sign(c.center.x - t.x) || 1,
      minZ: Math.min(...c.points.map((p) => p[2])) - 3,
      maxZ: Math.max(...c.points.map((p) => p[2])) + 3,
    });
}
// Clip only local clusters; distant road segments cannot overlap. This bounds
// the offline polygon operation as well as the runtime tile renderer.
const pavement = {};
const world = {
  seed: layout.seedNumber,
  roadCenter: (z) => trunkAt(z).x,
  roadHeight: (z) => trunkAt(z).y,
  roadHalfWidth: (z) => trunkAt(z).half,
  bridgeAt: (z) => layout.bridges.find((b) => z >= b.start && z <= b.end),
};
for (const [bucket, local] of buckets) {
  const [cx, cz] = bucket.split(",").map(Number),
    near = [];
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++)
      near.push(...(buckets.get(`${cx + dx},${cz + dz}`) || []));
  // Most cells are isolated portions of one edge. Only junctions and main-road
  // merges need polygon ownership; skip the expensive operation elsewhere.
  const main = local.some(
      (c) => Math.abs(c.center.x - trunkAt(c.center.z).x) < 45,
    ),
    multi = new Set(near.map((c) => c.edge)).size > 1;
  if (!main && !multi) continue;
  const copies = near
    .map((c) => ({ ...c }))
    .sort(
      (a, b) => a.edge.localeCompare(b.edge) || a.pointIndex - b.pointIndex,
    );
  prepareRoadPaving(copies, main ? (z) => highwayCrossSection(world, z) : null);
  for (const c of copies)
    if (local.some((v) => v.pointIndex === c.pointIndex) && c.pavement) pv(c);
}
function pv(c) {
  pavement[c.pointIndex] = {
    faces: c.pavement,
    cutters: c.pavementCuts.map((v) => ({ points: v.points })),
  };
}
const flat = [];
for (const p of samples) flat.push(p.x, p.y, p.z, p.s, p.tx, p.tz, p.flags, 0);
const bytes = Buffer.from(new Float32Array(flat).buffer);
fs.writeFileSync(`${root}/roads.bin`, bytes);
const clues = JSON.parse(fs.readFileSync("tools/world/county-clues.json"));
const sites = JSON.parse(fs.readFileSync(`${root}/sites.json`));
// Distant references point back to the one real place; never instantiate a
// second lighthouse/cemetery just because another district needs a surprise.
const referenceRoads = roads.filter(
  (r) => r.kind === "coast" || r.kind === "highway",
);
for (const [index, siteId] of layout.siteIds.entries()) {
  const r = referenceRoads[(index * 3) % referenceRoads.length],
    side = index % 2 ? 1 : -1;
  for (let f = 0.44; f < 0.85; f += 0.025) {
    const q = samples[r.start + Math.floor(r.count * f)],
      x = q.x + q.tz * side * (r.width / 2 + 42),
      z = q.z - q.tx * side * (r.width / 2 + 42),
      y = naturalHeight(x, z),
      angle = Math.atan2(q.tx, q.tz),
      width = sites.find((p) => p.id === siteId).billboard.width,
      feet = [-width * 0.32, width * 0.32].map(
        (dx) =>
          naturalHeight(x + Math.cos(angle) * dx, z - Math.sin(angle) * dx) - y,
      );
    if (Math.max(...feet.map(Math.abs)) > 1.2) continue;
    clues.push({
      id: `county-reference:${siteId}`,
      siteId,
      kind: "billboard",
      x,
      y,
      z,
      side,
      angle,
      footHeights: feet,
      roadEye: { x: q.x, z: q.z },
      roadDirection: { x: q.tx, z: q.tz },
    });
    break;
  }
}
const graphEdges = [];
for (const r of roads)
  for (let i = 1; i < r.connections.length; i++)
    graphEdges.push({
      id: r.id + ":" + i,
      road: r.id,
      from: r.connections[i - 1].node,
      to: r.connections[i].node,
      length: r.connections[i].s - r.connections[i - 1].s,
    });
const trunkNodes = [...nodes.values()]
  .filter((n) => n.id.startsWith("slip-") || n.id.endsWith(":0"))
  .sort((a, b) => a.z - b.z);
for (let i = 1; i < trunkNodes.length; i++)
  graphEdges.push({
    id: "trunk:" + i,
    road: "trunk",
    from: trunkNodes[i - 1].id,
    to: trunkNodes[i].id,
    length: trunkNodes[i].z - trunkNodes[i - 1].z,
  });
// Opposite carriageway slips share their physical trunk node.
const aliases = {};
for (const n of trunkNodes)
  for (const p of trunkNodes)
    if (n.id > p.id && Math.hypot(n.x - p.x, n.z - p.z) < 0.1)
      aliases[n.id] = p.id;
for (const e of graphEdges) {
  e.from = aliases[e.from] || e.from;
  e.to = aliases[e.to] || e.to;
}
for (const r of roads)
  for (const join of r.connections) join.node = aliases[join.node] || join.node;
const manifest = {
  ...COUNTY,
  seedNumber: layout.seedNumber,
  roads,
  interchanges: layout.stations.slice(1, -1),
  nodes: [...nodes.values()].filter((n) => !aliases[n.id]),
  graph: graphEdges.filter((e) => e.from !== e.to),
  access,
  pavement,
  lakes,
  clues,
  liminal: layout.liminal,
  bridges: layout.bridges,
  siteIds: layout.siteIds,
  pointFloats: flat.length,
  trunkFloats: trunkData.length,
  terrainFloats: terrain.length,
  statistics: {
    roadKilometres: totalLength / 1000,
    maxGrade,
    minimumRadius: minRadius,
    countyAreaKm2: 5120,
  },
  sha256: createHash("sha256").update(bytes).digest("hex"),
};
fs.writeFileSync(`${root}/manifest.json`, JSON.stringify(manifest));
console.log(
  JSON.stringify({
    baked: true,
    clippedCells: Object.keys(pavement).length,
    roadBytes: bytes.length,
    terrainBytes: terrain.length * 4,
  }),
);
