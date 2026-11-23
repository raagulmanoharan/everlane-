import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { World } from "../src/world.js";
import { loadCountyAtlas } from "../src/county-atlas.js";
import { countySigns } from "../src/county-wayfinding.js";
import { createCountyRoute } from "../src/county-route.js";
import { COUNTY } from "../src/county-config.js";
import { readAtlas } from "../tools/world/read-atlas.mjs";
import {
  authoredRoadCellsNear,
  authoredRoadCellsForTile,
} from "../src/authored-road-surfaces.js";
import { recoveryReason } from "../src/world-boundary.js";
import { getBarrierCells } from "../src/roadside.js";
import {
  roadIntersection,
  roadPolygon,
  polygonArea,
} from "../src/road-paving.js";
const atlas = readAtlas(),
  m = atlas.manifest;
const fetchAsset = async (url) =>
  new Response(await fs.readFile(process.env.COUNTY_ATLAS_ROOT
    ? process.env.COUNTY_ATLAS_ROOT+'/'+url.split('/').at(-1)
    : new URL(`../public${url}`, import.meta.url)));
const loaded = await loadCountyAtlas(fetchAsset);
assert.equal(
  loaded.manifest.sha256,
  createHash("sha256")
    .update(new Uint8Array(loaded.points.buffer))
    .digest("hex"),
  "published road bytes match the atlas revision",
);
assert.deepEqual(
  loaded.sites.map((p) => p.id),
  m.siteIds,
);
await assert.rejects(
  loadCountyAtlas(async (url) =>
    url.endsWith('/'+m.buffers.roads[0])
      ? new Response("", { status: 404 })
      : fetchAsset(url),
  ),
  /County map unavailable/,
  "missing geography must not silently fall back to another world",
);
await assert.rejects(loadCountyAtlas(async url=>url.endsWith('/'+(m.buffers.terrain||'terrain.bin'))
  ?new Response('',{status:404}):fetchAsset(url)),/County map unavailable/,'missing packed or legacy terrain must fail closed');
await assert.rejects(
  loadCountyAtlas(async (url) =>
    url.endsWith("/manifest.json.gz")
      ? Response.json({ ...m, version: 999 })
      : fetchAsset(url),
  ),
  /version or buffer mismatch/,
  "mixed map versions must fail closed",
);
const world = Object.assign(Object.create(World.prototype), {
  county: atlas,
  seed: m.seedNumber,
  route: createCountyRoute(atlas),
  size: 64,
});
assert.equal(m.siteIds.length, 12);
assert.equal(new Set(m.siteIds).size, 12);
assert(m.statistics.roadKilometres > 800);
assert.equal(world.authored().size, 12);
assert.deepEqual(
  world
    .authored()
    .all()
    .map((p) => p.id),
  m.siteIds,
);
const signs = countySigns(atlas);
assert.equal(
  signs.filter((s) => s.road === "trunk").length,
  10,
  "every main-highway approach and terminal is signed",
);
for (const s of signs)
  assert(
    Number.isFinite(s.x) && Number.isFinite(s.z) && atlas.inside(s.x, s.z),
    s.id,
  );
const neighbors = new Map(m.nodes.map((n) => [n.id, new Set()]));
for (const e of m.graph) {
  assert(neighbors.has(e.from) && neighbors.has(e.to), e.id);
  neighbors.get(e.from).add(e.to);
  neighbors.get(e.to).add(e.from);
}
for (const r of m.roads)
  for (const join of r.connections)
    assert(
      neighbors.has(join.node),
      `wayfinding connection ${join.node} must resolve after node aliases`,
    );
const visited = new Set(),
  queue = [m.nodes[0].id];
while (queue.length) {
  const n = queue.pop();
  if (visited.has(n)) continue;
  visited.add(n);
  queue.push(...neighbors.get(n));
}
assert.equal(
  visited.size,
  m.nodes.length,
  "all regional roads and trunk connections form one reachable map",
);
for (const [n, adj] of neighbors)
  assert(adj.size >= 2, `unexpected paved dead end at ${n}`);
// Turn paths must enter and leave with the adjoining road's tangent. This
// catches the point-connected right angles that a connectivity-only test misses.
const directions = new Map();
for (const road of m.roads) {
  for (const [join, start] of [
    [road.connections[0], true],
    [road.connections.at(-1), false],
  ]) {
    const i = start ? road.start : road.start + road.count - 1,
      j = start ? i + 1 : i - 1,
      dx = atlas.points[j * 8] - atlas.points[i * 8],
      dz = atlas.points[j * 8 + 2] - atlas.points[i * 8 + 2],
      run = Math.hypot(dx, dz);
    if (!directions.has(join.node)) directions.set(join.node, []);
    directions.get(join.node).push({ road: road.id, x: dx / run, z: dz / run });
  }
}
for (const turn of m.movements) {
  const r = atlas.roads.get(turn.id);
  assert(r, "baked turn missing " + turn.id);
  for (const node of [turn.from, turn.to]) {
    const list = directions.get(node),
      v = list.find((v) => v.road === r.id);
    assert(
      list.some(
        (other) =>
          other.road !== v.road && v.x * other.x + v.z * other.z < -0.99,
      ),
      "kink at " + turn.id + " " + node,
    );
  }
}
assert(
  m.movements.length > 100,
  "all junction families need smooth turning movements",
);
for (const z of m.interchanges) {
  const q = atlas.nearest(world.roadCenter(z), z);
  assert.equal(q.structure, "deck");
  assert(q.underY - world.roadHeight(z) > 6.5, "flyover vehicle clearance");
}
for (const parent of ["belt--24-2", "belt-24-3"]) {
  let deckStations = 0;
  for (const r of m.roads.filter((r) => r.parent === parent))
    for (let i = r.start; i < r.start + r.count - 1; i++)
      if (atlas.points[i * 8 + 6] & 4) deckStations++;
  assert(deckStations > 30, "missing inlet bridge / ridge viaduct " + parent);
}
const viaduct = atlas.nearest(25350, -27000, { radius: 100 });
assert(
  viaduct.underY - world.groundHeightAt(viaduct.x, viaduct.z) > 25,
  "Black Fell must visibly span the gully, not sit on the ground",
);
assert(
  atlas.supportsNear(viaduct.x, viaduct.z, 80, (x, z) =>
    world.groundHeightAt(x, z),
  ).length >= 4,
  "the viaduct needs physical supporting piers",
);
const shore = atlas.nearest(16300, -49852.5, { radius: 100 });
assert.equal(
  shore.structure,
  "ground",
  "the reservoir shore is a grounded road, not an endless bridge",
);
let samples = 0,
  maxRoadGrade = 0,
  maxTerrainError = 0,
  deck = 0;
for (const road of m.roads) {
  for (let i = road.start; i < road.start + road.count - 1; i++) {
    const a = i * 8,
      b = a + 8,
      dx = atlas.points[b] - atlas.points[a],
      dz = atlas.points[b + 2] - atlas.points[a + 2],
      grade =
        Math.abs(atlas.points[b + 1] - atlas.points[a + 1]) /
        Math.hypot(dx, dz);
    maxRoadGrade = Math.max(maxRoadGrade, grade);
    // The measured historic CA 78 crest road is a named exception, bounded
    // independently by source-conformance and full-drive tests. All modern
    // county roads keep the existing grade limit.
    const measuredHills=m.riverOfHills?.roadId===road.id&&road.id==='regional-158/part-4-1';
    assert(grade < (measuredHills?.102:.086), `${road.id} grade ${grade}`);
    assert(
      atlas.inside(atlas.points[a], atlas.points[a + 2], 1000),
      "all routes remain well inside the natural perimeter",
    );
    if (i % 31) continue;
    const x = (atlas.points[a] + atlas.points[b]) / 2,
      z = (atlas.points[a + 2] + atlas.points[b + 2]) / 2,
      y = (atlas.points[a + 1] + atlas.points[b + 1]) / 2,
      q = world.driveSurfaceAt(x, z, y + 1.2);
    assert(q, `missing driving surface ${road.id} ${i}`);
    assert(
      Math.abs(q.surfaceY - (y + 0.055)) < 0.3,
      `wrong elevation ${road.id}`,
    );
    // Elevated decks must not clear an artificial grass corridor below them.
    // Height-aware canopy/pier reservations are tested in county-surface-context.
    if(!(atlas.points[a + 6] & 4))assert(
      world.groundcoverExcludes(x, z, 0.15),
      `ground-road foliage reservation ${road.id}`,
    );
    if (atlas.points[a + 6] & 4) {
      deck++;
      assert(
        world.heightAt(x, z) < y - 1.5,
        `earth blocks bridge ${road.id} ${i}`,
      );
    } else {
      const error = Math.abs(world.heightAt(x, z) - y);
      maxTerrainError = Math.max(maxTerrainError, error);
      assert(error < 0.28, `road floats/buried ${road.id} ${i}: ${error}`);
    }
    samples++;
  }
}
assert(deck > 0);
assert.equal(
  recoveryReason(world, { x: COUNTY.bounds.maxX, y: 100, z: 0 }),
  "boundary",
);
assert.equal(
  recoveryReason(world, { x: 0, y: 100, z: COUNTY.bounds.minZ }),
  "boundary",
);
const lake = m.lakes[0],
  water = world.waterLevelAt(lake.x, lake.z);
assert.equal(water, lake.level);
assert.equal(
  recoveryReason(world, { x: lake.x, z: lake.z, y: lake.level }),
  "water",
);
for (const z of [COUNTY.trunk.minZ - 1, COUNTY.trunk.maxZ + 1])
  assert(!world.highwayActive(z));
// The former infinite trunk must not cut phantom holes into the new Y forks.
// Sample a small patch around both carriageways all the way past each endpoint.
for (const road of m.roads.filter((r) =>
  r.parent.startsWith("terminal-fork-"),
)) {
  for (let i = road.start; i < road.start + road.count; i += 3) {
    const x = atlas.points[i * 8],
      z = atlas.points[i * 8 + 2];
    if (world.highwayActive(z)) continue;
    const patch = [
      [x - 0.1, 0, z - 0.1],
      [x + 0.1, 0, z - 0.1],
      [x + 0.1, 0, z + 0.1],
      [x - 0.1, 0, z + 0.1],
    ];
    const area = atlas
      .cellsNear(x, z, 16)
      .reduce(
        (sum, c) =>
          sum +
          (c.pavement || [roadPolygon(c)]).reduce(
            (s, p) => s + Math.abs(polygonArea(roadIntersection(patch, p))),
            0,
          ),
        0,
      );
    assert(
      area > 0.035,
      `missing fork pavement on ${road.id} at ${x}, ${z}: ${area}`,
    );
  }
}
// Every merge, not only the interchange selected for the continuous drive.
let merges = 0;
for (const r of m.roads.filter((r) => r.kind === "ramp")) {
  for (let i = r.start; i < r.start + r.count; i += 2) {
    const a = i * 8,
      x = atlas.points[a],
      z = atlas.points[a + 2],
      y = atlas.points[a + 1];
    if (Math.abs(x - world.roadCenter(z)) > world.roadHalfWidth(z) + r.width)
      continue;
    for (const rail of getBarrierCells(world, z - 2, z + 2)) {
      const t = Math.max(0, Math.min(1, (z - rail.z0) / (rail.z1 - rail.z0))),
        rx = rail.x0 + (rail.x1 - rail.x0) * t;
      if (Math.abs(rx - x) < 1.8 && Math.abs(y - rail.y0) < 1)
        assert.fail(`barrier blocks ${r.id} at ${z}`);
    }
  }
  merges++;
}
// Clipped junction triangles must never cover the same bit of ground twice.
for (const n of m.nodes.filter((n) => neighbors.get(n.id).size >= 3)) {
  const cells = atlas.cellsNear(n.x, n.z, 24);
  for (let i = 0; i < cells.length; i++)
    for (let j = i + 1; j < cells.length; j++) {
      const a = cells[i],
        b = cells[j];
      if (a.edge === b.edge || Math.abs(a.center.y - b.center.y) > 0.2)
        continue;
      for (const ap of a.pavement || [roadPolygon(a)])
        for (const bp of b.pavement || [roadPolygon(b)]) {
          const hit = roadIntersection(ap, bp);
          assert(
            !hit.length || Math.abs(polygonArea(hit)) < 0.015,
            `double pavement at ${n.id}`,
          );
        }
    }
}
// The visual and physical queries return exactly the same cells and triangles.
for (const n of m.nodes.filter((n) => n.id.includes(":r")).slice(0, 4)) {
  const ox = Math.round(n.x / 64) * 64,
    oz = Math.round(n.z / 64) * 64,
    visual = authoredRoadCellsForTile(world, ox, oz).filter((c) => c.county),
    physical = authoredRoadCellsNear(world, ox, oz, 96);
  for (const c of visual)
    assert.equal(
      physical.find((p) => p.id === c.id),
      c,
    );
}
for (const road of m.roads)
  for (let i = road.start; i < road.start + road.count; i += 64)
    atlas.cellsNear(atlas.points[i * 8], atlas.points[i * 8 + 2], 64);
assert(
  atlas.cacheSize <= 4096,
  "driving over the county must not retain every road mesh cell",
);
console.log(
  JSON.stringify({
    passed: true,
    sites: 12,
    roads: m.roads.length,
    connectedNodes: visited.size,
    merges,
    roadKm: m.statistics.roadKilometres,
    samples,
    deck,
    maxRoadGrade,
    maxTerrainError,
    cache: atlas.cacheSize,
  }),
);
