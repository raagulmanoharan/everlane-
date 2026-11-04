import { decodePavement } from "./county-pavement.js";
import { coastDistance, coastHeight } from "./county-coast.js";
import { COUNTY, insideCounty } from "./county-config.js";
import { createDistrictIndex } from "./county-districts.js";
import { createCountyStreamingIndex } from "./county-streaming-index.js";
import { createRiverField } from "./county-rivers.js";
import { junctionApron, containsRoadPolygon } from "./junction-apron.js";
import { roadHeightOn } from "./road-paving.js";
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export async function loadCountyAtlas(fetcher = fetch) {
  const root = COUNTY.assetRoot;
  const read = async (name, binary = false) => {
    const r = await fetcher(`${root}/${name}`);
    if (!r.ok) throw Error(`County map unavailable: ${name} (${r.status})`);
    if (name.endsWith(".gz")) {
      const bytes = new Uint8Array(await r.arrayBuffer());
      // Static hosts may already send Content-Encoding: gzip; fetch then
      // returns decoded bytes. Accept both that and an ordinary gzip file.
      const data =
        bytes[0] === 0x1f && bytes[1] === 0x8b
          ? await new Response(
              new Blob([bytes])
                .stream()
                .pipeThrough(new DecompressionStream("gzip")),
            ).arrayBuffer()
          : bytes.buffer;
      return binary
        ? new Float32Array(data)
        : JSON.parse(new TextDecoder().decode(data));
    }
    return binary ? new Float32Array(await r.arrayBuffer()) : r.json();
  };
  const [manifest, trunk, terrain, sites, regions] = await Promise.all([
    read("manifest.json.gz"),
    read("trunk.bin", true),
    read("terrain.bin", true),
    read("sites.json"),
    read("regions.json"),
  ]);
  const readParts = async (names) => {
    const parts = await Promise.all(names.map((name) => read(name, true)));
    if (parts.length === 1) return parts[0];
    const data = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const part of parts) {
      data.set(part, offset);
      offset += part.length;
    }
    return data;
  };
  const [points, pavement] = await Promise.all([
    readParts(manifest.buffers.roads),
    readParts(manifest.buffers.pavement),
  ]);
  return createCountyAtlas({
    manifest,
    points,
    trunk,
    terrain,
    sites,
    regions,
    pavement,
  });
}

/** Immutable compact geography; mutable caches hold only nearby render cells.
 * The 128 m spatial index stores segment IDs, never meshes or collider bodies. */
export function createCountyAtlas({
  manifest,
  points,
  trunk,
  terrain,
  sites,
  regions,
  pavement,
}) {
  if (
    manifest.id !== COUNTY.id ||
    manifest.version !== COUNTY.version ||
    points.length !== manifest.pointFloats ||
    trunk.length !== manifest.trunkFloats ||
    terrain.length !== manifest.terrainFloats ||
    pavement?.length !== manifest.pavementFloats
  )
    throw Error("County atlas version or buffer mismatch");
  const districts = createDistrictIndex(manifest),
    riverField = createRiverField(manifest.rivers),
    streaming = createCountyStreamingIndex(manifest);
  const stride = 8,
    grid = new Map(),
    apronGrid = new Map(),
    roads = new Map(manifest.roads.map((r) => [r.id, r])),
    cellCache = new Map(),
    sampleCache = new Map(),
    b = COUNTY.bounds;
  const key = (x, z) => `${x},${z}`,
    roadIndex = new (manifest.roads.length > 65535 ? Uint32Array : Uint16Array)(
      points.length / stride,
    );
  const degree = new Map();
  const junctionById = new Map(
    (manifest.junctions || []).map((j) => [j.id, j]),
  );
  for (const e of manifest.graph)
    for (const id of [e.from, e.to]) degree.set(id, (degree.get(id) || 0) + 1);
  // Curve control points are not junctions: keep their road markings intact.
  const junctionNodes = manifest.nodes.filter(
    (n) => (degree.get(n.id) || 0) >= 3,
  );
  for (let ri = 0; ri < manifest.roads.length; ri++) {
    const r = manifest.roads[ri];
    for (let i = r.start; i < r.start + r.count - 1; i++) {
      roadIndex[i] = ri;
      const a = i * stride,
        c = a + stride;
      const j = points[a + 6] & 32 ? junctionById.get(r.junction) : null,
        xs = [points[a], points[c]],
        zs = [points[a + 2], points[c + 2]];
      if (j) {
        xs.push(j.x);
        zs.push(j.z);
      }
      for (
        let x = Math.floor((Math.min(...xs) - r.width / 2) / 128);
        x <= Math.floor((Math.max(...xs) + r.width / 2) / 128);
        x++
      )
        for (
          let z = Math.floor((Math.min(...zs) - r.width / 2) / 128);
          z <= Math.floor((Math.max(...zs) + r.width / 2) / 128);
          z++
        ) {
          const k = key(x, z);
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(i);
          if (j) {
            if (!apronGrid.has(k)) apronGrid.set(k, []);
            apronGrid.get(k).push(i);
          }
        }
    }
  }
  const gradingGrid = new Map();
  for (const j of manifest.junctions || []) {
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
        const k = key(x, z);
        if (!gradingGrid.has(k)) gradingGrid.set(k, []);
        gradingGrid.get(k).push(j);
      }
  }
  function segments(x, z, radius = 72) {
    const out = new Set();
    for (
      let ix = Math.floor((x - radius) / 128);
      ix <= Math.floor((x + radius) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - radius) / 128);
        iz <= Math.floor((z + radius) / 128);
        iz++
      )
        for (const i of grid.get(key(ix, iz)) || []) out.add(i);
    return out;
  }
  function project(i, x, z) {
    const a = i * stride,
      c = a + stride,
      dx = points[c] - points[a],
      dz = points[c + 2] - points[a + 2],
      run = Math.hypot(dx, dz) || 1,
      t = clamp(
        ((x - points[a]) * dx + (z - points[a + 2]) * dz) / (run * run),
      ),
      qx = mix(points[a], points[c], t),
      qz = mix(points[a + 2], points[c + 2], t),
      y = mix(points[a + 1], points[c + 1], t),
      r = manifest.roads[roadIndex[i]],
      deck = !!(points[a + 6] & 4);
    return {
      index: i,
      edge: r.id,
      id: r.id,
      road: r,
      distance: Math.hypot(x - qx, z - qz),
      x: qx,
      z: qz,
      worldX: qx,
      worldZ: qz,
      y,
      surfaceY: y + 0.055,
      underY: y + 0.055 - 1.2,
      width: r.width,
      tx: dx / run,
      tz: dz / run,
      s: mix(points[a + 3], points[c + 3], t),
      structure: deck ? "deck" : "ground",
      deckThickness: 1.2,
    };
  }
  function nearest(x, z, { ground = false, radius = 72 } = {}) {
    let best = -1,
      distance = radius * radius;
    for (
      let ix = Math.floor((x - radius) / 128);
      ix <= Math.floor((x + radius) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - radius) / 128);
        iz <= Math.floor((z + radius) / 128);
        iz++
      )
        for (const i of grid.get(key(ix, iz)) || []) {
          const a = i * stride,
            c = a + stride;
          if (ground && points[a + 6] & 4) continue;
          const dx = points[c] - points[a],
            dz = points[c + 2] - points[a + 2],
            t = clamp(
              ((x - points[a]) * dx + (z - points[a + 2]) * dz) /
                (dx * dx + dz * dz || 1),
            ),
            qx = x - points[a] - dx * t,
            qz = z - points[a + 2] - dz * t,
            d = qx * qx + qz * qz;
          if (d < distance) {
            distance = d;
            best = i;
          }
        }
    return best < 0 ? null : project(best, x, z);
  }
  function candidates(x, z) {
    const found = new Map();
    for (const i of segments(x, z, 24)) {
      const q = project(i, x, z);
      if (q.distance > q.width / 2 + 0.6) {
        if (!(points[i * stride + 6] & 32)) continue;
        const y = roadHeightOn(cell(i), [x, 0, z]);
        if (y === null) continue;
        q.surfaceY = y;
        q.y = y - 0.055;
        q.worldX = x;
        q.worldZ = z;
        q.distance = 0;
      }
      const old = found.get(q.edge);
      if (!old || q.distance < old.distance) found.set(q.edge, q);
    }
    return [...found.values()].sort((a, b) => a.distance - b.distance);
  }

  function cell(i) {
    if (cellCache.has(i)) {
      const c = cellCache.get(i);
      cellCache.delete(i);
      cellCache.set(i, c);
      return c;
    }
    const a = i * stride,
      c = a + stride,
      r = manifest.roads[roadIndex[i]],
      half = r.width / 2;
    const edgePoint = (n, side) => {
      const k = n * stride;
      return [
        points[k] + points[k + 5] * half * side,
        points[k + 1] + 0.055,
        points[k + 2] - points[k + 4] * half * side,
      ];
    };
    const flags = points[a + 6],
      v = {
        id: `county:${i}`,
        index: i - r.start,
        edge: r.id,
        edgeId: r.id,
        fromS: points[a + 3],
        toS: points[c + 3],
        station: (points[a + 3] + points[c + 3]) / 2,
        width: r.width,
        role: r.kind,
        laneLayout: r.laneLayout,
        accessTransition: r.accessTransition,
        roadLength: r.length,
        edgePaint: [!(points[a + 6] & 8), !(points[a + 6] & 16)],
        surface: r.surface || "asphalt",
        targetSpeed: r.speed,
        points: [
          edgePoint(i, 1),
          edgePoint(i, -1),
          edgePoint(i + 1, 1),
          edgePoint(i + 1, -1),
        ],
        centers: [
          [points[a], points[a + 1] + 0.055, points[a + 2]],
          [points[c], points[c + 1] + 0.055, points[c + 2]],
        ],
        center: {
          x: (points[a] + points[c]) / 2,
          y: (points[a + 1] + points[c + 1]) / 2 + 0.055,
          z: (points[a + 2] + points[c + 2]) / 2,
        },
        rails: [!!(flags & 1), !!(flags & 2)],
        structure: flags & 4 ? "deck" : "ground",
        deckThickness: 1.2,
        county: true,
      };
    if (flags & 32) {
      v.markingPoints = v.points;
      v.points = junctionApron(v.points, junctionById.get(r.junction));
    }
    if (r.accessTransition) {
      const soil = (s) => {
        const t = Math.min(60, r.length * 0.45),
          start = Math.min(18, t * 0.3);
        return r.accessTransition.from === "asphalt"
          ? smooth(start, t, s)
          : 1 - smooth(r.length - t, r.length - start, s);
      };
      v.finish = [
        [soil(v.fromS), 1],
        [soil(v.toS), 1],
      ];
    }
    const cuts = decodePavement(pavement, manifest.pavementOffsets?.[i]);
    if (cuts) {
      v.pavement = cuts.faces;
      v.pavementCuts = cuts.cutters;
    }
    if (cellCache.size >= 4096) cellCache.delete(cellCache.keys().next().value);
    cellCache.set(i, v);
    return v;
  }
  function cellsNear(x, z, radius = 80, owned = false) {
    const found = [];
    for (const i of segments(x, z, radius + 16)) {
      const a = i * stride,
        c = a + stride,
        mx = (points[a] + points[c]) / 2,
        mz = (points[a + 2] + points[c + 2]) / 2;
      if (
        owned
          ? Math.floor((mx + 32) / 64) !== Math.round(x / 64) ||
            Math.floor((mz + 32) / 64) !== Math.round(z / 64)
          : !(points[a + 6] & 32) &&
            (Math.abs(mx - x) > radius + 12 || Math.abs(mz - z) > radius + 12)
      )
        continue;
      found.push(cell(i));
    }
    return found;
  }
  function trunkAt(z) {
    const u = clamp(
        (z - COUNTY.trunk.minZ) / COUNTY.trunk.step,
        0,
        trunk.length / 3 - 1,
      ),
      i = Math.min(trunk.length / 3 - 2, Math.floor(u)),
      t = u - i;
    return {
      x: mix(trunk[i * 3], trunk[(i + 1) * 3], t),
      y: mix(trunk[i * 3 + 1], trunk[(i + 1) * 3 + 1], t),
      halfWidth: mix(trunk[i * 3 + 2], trunk[(i + 1) * 3 + 2], t),
    };
  }
  function terrainAt(x, z) {
    const step = COUNTY.terrainStep,
      nx = Math.round((b.maxX - b.minX) / step) + 1,
      nz = Math.round((b.maxZ - b.minZ) / step) + 1,
      u = clamp((x - b.minX) / step, 0, nx - 1),
      v = clamp((z - b.minZ) / step, 0, nz - 1),
      ix = Math.min(nx - 2, Math.floor(u)),
      iz = Math.min(nz - 2, Math.floor(v)),
      a = iz * nx + ix;
    return mix(
      mix(terrain[a], terrain[a + 1], u - ix),
      mix(terrain[a + nx], terrain[a + nx + 1], u - ix),
      v - iz,
    );
  }
  function grade(x, z, base) {
    if (manifest.coast && coastDistance(x, z) < 0)
      return coastHeight(x, z, base);
    for (const station of manifest.interchanges || []) {
      const t = trunkAt(z),
        weight =
          (1 - smooth(450, 1500, Math.abs(x - t.x))) *
          (1 - smooth(900, 1600, Math.abs(z - station)));
      base = mix(base, t.y, weight);
    }
    for (const j of gradingGrid.get(
      key(Math.floor(x / 1024), Math.floor(z / 1024)),
    ) || []) {
      if (Math.abs(x - j.x) > j.radius || Math.abs(z - j.z) > j.radius)
        continue;
      base = mix(
        base,
        j.y,
        1 - smooth(j.radius * 0.5, j.radius, Math.hypot(x - j.x, z - j.z)),
      );
    }
    for (const l of manifest.lakes) {
      const r = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz);
      base = mix(
        base,
        l.level + Math.max(-18, (r - 1) * 35),
        1 - smooth(1.1, 1.35, r),
      );
    }
    base = riverField.height(x, z, base);
    const q = nearest(x, z, { ground: true, radius: 100 });
    let h = base;
    if (q) {
      const distance = Math.max(0, q.distance - q.width / 2 - 5),
        feather = Math.min(95, Math.max(24, Math.abs(base - q.y) * 2));
      h = mix(base, q.y, 1 - smooth(0, feather, distance));
    }
    const trunk = trunkAt(z),
      offset = Math.abs(x - trunk.x);
    if (
      z >= COUNTY.trunk.minZ &&
      z <= COUNTY.trunk.maxZ &&
      offset < trunk.halfWidth + 6 &&
      !manifest.bridges.some((b) => z >= b.start && z <= b.end)
    )
      h = mix(
        h,
        trunk.y,
        1 - smooth(trunk.halfWidth + 1, trunk.halfWidth + 6, offset),
      );
    const lot = districts.influence(x, z);
    if (lot)
      h = mix(
        h,
        lot.height,
        lot.weight *
          (q ? smooth(q.width / 2 + 1, q.width / 2 + 4, q.distance) : 1),
      );
    // Filled junction corners extend beyond the individual turning centreline.
    // Keep lot/terrain feathering below the same triangular driving surface.
    if (!q || q.distance > q.width / 2)
      for (const i of apronGrid.get(
        key(Math.floor(x / 128), Math.floor(z / 128)),
      ) || []) {
        const y = roadHeightOn(cell(i), [x, 0, z]);
        if (y !== null) {
          h = y - 0.055;
          break;
        }
      }
    // Bridge clearance is applied last: nearby building foundation feathering
    // must never raise the earth back through a deck or its underside.
    const deck = nearest(x, z, { radius: 24 });
    if (deck?.structure === "deck" && deck.distance < deck.width / 2 + 8)
      h = mix(
        h,
        Math.min(h, deck.underY - 0.8),
        1 - smooth(deck.width / 2 + 2, deck.width / 2 + 8, deck.distance),
      );
    return h;
  }
  function access(side, z) {
    return manifest.access.some(
      (a) => a.side === side && z >= a.minZ && z <= a.maxZ,
    );
  }
  function excludes(x, z, margin = 0) {
    const q = nearest(x, z, { radius: 32 + margin });
    if (q && q.distance < q.width / 2 + margin) return true;
    for (
      let ix = Math.floor((x - margin) / 128);
      ix <= Math.floor((x + margin) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - margin) / 128);
        iz <= Math.floor((z + margin) / 128);
        iz++
      )
        for (const i of apronGrid.get(key(ix, iz)) || [])
          if (containsRoadPolygon(cell(i).points, x, z, margin)) return true;
    return false;
  }
  function waterLevelAt(x, z) {
    if (manifest.coast && coastDistance(x, z) < 0) return manifest.coast.level;
    if (!insideCounty(x, z)) return 0;
    for (const l of manifest.lakes)
      if (Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1) return l.level;
    const river = riverField.at(x, z);
    if (river) return river.level;
    return null;
  }
  function regionAt(z) {
    if (sampleCache.has(z)) return sampleCache.get(z);
    const u = clamp(
        (z - regions.minZ) / regions.step,
        0,
        regions.samples.length - 1,
      ),
      i = Math.min(regions.samples.length - 2, Math.floor(u)),
      t = u - i,
      a = regions.samples[i],
      c = regions.samples[i + 1],
      r = { ...(t < 0.5 ? a : c), weights: {} };
    for (const k of Object.keys(a))
      if (
        typeof a[k] === "number" &&
        !["index", "coreIndex", "seed", "z"].includes(k)
      )
        r[k] = mix(a[k], c[k], t);
    for (const k of Object.keys(a.weights))
      r.weights[k] = mix(a.weights[k], c.weights[k], t);
    if (sampleCache.size >= 1024)
      sampleCache.delete(sampleCache.keys().next().value);
    sampleCache.set(z, r);
    return r;
  }
  function supportsNear(x, z, radius = 80, groundAt = terrainAt) {
    const result = [];
    for (const i of segments(x, z, radius)) {
      const a = i * stride;
      if (
        !(points[a + 6] & 4) ||
        Math.floor(points[a + 3] / 32) ===
          Math.floor(points[a + stride + 3] / 32)
      )
        continue;
      const c = cell(i),
        p = c.center;
      if (Math.abs(p.x - trunkAt(p.z).x) < trunkAt(p.z).halfWidth + 4) continue;
      // The lower street must stay driveable as well as the bridge deck.
      // Leave the crossing span clear; adjacent regularly spaced piers carry it.
      const lower = nearest(p.x, p.z, { ground: true, radius: 18 });
      if (lower && lower.distance < lower.width / 2 + 4) continue;
      const ground = groundAt(p.x, p.z),
        top = p.y - 1.2,
        h = top - ground;
      if (h > 1.4) {
        const capHeight = Math.min(1.2, 0.65 + h * 0.016),
          depth = Math.max(0.9, Math.min(1.9, h * 0.045)),
          rotationY = Math.atan2(points[a + 4], points[a + 5]);
        result.push({
          id: `${c.id}:pier`,
          x: p.x,
          y: ground + h / 2,
          z: p.z,
          height: h,
          width: c.width,
          halfExtents: [
            Math.max(0.7, Math.min(1.6, h * 0.035)),
            h / 2,
            Math.max(0.9, Math.min(1.9, h * 0.045)),
          ],
          rotationY,
          cap: {
            id: `${c.id}:crosshead`,
            x: p.x,
            y: top - capHeight / 2 - 0.14,
            z: p.z,
            halfExtents: [
              Math.max(3.5, c.width - 0.9) / 2,
              capHeight / 2,
              depth * 1.1,
            ],
            rotationY,
          },
        });
      }
    }
    return result;
  }
  return {
    manifest,
    sites,
    roads,
    districts,
    streaming,
    riverField,
    junctionNodes,
    points,
    trunkAt,
    terrainAt,
    nearest,
    candidates,
    cellsNear,
    grade,
    access,
    excludes,
    waterLevelAt,
    regionAt,
    supportsNear,
    inside: insideCounty,
    trunkActive: (z) => z >= COUNTY.trunk.minZ && z <= COUNTY.trunk.maxZ,
    get cacheSize() {
      return cellCache.size;
    },
    clear() {
      cellCache.clear();
      sampleCache.clear();
    },
  };
}
