// Offline junction engineering. Split exact Beziers and insert tangent-continuous
// turn paths; the browser receives only the resulting OpenDRIVE samples.
const length = (p) => Math.hypot(p.x, p.z);
const add = (a, b, s = 1) => ({ x: a.x + b.x * s, z: a.z + b.z * s });
const sub = (a, b) => add(a, b, -1);
const unit = (p) => {
  const n = length(p) || 1;
  return { x: p.x / n, z: p.z / n };
};
const mix = (a, b, t) => add(a, sub(b, a), t);
function split(c, t) {
  const a = mix(c[0], c[1], t),
    b = mix(c[1], c[2], t),
    d = mix(c[2], c[3], t),
    e = mix(a, b, t),
    f = mix(b, d, t),
    g = mix(e, f, t);
  return [
    [c[0], a, e, g],
    [g, f, d, c[3]],
  ];
}
function at(c, t) {
  return split(c, t)[0][3];
}
function trim(c, a, b) {
  const left = split(c, b)[0];
  return a ? split(left, a / b)[1] : left;
}
function distanceT(c, distance, reverse = false) {
  let old = at(c, reverse ? 1 : 0),
    run = 0;
  for (let i = 1; i <= 400; i++) {
    const t = reverse ? 1 - i / 400 : i / 400,
      p = at(c, t),
      step = length(sub(p, old));
    if (run + step >= distance) {
      const f = (distance - run) / step;
      return reverse ? 1 - (i - 1 + f) / 400 : (i - 1 + f) / 400;
    }
    run += step;
    old = p;
  }
  throw Error("Junction spacing too tight");
}
export function refineRoads(layout) {
  const junctions = [];
  const nodes = new Map(layout.nodes.map((n) => [n.id, { ...n }])),
    segments = [],
    incident = new Map(),
    movements = [];
  const put = (n) => {
    nodes.set(n.id, n);
    return n;
  };
  const arm = (id, a) => {
    if (!incident.has(id)) incident.set(id, []);
    incident.get(id).push(a);
  };
  for (const road of layout.roads)
    for (let i = 1; i < road.points.length; i++) {
      const p = road.points[i - 1],
        q = road.points[i],
        a = nodes.get(p.node),
        b = nodes.get(q.node);
      const c = [
        a,
        add(a, { x: p.outDx ?? p.dx, z: p.outDz ?? p.dz }),
        add(b, { x: q.inDx ?? q.dx, z: q.inDz ?? q.dz }, -1),
        b,
      ];
      const s = {
        road,
        index: i - 1,
        c,
        cuts: [
          { t: 0, node: a },
          { t: 1, node: b },
        ],
        start: 0,
        end: 1,
      };
      segments.push(s);
      arm(a.id, { s, start: true, out: unit(sub(c[1], c[0])) });
      arm(b.id, { s, start: false, out: unit(sub(c[2], c[3])) });
    }
  const cutNodes = new Map();
  function cut(a, d, id) {
    const t = distanceT(a.s.c, d, !a.start),
      parts = split(a.s.c, t),
      p = parts[0][3],
      out = unit(sub(parts[0][3], parts[0][2])),
      origin = id.split("/")[0],
      nearby = cutNodes.get(origin) || [],
      n =
        nearby.find((n) => Math.hypot(n.x - p.x, n.z - p.z) < 0.05) ||
        put({ id, x: p.x, z: p.z, junctionOrigin: origin });
    if (!cutNodes.has(origin)) cutNodes.set(origin, nearby);
    if (!nearby.includes(n)) nearby.push(n);
    a.s.cuts.push({ t, node: n });
    return { node: n, t, out: a.start ? out : add({ x: 0, z: 0 }, out, -1) };
  }
  const connectors = [];
  function connect(id, a, b, da, db, source, kind = "fork", origin = null) {
    const run = length(sub(b, a)),
      handle = run * 0.39;
    if (a.id === b.id || run < 1) return;
    const c = [a, add(a, da, handle), add(b, db, -handle), b];
    let radius = Infinity;
    for (let k = 0; k <= 80; k++) {
      const t = k / 80,
        u = 1 - t,
        vx =
          3 *
          (u * u * (c[1].x - c[0].x) +
            2 * u * t * (c[2].x - c[1].x) +
            t * t * (c[3].x - c[2].x)),
        vz =
          3 *
          (u * u * (c[1].z - c[0].z) +
            2 * u * t * (c[2].z - c[1].z) +
            t * t * (c[3].z - c[2].z)),
        ax =
          6 *
          (u * (c[2].x - 2 * c[1].x + c[0].x) +
            t * (c[3].x - 2 * c[2].x + c[1].x)),
        az =
          6 *
          (u * (c[2].z - 2 * c[1].z + c[0].z) +
            t * (c[3].z - 2 * c[2].z + c[1].z)),
        cross = Math.abs(vx * az - vz * ax);
      if (cross > 1e-9)
        radius = Math.min(radius, Math.hypot(vx, vz) ** 3 / cross);
    }
    // Very acute same-direction branches are not a legal U-turn. Keep their
    // forward merge but do not create a looping strip of asphalt between them.
    if (radius < 12) {
      if (kind === "bend")
        throw Error(
          "Tight bend " +
            id +
            " " +
            JSON.stringify({ a, b, da, db, run, radius }),
        );
      return;
    }
    connectors.push({
      ...source,
      id,
      name: source.name,
      kind,
      speed: Math.min(
        source.speed,
        source.urban ? 7 : 13,
        Math.sqrt(radius * 3),
      ),
      points: [
        { node: a.id, dx: da.x * handle, dz: da.z * handle },
        { node: b.id, dx: db.x * handle, dz: db.z * handle },
      ],
      junction: origin,
    });
    movements.push({ id, from: a.id, to: b.id, junction: origin });
  }
  for (const [id, arms] of incident) {
    // Trunk-merge anchors are already tangent to the highway. The two highway
    // terminals are engineered separately below, before this generic pass.
    if (arms.length < 2 || id.startsWith("slip-") || id.startsWith("terminal-"))
      continue;
    const n = nodes.get(id);
    let major = [0, 1],
      best = Infinity;
    for (let i = 0; i < arms.length; i++)
      for (let j = i + 1; j < arms.length; j++) {
        const dot =
          arms[i].out.x * arms[j].out.x + arms[i].out.z * arms[j].out.z;
        if (dot < best) {
          best = dot;
          major = [i, j];
        }
      }
    if (arms.length === 2 && best < -0.98) continue;
    const urban = n.urban || arms.some((a) => a.s.road.urban),
      access =
        !urban &&
        arms.some(
          (a) =>
            a.s.road.kind === "detour" ||
            a.s.road.kind === "track" ||
            ["dirt", "gravel"].includes(a.s.road.surface),
        ),
      requested = urban
        ? 45
        : id.includes(":r")
          ? 170
          : arms.length === 2
            ? 220
            : access
              ? 65
              : 85,
      available =
        Math.min(...arms.map((a) => length(sub(a.s.c[3], a.s.c[0])))) * 0.32,
      span = Math.min(requested, available);
    if (span < 9)
      throw Error(
        "Unresolved closely spaced junction " +
          id +
          " (" +
          span.toFixed(1) +
          " m)",
      );
    junctions.push({
      ...n,
      radius: span * 2.2,
      urban,
      raised: /:r-?1$/.test(id) ? 8.4 : 0,
    });
    const cuts = arms.map((a, i) => cut(a, span, `${id}/arm-${i}`));
    if (arms.length === 2) {
      arms.forEach((a, i) => {
        if (a.start) a.s.start = cuts[i].t;
        else a.s.end = cuts[i].t;
      });
      connect(
        `${id}/sweep`,
        cuts[0].node,
        cuts[1].node,
        add({ x: 0, z: 0 }, cuts[0].out, -1),
        cuts[1].out,
        arms[0].s.road,
        "bend",
        id,
      );
    } else {
      if (arms.length === 3) {
        const minor = arms.findIndex((_, i) => !major.includes(i)),
          a = arms[minor];
        if (a.start) a.s.start = cuts[minor].t;
        else a.s.end = cuts[minor].t;
      }
      // Every actual turn gets its own arc. Opposite arms remain a through road.
      for (let i = 0; i < arms.length; i++)
        for (let j = i + 1; j < arms.length; j++) {
          const dot =
            arms[i].out.x * arms[j].out.x + arms[i].out.z * arms[j].out.z;
          // Same-direction arms would create a hairpin or U-turn, not a fork.
          if (
            dot < -0.85 &&
            (arms.length !== 3 || (major.includes(i) && major.includes(j)))
          )
            continue;
          const left = arms[i].s.road,
            right = arms[j].s.road;
          const source =
            left.kind === "ramp"
              ? left
              : right.kind === "ramp"
                ? right
                : [left, right].find((r) =>
                    ["dirt", "gravel"].includes(r.surface),
                  ) || right;
          const fromSurface = left.surface || "asphalt",
            toSurface = right.surface || "asphalt";
          connect(
            `${id}/turn-${i}-${j}`,
            cuts[i].node,
            cuts[j].node,
            add({ x: 0, z: 0 }, cuts[i].out, -1),
            cuts[j].out,
            {
              ...source,
              urban,
              width: Math.min(8, source.width),
              crossing: null,
              trunkJoin: null,
              overpass: false,
              elevatedDistrict: null,
              engineeredProfile: true,
              laneLayout: null,
              accessTransition:
                fromSurface !== toSurface
                  ? { from: fromSurface, to: toSurface }
                  : null,
              accessKind: access ? "rural-turnoff" : null,
            },
            "fork",
            id,
          );
        }
    }
  }
  const roads = [];
  // Retain original IDs for one continuous segment of each road. Other pieces
  // carry their parent ID so saved QA addresses and wayfinding remain legible.
  const seen = new Set();
  for (const s of segments) {
    const cuts = s.cuts
      .filter((c) => c.t >= s.start - 1e-8 && c.t <= s.end + 1e-8)
      .sort((a, b) => a.t - b.t);
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1],
        b = cuts[i];
      if (b.t - a.t < 1e-7) continue;
      const c = trim(s.c, a.t, b.t),
        id = seen.has(s.road.id)
          ? `${s.road.id}/part-${s.index}-${i}`
          : s.road.id;
      seen.add(s.road.id);
      roads.push({
        ...s.road,
        id,
        parent: s.road.id,
        points: [
          { node: a.node.id, dx: c[1].x - c[0].x, dz: c[1].z - c[0].z },
          { node: b.node.id, dx: c[3].x - c[2].x, dz: c[3].z - c[2].z },
        ],
      });
    }
  }
  for (const parent of new Set(roads.map((r) => r.parent))) {
    const pieces = roads.filter((r) => r.parent === parent),
      first = pieces.find((r) => r.id === parent),
      longest = pieces.reduce((a, b) =>
        length(sub(nodes.get(a.points[1].node), nodes.get(a.points[0].node))) >
        length(sub(nodes.get(b.points[1].node), nodes.get(b.points[0].node)))
          ? a
          : b,
      );
    if (first !== longest) {
      const id = longest.id;
      longest.id = parent;
      first.id = id;
    }
  }
  roads.push(...connectors);
  // Some acute urban branches have no safe turning arc after refinement.
  // Remove the resulting unused approach back to its next junction; do not
  // publish a paved stub whose final point only looks connected on the map.
  let retained = roads,
    pruned = 0;
  const turns = new Set(connectors.map((r) => r.id));
  for (let pass = 0; pass < 64; pass++) {
    const links = new Map(),
      directions = new Map();
    for (const r of retained) {
      const a = r.points[0].node,
        b = r.points.at(-1).node;
      for (const [p, sign] of [
        [r.points[0], 1],
        [r.points.at(-1), -1],
      ]) {
        if (!directions.has(p.node)) directions.set(p.node, []);
        const v = unit({ x: p.dx * sign, z: p.dz * sign });
        directions.get(p.node).push({ id: r.id, ...v });
      }
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        if (!links.has(from)) links.set(from, new Set());
        links.get(from).add(to);
      }
    }
    const leaves = new Set(
      [...links]
        .filter(
          ([id, near]) =>
            near.size === 1 &&
            !id.startsWith("slip-") &&
            !id.startsWith("terminal-"),
        )
        .map(([id]) => id),
    );
    const orphanTurns = new Set();
    for (const r of retained)
      if (turns.has(r.id))
        for (const p of [r.points[0], r.points.at(-1)]) {
          const list = directions.get(p.node),
            v = list.find((q) => q.id === r.id);
          if (!list.some((q) => q.id !== r.id && q.x * v.x + q.z * v.z < -0.99))
            orphanTurns.add(r.id);
        }
    if (!leaves.size && !orphanTurns.size) break;
    const keep = retained.filter(
      (r) =>
        !orphanTurns.has(r.id) &&
        !leaves.has(r.points[0].node) &&
        !leaves.has(r.points.at(-1).node),
    );
    pruned += retained.length - keep.length;
    retained = keep;
  }
  console.log(JSON.stringify({ unusedApproachesRemoved: pruned }));
  const keptIds = new Set(retained.map((r) => r.id));
  const used = new Set(retained.flatMap((r) => r.points.map((p) => p.node)));
  return {
    ...layout,
    roads: retained,
    nodes: [...nodes.values()].filter((n) => used.has(n.id)),
    movements: movements.filter((m) => keptIds.has(m.id)),
    junctions,
  };
}
