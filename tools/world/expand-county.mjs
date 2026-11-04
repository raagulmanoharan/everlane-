import Alea from "alea";
import Delaunator from "delaunator";
import { coastX, coastDistance, COUNTY_COAST } from "../../src/county-coast.js";
import {
  COUNTY_DISTRICTS,
  districtWeight,
} from "../../src/county-districts.js";
import { curves, point, planarizeCounty } from "./curve-network.mjs";

// An offline, fixed road hierarchy. The browser receives no Delaunay solver.
export function expandCounty(layout) {
  const random = Alea("mere-coastal-network-2"),
    nodes = new Map(layout.nodes.map((n) => [n.id, n])),
    roads = layout.roads;
  const node = (id, x, z, extra = {}) => {
    const n = { id, x, z, ...extra };
    nodes.set(id, n);
    layout.nodes.push(n);
    return n;
  };
  const add = (id, name, ps, extra = {}) => {
    const road = {
      id,
      name,
      width: 7.2,
      speed: 13,
      kind: "county",
      expanded: true,
      points: [],
      ...extra,
    };
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i],
        a = ps[Math.max(0, i - 1)],
        b = ps[Math.min(ps.length - 1, i + 1)],
        length = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        h =
          Math.min(
            i ? Math.hypot(p.x - a.x, p.z - a.z) : Infinity,
            i < ps.length - 1 ? Math.hypot(p.x - b.x, p.z - b.z) : Infinity,
          ) / 3;
      road.points.push({
        node: p.id,
        dx: ((b.x - a.x) / length) * h,
        dz: ((b.z - a.z) / length) * h,
      });
    }
    roads.push(road);
    return road;
  };
  const base = curves(layout),
    reference = [],
    baseNodes = new Set(base.flatMap((s) => [s.c[0].id, s.c[3].id]));
  for (const s of base) {
    const n = Math.ceil(
      Math.hypot(s.c[3].x - s.c[0].x, s.c[3].z - s.c[0].z) / 40,
    );
    for (let i = 0; i <= n; i++) reference.push(point(s.c, i / n));
  }
  const referenceGrid = new Map();
  for (const p of reference) {
    const k = `${Math.floor(p.x / 128)},${Math.floor(p.z / 128)}`;
    if (!referenceGrid.has(k)) referenceGrid.set(k, []);
    referenceGrid.get(k).push(p);
  }
  const nearBase = (x, z, r = 80) => {
    for (
      let ix = Math.floor((x - r) / 128);
      ix <= Math.floor((x + r) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - r) / 128);
        iz <= Math.floor((z + r) / 128);
        iz++
      )
        for (const p of referenceGrid.get(`${ix},${iz}`) || [])
          if (Math.hypot(p.x - x, p.z - z) < r) return true;
    return false;
  };
  const dry = (x, z, margin = 100) =>
    coastDistance(x, z) > margin &&
    !layout.lakes.some(
      (l) =>
        Math.hypot((x - l.x) / (l.rx + margin), (z - l.z) / (l.rz + margin)) <
        1,
    );
  const settlements = [],
    urbanAnchors = [];
  function grid(id, name, x, z, cols, rows, sx, sz, angle = 0, style = "city") {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      slots = new Map(),
      local = (u, v) => ({ x: x + c * u + s * v, z: z - s * u + c * v });
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const u = (i - (cols - 1) / 2) * sx,
          v = (j - (rows - 1) / 2) * sz,
          p = local(
            u + Math.sin(j * 0.73) * sx * 0.12,
            v + Math.sin(i * 0.51) * sz * 0.1,
          );
        if (!dry(p.x, p.z, 150) || nearBase(p.x, p.z, 70)) continue;
        const n = node(`${id}:block:${i}:${j}`, p.x, p.z, {
          urban: true,
          settlement: id,
        });
        slots.set(`${i},${j}`, n);
      }
    const street = (points, axis, index) => {
      if (points.length < 2) return;
      const avenue = index % 5 === 0;
      add(
        `${id}:${axis}:${index}`,
        `${name} ${avenue ? "Avenue" : "Street"} ${index + 1}`,
        points,
        {
          urban: true,
          settlement: id,
          kind: avenue ? "avenue" : "street",
          width: avenue ? 10.2 : 7.2,
          speed: avenue ? 11 : 8.3,
        },
      );
    };
    for (let j = 0; j < rows; j++)
      street(
        Array.from({ length: cols }, (_, i) => slots.get(`${i},${j}`)).filter(
          Boolean,
        ),
        "east",
        j,
      );
    for (let i = 0; i < cols; i++)
      street(
        Array.from({ length: rows }, (_, j) => slots.get(`${i},${j}`)).filter(
          Boolean,
        ),
        "north",
        i,
      );
    const values = [...slots.values()];
    for (const [u, v] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ]) {
      const target = local(
          (u * (cols - 1) * sx) / 2,
          (v * (rows - 1) * sz) / 2,
        ),
        n = values.toSorted(
          (a, b) =>
            Math.hypot(a.x - target.x, a.z - target.z) -
            Math.hypot(b.x - target.x, b.z - target.z),
        )[0];
      if (n && !urbanAnchors.includes(n)) urbanAnchors.push(n);
    }
    settlements.push({
      id,
      style,
      x,
      z,
      streets: rows + cols,
      blocks: slots.size,
    });
  }
  grid("mere-city", "Mere", -8000, -21000, 22, 20, 260, 250, 0.08);
  grid("dunwich", "Dunwich", 8000, -54872, 18, 16, 270, 260, -0.22);
  grid(
    "bracken-village",
    "Bracken",
    -23800,
    -8000,
    5,
    5,
    150,
    180,
    0.11,
    "village",
  );
  grid(
    "alder-village",
    "Alder",
    8000,
    -11808,
    5,
    4,
    160,
    170,
    -0.16,
    "village",
  );
  grid(
    "millstead",
    "Millstead",
    -8000,
    -46440,
    5,
    5,
    170,
    165,
    0.28,
    "village",
  );

  // Greyhaven has concentric old streets and radial lanes, not a third city grid.
  const port = { x: coastX(-35500) + 2100, z: -35500 },
    rings = [];
  for (let ring = 0; ring < 4; ring++) {
    const ps = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        r = 440 + ring * 390,
        p = {
          x: port.x + Math.cos(a) * r * (1 + 0.06 * Math.sin(a * 3)),
          z: port.z + Math.sin(a) * r * 1.25,
        };
      ps.push(
        node(`greyhaven:ring:${ring}:${i}`, p.x, p.z, {
          urban: true,
          settlement: "greyhaven",
        }),
      );
    }
    rings.push(ps);
    add(
      `greyhaven-ring-${ring}`,
      [
        "Old Harbour Crescent",
        "Foundry Circle",
        "Greyhaven Ring Road",
        "Harbour Bypass",
      ][ring],
      [...ps, ps[0]],
      {
        urban: true,
        settlement: "greyhaven",
        kind: ring === 3 ? "avenue" : "street",
        width: ring === 3 ? 10.2 : 7.2,
        speed: ring === 3 ? 11 : 8.3,
      },
    );
  }
  for (let i = 0; i < 24; i += 2)
    add(
      `greyhaven-radial-${i}`,
      "Greyhaven Wharf Street",
      [...rings.map((r) => r[i])],
      {
        urban: true,
        settlement: "greyhaven",
        kind: "street",
        width: 7.2,
        speed: 8.3,
      },
    );
  urbanAnchors.push(...[0, 6, 12, 18].map((i) => rings[3][i]));
  settlements.push({
    id: "greyhaven",
    style: "port",
    ...port,
    streets: 16,
    blocks: 96,
  });
  layout.settlements = settlements;

  // A long sea-facing route tracks headlands and bays. Multiple inland feeders
  // make it a journey with choices, not one cul-de-sac along the water.
  const coastal = [];
  for (let i = 0, z = 1000; z >= -70000; z -= 500, i++)
    coastal.push(
      node(`coast:${i}`, coastX(z) + 125 + 25 * Math.sin(z / 2300), z),
    );
  add("greywater-coast", "Greywater Coast Road", coastal, {
    kind: "coast",
    scenic: "sea",
    speed: 13,
    width: 8.4,
  });
  const anchors = [...nodes.values()].filter(
    (n) => baseNodes.has(n.id) && /^j\d:-?(8|24)$|^valley-/.test(n.id),
  );
  for (let i = 8; i < coastal.length - 1; i += 20) {
    const p = coastal[i],
      target = anchors
        .filter((n) => n.x < -20000)
        .toSorted(
          (a, b) =>
            Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
        )[0];
    add(`coast-feeder-${i}`, "Headland Approach", [p, target], {
      kind: "county",
      scenic: "sea",
      width: 7.8,
      speed: 12,
    });
  }
  for (const p of [coastal.at(-1), coastal[0]]) {
    const target = anchors.toSorted(
      (a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
    )[0];
    add(`coast-end-${p.id}`, "Greywater Coastal Link", [p, target], {
      kind: "county",
      scenic: "sea",
      width: 7.8,
      speed: 12,
    });
  }

  // Irregular settlement-to-settlement adjacency. Delaunay avoids an underlying
  // rectangular ladder; a connected backbone and selected extra edges form loops.
  const existing = [
      ...anchors,
      ...urbanAnchors,
      ...coastal.filter((_, i) => i % 20 === 10),
    ],
    points = [...existing];
  for (
    let attempt = 0;
    points.length < existing.length + 115 && attempt < 20000;
    attempt++
  ) {
    const x = -27000 + random() * 56500,
      z = -68000 + random() * 67000;
    if (
      Math.abs(x) < 3300 ||
      !dry(x, z, 650) ||
      nearBase(x, z, 650) ||
      points.some((p) => Math.hypot(p.x - x, p.z - z) < 3100) ||
      COUNTY_DISTRICTS.some(
        (d) =>
          ["city", "village"].includes(d.kind) &&
          districtWeight(d, x, z) > 0.05,
      )
    )
      continue;
    points.push(node(`region-node:${points.length}`, x, z));
  }
  const triangulation = Delaunator.from(
      points,
      (p) => p.x,
      (p) => p.z,
    ),
    edges = new Map();
  for (let i = 0; i < triangulation.triangles.length; i++) {
    const a = triangulation.triangles[i],
      b = triangulation.triangles[i % 3 === 2 ? i - 2 : i + 1],
      key = [Math.min(a, b), Math.max(a, b)].join(":");
    if (edges.has(key)) continue;
    const p = points[a],
      q = points[b],
      length = Math.hypot(q.x - p.x, q.z - p.z);
    if (length < 800 || length > 12500 || p.x * q.x < 0) continue;
    if (p.settlement && p.settlement === q.settlement) continue;
    // Regional links leave the outside of a town instead of cutting back across
    // its blocks to reach a nearby historical anchor.
    if (
      [
        [p, q],
        [q, p],
      ].some(([a, b]) => {
        const town = settlements.find((s) => s.id === a.settlement);
        return (
          town &&
          (a.x - town.x) * (b.x - a.x) + (a.z - town.z) * (b.z - a.z) < 0
        );
      })
    )
      continue;
    let valid = true,
      parallel = 0;
    for (let j = 1; j < 24; j++) {
      const t = j / 24,
        x = p.x + (q.x - p.x) * t,
        z = p.z + (q.z - p.z) * t;
      if (!dry(x, z, 230) || Math.abs(x) < 2800) {
        valid = false;
        break;
      }
      if (nearBase(x, z, 80)) parallel++;
      if (
        settlements.some(
          (s) =>
            s.id !== p.settlement &&
            s.id !== q.settlement &&
            Math.hypot(x - s.x, z - s.z) <
              (s.style === "city" ? 2400 : s.style === "port" ? 1800 : 500),
        )
      )
        valid = false;
    }
    if (!valid || parallel > 6) continue;
    edges.set(key, { a, b, length, score: length * (0.8 + random() * 0.4) });
  }
  const parent = points.map((_, i) => i),
    find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i]))),
    union = (a, b) => (parent[find(a)] = find(b)),
    selected = new Set(),
    degree = points.map(() => 0);
  // All historical anchors already belong to the original connected graph.
  for (let i = 1; i < existing.length; i++) union(0, i);
  const candidates = [...edges.values()].sort((a, b) => a.score - b.score),
    choose = (e) => {
      selected.add(e);
      degree[e.a]++;
      degree[e.b]++;
      union(e.a, e.b);
    };
  for (const e of candidates) if (find(e.a) !== find(e.b)) choose(e);
  for (const e of candidates)
    if (!selected.has(e) && random() < 0.25) choose(e);
  for (let i = existing.length; i < points.length; i++)
    for (const e of candidates.filter((e) => e.a === i || e.b === i))
      if (degree[i] < 2 && !selected.has(e)) choose(e);
  // A degree-two rural node must not turn a route back on itself. Bypass
  // acute orphan bends through the valid neighbouring Delaunay edge.
  for (let i = existing.length; i < points.length; i++) {
    const incident = [...selected].filter((e) => e.a === i || e.b === i);
    if (incident.length !== 2) continue;
    const ends = incident.map((e) => (e.a === i ? e.b : e.a)),
      p = points[i],
      a = points[ends[0]],
      b = points[ends[1]],
      dot =
        ((a.x - p.x) * (b.x - p.x) + (a.z - p.z) * (b.z - p.z)) /
        (Math.hypot(a.x - p.x, a.z - p.z) * Math.hypot(b.x - p.x, b.z - p.z));
    if (dot < 0.1) continue;
    const bypass = candidates.find(
      (e) =>
        (e.a === ends[0] && e.b === ends[1]) ||
        (e.b === ends[0] && e.a === ends[1]),
    );
    if (bypass) {
      incident.forEach((e) => selected.delete(e));
      selected.add(bypass);
    }
  }
  let number = 0;
  for (const e of selected) {
    const a = points[e.a],
      b = points[e.b],
      mx = (a.x + b.x) / 2,
      mz = (a.z + b.z) / 2,
      region = COUNTY_DISTRICTS.find((d) => districtWeight(d, mx, mz) > 0.5),
      forest = region?.kind === "forest",
      desert = region?.kind === "desert",
      dirt = (forest || desert) && random() < 0.27;
    const route = [a],
      nx = (b.z - a.z) / e.length,
      nz = -(b.x - a.x) / e.length,
      phase = random() * Math.PI * 2;
    for (let j = 1; j <= 2; j++) {
      const t = j / 3,
        offset = Math.sin(phase + j * 1.8) * Math.min(650, e.length * 0.1),
        x = a.x + (b.x - a.x) * t + nx * offset,
        z = a.z + (b.z - a.z) * t + nz * offset;
      if (dry(x, z, 250) && !nearBase(x, z, 250))
        route.push(node(`regional:${number}:curve:${j}`, x, z));
    }
    route.push(b);
    add(
      `regional-${number++}`,
      desert
        ? "Ash Basin Backroad"
        : forest
          ? "Forest Circuit"
          : region?.kind === "countryside"
            ? region.name + " Lane"
            : "Mere County Road",
      route,
      {
        kind: dirt ? "track" : "county",
        surface: dirt ? (desert ? "gravel" : "dirt") : "asphalt",
        width: dirt ? 6.4 : 8.2,
        speed: dirt ? 9 : 13,
        scenic: region?.kind || "country",
      },
    );
  }
  // Outlying village perimeter nodes must connect on two sides, even when a
  // Delaunay candidate was rejected beside a lake or another town.
  for (const p of urbanAnchors.filter((p) => p.settlement === "greyhaven")) {
    if (
      roads.some(
        (r) => r.kind === "county" && r.points.some((q) => q.node === p.id),
      )
    )
      continue;
    const candidates = anchors
      .filter((a) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 > 500 ** 2)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
      );
    const target = candidates.find((a) =>
      Array.from({ length: 24 }, (_, i) => {
        const t = i / 23;
        return dry(p.x + (a.x - p.x) * t, p.z + (a.z - p.z) * t, 100);
      }).every(Boolean),
    );
    if (target)
      add(`town-link:${p.id}`, `${p.settlement} Approach`, [p, target], {
        kind: "county",
        width: 8.2,
        speed: 11,
      });
  }
  layout.coast = { ...COUNTY_COAST };
  console.log(
    JSON.stringify({
      settlements,
      regionalLinks: number,
      coastalStations: coastal.length,
      expandedRoads: roads.filter((r) => r.expanded).length,
    }),
  );
  return planarizeCounty(layout);
}
