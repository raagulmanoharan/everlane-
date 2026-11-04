// Test/QA route planning respects tangent continuity. A graph edge alone is not
// evidence that a turn is physically drivable.
export function routePoints(atlas, world, id, reverse = false) {
  const road = atlas.roads.get(id),
    out = [];
  if (road) {
    for (let i = road.start; i < road.start + road.count; i++) {
      const a = i * 8;
      out.push({
        x: atlas.points[a],
        y: atlas.points[a + 1] + 0.055,
        z: atlas.points[a + 2],
        width: road.width,
        id,
      });
    }
  } else {
    const e = atlas.manifest.graph.find((e) => e.id === id),
      nodes = new Map(atlas.manifest.nodes.map((n) => [n.id, n])),
      a = nodes.get(e.from),
      b = nodes.get(e.to),
      count = Math.ceil(Math.abs(b.z - a.z) / 4);
    for (let i = 0; i <= count; i++) {
      const z = a.z + ((b.z - a.z) * i) / count;
      out.push({
        x: world.roadCenter(z),
        y: world.roadHeight(z) + 0.055,
        z,
        width: world.roadHalfWidth(z) * 2,
        id: "trunk",
      });
    }
  }
  return reverse ? out.reverse() : out;
}
export function connectedDrive(
  atlas,
  world,
  from,
  to,
  { allowTrunk = true, allowedRoads = null } = {},
) {
  const edges = atlas.manifest.graph.filter(
      (e) => (allowTrunk || e.road !== "trunk") && (!allowedRoads || allowedRoads.has(e.road)),
    ),
    adj = new Map(),
    points = new Map();
  for (const e of edges) {
    const p = routePoints(atlas, world, e.road === "trunk" ? e.id : e.road);
    points.set(e.id, p);
    for (const [n, reverse] of [
      [e.from, false],
      [e.to, true],
    ]) {
      if (!adj.has(n)) adj.set(n, []);
      adj.get(n).push({ e, reverse });
    }
  }
  const tangent = (p, end) => {
    const a = end ? p.at(-2) : p[0],
      b = end ? p.at(-1) : p[1],
      d = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
  };
  const queue = [{ node: from, cost: 0, path: [], incoming: null }],
    seen = new Map();
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const q = queue.shift(),
      key = q.node + ":" + (q.path.at(-1)?.e.id || "start");
    if ((seen.get(key) ?? Infinity) <= q.cost) continue;
    seen.set(key, q.cost);
    if (q.node === to)
      return q.path.flatMap((v) =>
        v.reverse ? [...points.get(v.e.id)].reverse() : points.get(v.e.id),
      );
    for (const choice of adj.get(q.node) || []) {
      const p = choice.reverse
          ? [...points.get(choice.e.id)].reverse()
          : points.get(choice.e.id),
        out = tangent(p, false);
      if (
        q.incoming &&
        q.incoming.x * out.x + q.incoming.z * out.z <
          Math.cos((25 * Math.PI) / 180)
      )
        continue;
      queue.push({
        node: choice.reverse ? choice.e.from : choice.e.to,
        cost: q.cost + choice.e.length,
        path: [...q.path, choice],
        incoming: tangent(p, true),
      });
    }
  }
  throw Error(`No continuous driving route from ${from} to ${to}`);
}
export function parentDrive(atlas, world, parent) {
  return atlas.manifest.roads
    .filter((r) => r.parent === parent)
    .flatMap((r) => routePoints(atlas, world, r.id));
}
