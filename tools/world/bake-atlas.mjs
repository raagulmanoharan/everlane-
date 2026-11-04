import fs from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { reserveDiscoveries } from "./reserve-discoveries.mjs";
import { packPavement } from "../../src/county-pavement.js";
import { createHash } from "node:crypto";
import { COUNTY } from "../../src/county-config.js";
import { createRiverField } from "../../src/county-rivers.js";
import {
  badlandRelief,
  COUNTY_DISTRICTS,
  districtWeight,
} from "../../src/county-districts.js";
import { coastDistance, coastHeight } from "../../src/county-coast.js";
import { bakeDistricts } from "./bake-districts.mjs";
import {
  createMountainField,
  mountainNoise,
} from "../../src/mountain-field.js";
import { createLandscape } from "../../src/landscape.js";
import { createWorldBoundary } from "../../src/world-boundary.js";
import { prepareRoadPaving, pavementTriangles } from "../../src/road-paving.js";
import { junctionApron } from "../../src/junction-apron.js";
import { roadCurvature } from "../../src/road-guardrails.js";
import { highwayCrossSection } from "../../src/road-profile.js";
const root = `public${COUNTY.assetRoot}`,
  layout = JSON.parse(
    gunzipSync(fs.readFileSync("tools/world/county-layout.json.gz")),
  ),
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
const lakes = layout.lakes;
const borderMountains = createMountainField(layout.seedNumber + 97),
  reliefNoise = new Float64Array(3);
const riverField = createRiverField(layout.rivers);
const cityDatums = new Map(
  COUNTY_DISTRICTS.filter((d) => ["city", "village"].includes(d.kind)).map(
    (d) => [d.id, coastHeight(d.x, d.z, landscape.rawHeight(d.x, d.z))],
  ),
);
function cityGround(x, z, h) {
  for (const d of COUNTY_DISTRICTS)
    if (cityDatums.has(d.id))
      h = mix(
        h,
        cityDatums.get(d.id),
        districtWeight(d, x, z) * smooth(120, 650, coastDistance(x, z)),
      );
  return h;
}
const junctions = (layout.junctions || []).map((n) => ({
  ...n,
  y:
    (n.raised || Math.abs(n.x - trunkAt(n.z).x) < 700
      ? trunkAt(n.z).y
      : cityGround(
          n.x,
          n.z,
          coastHeight(n.x, n.z, landscape.rawHeight(n.x, n.z)),
        )) + n.raised,
}));
for (const [z, travel] of [
  [COUNTY.trunk.maxZ, 1],
  [COUNTY.trunk.minZ, -1],
])
  junctions.push({
    id: "terminal-pad:" + travel,
    x: trunkAt(z).x,
    z: z + travel * 120,
    radius: 1200,
    y: trunkAt(z).y,
    raised: 0,
  });
const junctionGrid = new Map();
for (const j of junctions)
  for (
    let x = Math.floor((j.x - j.radius) / 1024);
    x <= Math.floor((j.x + j.radius) / 1024);
    x++
  )
    for (
      let z = Math.floor((j.z - j.radius) / 1024);
      z <= Math.floor((j.z + j.radius) / 1024);
      z++
    ) {
      const key = `${x},${z}`;
      if (!junctionGrid.has(key)) junctionGrid.set(key, []);
      junctionGrid.get(key).push(j);
    }
function naturalHeight(x, z) {
  const d = Math.abs(x - trunkAt(z).x),
    base = landscape.rawHeight(x, z),
    b = COUNTY.bounds;
  mountainNoise(
    x / 6800 + 13.2,
    z / 7100 - 7.1,
    layout.seedNumber + 113,
    reliefNoise,
  );
  const broad = reliefNoise[0];
  mountainNoise(
    x / 2400 + broad * 0.7,
    z / 3100 + 19.4,
    layout.seedNumber + 127,
    reliefNoise,
  );
  const ridges = (1 - Math.abs(reliefNoise[0])) ** 3 * 180;
  let h =
    base +
    (broad + 0.7) * 45 +
    ridges * smooth(2000, 5000, d) +
    badlandRelief(x, z);
  // Preserve the approved mountain foreground around the historic spine.
  if (d < 2600) h = mix(oldBoundary.heightAt(x, z), h, smooth(900, 2600, d));
  const border = Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z);
  h +=
    (1 - smooth(800, 4200, border)) *
    (750 + borderMountains.height(x, z, 5500) * 0.7);
  h = coastHeight(x, z, h);
  h = cityGround(x, z, h);
  // Interchanges occupy broad engineered valley floors, not narrow trenches.
  for (const station of layout.stations.slice(1, -1)) {
    const weight =
      (1 - smooth(450, 1500, Math.abs(x - trunkAt(z).x))) *
      (1 - smooth(900, 1600, Math.abs(z - station)));
    h = mix(h, trunkAt(z).y, weight);
  }
  for (const j of junctionGrid.get(
    `${Math.floor(x / 1024)},${Math.floor(z / 1024)}`,
  ) || []) {
    const w =
      1 - smooth(j.radius * 0.5, j.radius, Math.hypot(x - j.x, z - j.z));
    h = mix(h, j.y, w);
  }
  for (const v of layout.viaducts || []) {
    const w =
      (1 - smooth(v.rx * 0.35, v.rx, Math.abs(x - v.x))) *
      (1 - smooth(v.rz * 0.45, v.rz * 1.4, Math.abs(z - v.z)));
    h -= 48 * w;
  }
  for (const l of lakes) {
    const r = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz);
    h = mix(
      h,
      l.level + Math.max(-18, (r - 1) * 35),
      1 - smooth(1.25, 1.85, r),
    );
  }
  return coastDistance(x, z) < 0
    ? coastHeight(x, z, h)
    : riverField.height(x, z, h);
}
const nodes = new Map(
  layout.nodes.map((n) => [n.id, { ...n, y: naturalHeight(n.x, n.z) }]),
);
for (const n of nodes.values()) {
  if (n.urbanDeck) n.y = cityDatums.get(n.urbanDeck) + 9.6;
  const river = riverField.at(n.x, n.z, 80);
  if (river) n.y = Math.max(n.y, river.level + 9);
  if (n.id.startsWith("slip-") || n.trunkJoin || n.highwayApron)
    n.y = trunkAt(n.z).y;
  if (n.id.startsWith("terminal-") || n.id === "j0:0" || n.id === "j5:0")
    n.y = trunkAt(
      n.id.startsWith("terminal-0") || n.id === "j0:0"
        ? COUNTY.trunk.maxZ
        : COUNTY.trunk.minZ,
    ).y;
  for (const l of lakes)
    if (Math.hypot((n.x - l.x) / l.rx, (n.z - l.z) / l.rz) < 1.12)
      n.y = Math.max(n.y, l.level + 6);
  if (/:r-?1$/.test(n.id) || /:r-?1$/.test(n.junctionOrigin || ""))
    n.y = trunkAt(n.z).y + 8.4;
}
// Relax the shared node elevations as a graph, before designing each vertical
// curve. Clamping isolated pieces cannot fix incompatible fixed endpoints.
const groups = new Map(),
  groupOf = (n) => n.junctionOrigin || n.id;
for (const n of nodes.values()) {
  const id = groupOf(n),
    j = junctions.find((j) => j.id === id);
  if (!groups.has(id)) groups.set(id, { id, y: j?.y ?? n.y, fixed: false });
  if (
    n.urbanDeck ||
    n.highwayApron ||
    n.trunkJoin ||
    n.id.startsWith("terminal-") ||
    n.id === "j0:0" ||
    n.id === "j5:0" ||
    n.id.startsWith("slip-") ||
    /:r-?1$/.test(n.id) ||
    /:r-?1$/.test(n.junctionOrigin || "")
  )
    groups.get(id).fixed = true;
}
const gradeEdges = layout.roads.map((r) => {
  const p = plan[r.id];
  let length = 0;
  for (let i = 1; i < p.length; i++)
    length += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return {
    a: groups.get(groupOf(nodes.get(r.points[0].node))),
    b: groups.get(groupOf(nodes.get(r.points.at(-1).node))),
    limit: length * 0.043,
  };
});
for (let pass = 0; pass < 180; pass++)
  for (const e of gradeEdges) {
    const delta = e.b.y - e.a.y,
      excess = Math.abs(delta) - e.limit;
    if (excess <= 0) continue;
    const direction = Math.sign(delta);
    if (e.a.fixed && e.b.fixed)
      throw Error("Incompatible fixed elevations " + e.a.id + " " + e.b.id);
    if (e.a.fixed) e.b.y = e.a.y + direction * e.limit;
    else if (e.b.fixed) e.a.y = e.b.y - direction * e.limit;
    else {
      e.a.y += direction * excess * 0.5;
      e.b.y -= direction * excess * 0.5;
    }
  }
for (const n of nodes.values()) n.y = groups.get(groupOf(n)).y;
for (const j of junctions) if (groups.has(j.id)) j.y = groups.get(j.id).y;
const terrain = [];
for (let z = COUNTY.bounds.minZ; z <= COUNTY.bounds.maxZ; z += 128)
  for (let x = COUNTY.bounds.minX; x <= COUNTY.bounds.maxX; x += 128)
    terrain.push(naturalHeight(x, z));
fs.writeFileSync(
  `${root}/terrain.bin`,
  Buffer.from(new Float32Array(terrain).buffer),
);
const roads = [],
  samples = [],
  cells = [];
const junctionById = new Map(junctions.map((j) => [j.id, j]));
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
        (spec.engineeredProfile || groupOf(from) === groupOf(to)
          ? 0
          : Math.sin(t * Math.PI) ** 2 *
            clamp(naturalHeight(p.x, p.z) - baseline, -18, 18));
    }
  }
  for (const p of list) {
    if (spec.overpass && spec.flyoverProfile) {
      const f = spec.flyoverProfile,
        d = Math.min(
          Math.hypot(p.x - f.start.x, p.z - f.start.z),
          Math.hypot(p.x - f.end.x, p.z - f.end.z),
        ),
        run = f.rampLength - f.flat,
        u = clamp(d - f.flat, 0, run),
        e = f.ease,
        integral =
          u < e
            ? (u * u) / (2 * e)
            : u > run - e
              ? run - e - (run - u) ** 2 / (2 * e)
              : u - e / 2;
      // Stay exactly coplanar until the two pavement envelopes have separated.
      // A rounded grade change follows; a rising overlapping ribbon is never
      // patched by hiding the lower road or increasing clipping tolerances.
      p.y =
        cityDatums.get(spec.elevatedDistrict) + (9.6 * integral) / (run - e);
    }
    // Carry the road over the gully instead of laying a concrete slab on it.
    if (spec.viaduct) {
      const v = spec.viaduct;
      p.y += 40 * (1 - smooth(0.25, 1.6, Math.abs(p.z - v.z) / v.rz));
    }
    if (
      spec.crossing &&
      Math.abs(p.z - spec.crossing.z) < 200 &&
      Math.abs(p.x - trunkAt(p.z).x) < 650
    ) {
      const offset = Math.abs(p.x - trunkAt(p.z).x),
        lift = 8.4 * (1 - smooth(350, 650, offset));
      p.y = Math.max(p.y, trunkAt(spec.crossing.z).y + lift);
    }
    if (
      spec.kind === "ramp" &&
      spec.trunkJoin !== undefined &&
      spec.trunkJoin !== null
    )
      p.y = mix(
        trunkAt(p.z).y,
        p.y,
        smooth(100, 320, Math.abs(p.z - spec.trunkJoin)),
      );
    for (const lake of lakes) {
      const r = Math.hypot((p.x - lake.x) / lake.rx, (p.z - lake.z) / lake.rz);
      p.y += Math.max(0, lake.level + 6 - p.y) * (1 - smooth(1.12, 1.7, r));
    }
    const river = riverField.at(p.x, p.z, 350);
    if (river)
      p.y +=
        Math.max(0, river.level + 9 - p.y) *
        (1 - smooth(60, 350, river.distance - river.halfWidth));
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
    urban: !!spec.urban,
    settlement: spec.settlement || null,
    expanded: !!spec.expanded,
    surface: spec.surface || "asphalt",
    parent: spec.parent || spec.id,
    scenic: spec.scenic || null,
    junction: spec.junction || null,
    shore: spec.shore || null,
    elevatedDistrict: spec.elevatedDistrict || null,
    laneLayout: spec.laneLayout || null,
    accessTransition: spec.accessTransition || null,
    accessKind: spec.accessKind || null,
    start: samples.length,
    count: list.length,
    length: s,
    connections: anchors.map((n) => ({ node: n.id, s: n.s })),
  };
  roads.push(road);
  totalLength += s;
  const design = list.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  let roadRadius = Infinity;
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
      (l) => Math.hypot((p.x - l.x) / l.rx, (p.z - l.z) / l.rz) < 1.015,
    );
    const v = spec.viaduct,
      viaduct = v && Math.abs(p.x - v.x) < v.rx && Math.abs(p.z - v.z) < v.rz;
    p.deck =
      bridge ||
      water ||
      viaduct ||
      !!riverField.at(p.x, p.z, 55) ||
      !!(spec.overpass && p.y > cityDatums.get(spec.elevatedDistrict) + 1.5);
    p.flags = 0;
    for (const k of ["x", "y", "z", "tx", "tz"]) p[k] = Math.fround(p[k]);
    samples.push(p);
  }
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1],
      b = list[i],
      previous = list[Math.max(0, i - 2)],
      next = list[Math.min(list.length - 1, i + 1)],
      grade = Math.abs(b.y - a.y) / (b.s - a.s),
      curvature = Math.max(
        roadCurvature(design[Math.max(0, i - 2)], design[i - 1], design[i]),
        roadCurvature(
          design[i - 1],
          design[i],
          design[Math.min(list.length - 1, i + 1)],
        ),
      );
    if (curvature > 0) roadRadius = Math.min(roadRadius, 1 / curvature);
    if (grade > maxGrade) {
      maxGrade = grade;
      if (grade > 0.085)
        console.log(
          JSON.stringify({
            unsafe: spec.id,
            grade,
            from: [a.x, a.y, a.z],
            to: [b.x, b.y, b.z],
          }),
        );
    }
    if (curvature > 0 && 1 / curvature < minRadius) {
      minRadius = 1 / curvature;
      if (minRadius < 12)
        console.log(
          JSON.stringify({ tight: spec.id, radius: minRadius, at: [a.x, a.z] }),
        );
    }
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
      rail: deck || (!spec.urban && (curvature > 1 / 900 || grade > 0.035)),
    });
    const cell = cells.at(-1),
      j = junctionById.get(spec.junction);
    if (
      !deck &&
      spec.kind === "fork" &&
      j &&
      (road.surface === "asphalt" || road.accessTransition) &&
      Math.abs(cell.center.y - j.y - 0.055) < 0.1
    ) {
      cell.points = junctionApron(cell.points, j);
      cell.apron = true;
      cell.pavement = pavementTriangles(cell);
    }
  }
  road.speed = Math.min(road.speed, Math.sqrt(roadRadius * 3));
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
if (minRadius < 12) throw Error(`Unsafe county turn radius ${minRadius}`);
const buckets = new Map();
for (const c of cells) {
  const k = `${Math.floor(c.center.x / 64)},${Math.floor(c.center.z / 64)}`;
  if (!buckets.has(k)) buckets.set(k, []);
  buckets.get(k).push(c);
}
const access = [];
for (const c of cells) {
  const q = samples[c.pointIndex];
  q.flags = (c.structure === "deck" ? 4 : 0) | (c.apron ? 32 : 0);
  for (let side = 0; side < 2; side++) {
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
            u = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz));
          if (
            Math.hypot(x - p.x - dx * u, z - p.z - dz * u) <
              other.width / 2 + 2 &&
            Math.abs(y - mix(p.y, r.y, u)) < 0.7
          )
            blocked = true;
        }
    // The same open mouth removes both the barrier and the painted edge.
    // Leaving a stripe across the turnoff makes connected pavement read closed.
    if (blocked) q.flags |= side ? 16 : 8;
    else if (c.rail) q.flags |= side ? 2 : 1;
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
const overlapGrid = new Map();
for (const c of cells) {
  const xs = c.points.map((p) => p[0]),
    zs = c.points.map((p) => p[2]);
  for (
    let x = Math.floor(Math.min(...xs) / 64);
    x <= Math.floor(Math.max(...xs) / 64);
    x++
  )
    for (
      let z = Math.floor(Math.min(...zs) / 64);
      z <= Math.floor(Math.max(...zs) / 64);
      z++
    ) {
      const key = `${x},${z}`;
      if (!overlapGrid.has(key)) overlapGrid.set(key, []);
      overlapGrid.get(key).push(c);
    }
}
const world = {
  seed: layout.seedNumber,
  roadCenter: (z) => trunkAt(z).x,
  roadHeight: (z) => trunkAt(z).y,
  roadHalfWidth: (z) => trunkAt(z).half,
  bridgeAt: (z) => layout.bridges.find((b) => z >= b.start && z <= b.end),
};
for (const [bucket, local] of buckets) {
  const nearSet = new Set();
  for (const c of local) {
    const xs = c.points.map((p) => p[0]),
      zs = c.points.map((p) => p[2]);
    for (
      let x = Math.floor(Math.min(...xs) / 64);
      x <= Math.floor(Math.max(...xs) / 64);
      x++
    )
      for (
        let z = Math.floor(Math.min(...zs) / 64);
        z <= Math.floor(Math.max(...zs) / 64);
        z++
      )
        for (const other of overlapGrid.get(`${x},${z}`) || [])
          nearSet.add(other);
  }
  const near = [...nearSet];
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
  prepareRoadPaving(
    copies,
    main
      ? (z) =>
          z >= COUNTY.trunk.minZ && z <= COUNTY.trunk.maxZ
            ? highwayCrossSection(world, z)
            : null
      : null,
  );
  for (const c of copies)
    if (local.some((v) => v.pointIndex === c.pointIndex) && c.pavement) pv(c);
}
function pv(c) {
  pavement[c.pointIndex] = {
    faces: c.pavement,
    cutters: (c.pavementCuts || []).map((v) => ({ points: v.points })),
  };
}
const flat = [];
for (const p of samples) flat.push(p.x, p.y, p.z, p.s, p.tx, p.tz, p.flags, 0);
const bytes = Buffer.from(new Float32Array(flat).buffer);
function writeParts(name, bytes) {
  const names = [],
    size = 8 * 1024 * 1024;
  for (let i = 0; i < bytes.length; i += size) {
    const file = `${name}-${names.length}.bin.gz`;
    names.push(file);
    fs.writeFileSync(
      `${root}/${file}`,
      gzipSync(bytes.subarray(i, Math.min(i + size, bytes.length)), {
        level: 9,
      }),
    );
  }
  return names;
}
const roadFiles = writeParts("roads", bytes);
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
  .filter((n) => n.id.startsWith("slip-") || n.trunkJoin)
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
const packedPavement = packPavement(pavement);
const pavementFiles = writeParts(
  "pavement",
  Buffer.from(packedPavement.data.buffer),
);
const manifest = {
  ...COUNTY,
  seedNumber: layout.seedNumber,
  buffers: { roads: roadFiles, pavement: pavementFiles },
  roads,
  interchanges: layout.stations.slice(1, -1),
  nodes: [...nodes.values()].filter((n) => !aliases[n.id]),
  graph: graphEdges.filter((e) => e.from !== e.to),
  access,
  pavementOffsets: packedPavement.offsets,
  pavementFloats: packedPavement.data.length,
  lakes,
  rivers: layout.rivers,
  junctions,
  viaducts: layout.viaducts,
  coast: layout.coast,
  settlements: layout.settlements,
  overpasses: layout.overpasses,
  masterplan: layout.masterplan,
  movements: layout.movements,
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
    countyAreaKm2:
      ((COUNTY.bounds.maxX - COUNTY.bounds.minX) *
        (COUNTY.bounds.maxZ - COUNTY.bounds.minZ)) /
      1e6,
  },
  sha256: createHash("sha256").update(bytes).digest("hex"),
};
Object.assign(manifest, bakeDistricts(manifest, samples));
manifest.discoveryReserves = reserveDiscoveries(
  manifest,
  samples,
  naturalHeight,
);
fs.writeFileSync(
  `${root}/manifest.json.gz`,
  gzipSync(Buffer.from(JSON.stringify(manifest)), { level: 9 }),
);
for (const name of fs.readdirSync(root))
  if (
    ["manifest.json", "roads.bin.gz", "pavement.bin.gz"].includes(name) ||
    (/^(roads|pavement)-\d+\.bin\.gz$/.test(name) &&
      !roadFiles.includes(name) &&
      !pavementFiles.includes(name))
  )
    fs.unlinkSync(`${root}/${name}`);
console.log(
  JSON.stringify({
    baked: true,
    clippedCells: Object.keys(pavement).length,
    roadBytes: bytes.length,
    terrainBytes: terrain.length * 4,
  }),
);
