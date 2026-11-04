// Exact cubic cuts keep the OpenDRIVE export and runtime graph in agreement.
export const mix = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  z: a.z + (b.z - a.z) * t,
});
export function split(c, t) {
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
export const point = (c, t) => split(c, t)[0][3];
export function tangent(c, t) {
  const u = 1 - t;
  return {
    x:
      3 *
      (u * u * (c[1].x - c[0].x) +
        2 * u * t * (c[2].x - c[1].x) +
        t * t * (c[3].x - c[2].x)),
    z:
      3 *
      (u * u * (c[1].z - c[0].z) +
        2 * u * t * (c[2].z - c[1].z) +
        t * t * (c[3].z - c[2].z)),
  };
}
export function curves(layout) {
  const nodes = new Map(layout.nodes.map((n) => [n.id, n])),
    out = [];
  for (const road of layout.roads)
    for (let i = 1; i < road.points.length; i++) {
      const p = road.points[i - 1],
        q = road.points[i],
        a = nodes.get(p.node),
        b = nodes.get(q.node);
      out.push({
        road,
        index: i - 1,
        c: [
          a,
          { x: a.x + (p.outDx ?? p.dx), z: a.z + (p.outDz ?? p.dz) },
          { x: b.x - (q.inDx ?? q.dx), z: b.z - (q.inDz ?? q.dz) },
          b,
        ],
        cuts: [
          { t: 0, node: a },
          { t: 1, node: b },
        ],
      });
    }
  return out;
}
const cross = (x, z, u, v) => x * v - z * u;
export function planarizeCounty(layout) {
  const segments = curves(layout),
    buckets = new Map(),
    coincident = new Map(),
    bridges = [];
  for (const [index, s] of segments.entries()) {
    const c = s.c,
      run = c
        .slice(1)
        .reduce((n, p, i) => n + Math.hypot(p.x - c[i].x, p.z - c[i].z), 0),
      count = Math.ceil(run / 35);
    let a = point(c, 0);
    for (let i = 1; i <= count; i++) {
      const b = point(c, i / count),
        line = { s, index, a, b, t0: (i - 1) / count, t1: i / count };
      for (
        let x = Math.floor(Math.min(a.x, b.x) / 96);
        x <= Math.floor(Math.max(a.x, b.x) / 96);
        x++
      )
        for (
          let z = Math.floor(Math.min(a.z, b.z) / 96);
          z <= Math.floor(Math.max(a.z, b.z) / 96);
          z++
        ) {
          const key = `${x},${z}`;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(line);
        }
      a = b;
    }
  }
  const found = new Set();
  let crossings = 0;
  for (const lines of buckets.values())
    for (let i = 0; i < lines.length; i++)
      for (let j = i + 1; j < lines.length; j++) {
        const a = lines[i],
          b = lines[j];
        if (
          a.s === b.s ||
          a.s.road === b.s.road ||
          (!a.s.road.expanded && !b.s.road.expanded)
        )
          continue;
        const dx = a.b.x - a.a.x,
          dz = a.b.z - a.a.z,
          ex = b.b.x - b.a.x,
          ez = b.b.z - b.a.z,
          den = cross(dx, dz, ex, ez);
        if (Math.abs(den) < 1e-6) continue;
        const u = cross(b.a.x - a.a.x, b.a.z - a.a.z, ex, ez) / den,
          v = cross(b.a.x - a.a.x, b.a.z - a.a.z, dx, dz) / den;
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        let t = a.t0 + (a.t1 - a.t0) * u,
          q = b.t0 + (b.t1 - b.t0) * v;
        for (let k = 0; k < 8; k++) {
          const pa = point(a.s.c, t),
            pb = point(b.s.c, q),
            ta = tangent(a.s.c, t),
            tb = tangent(b.s.c, q),
            det = cross(ta.x, ta.z, tb.x, tb.z);
          if (Math.abs(det) < 1e-9) break;
          const x = pb.x - pa.x,
            z = pb.z - pa.z;
          t += cross(x, z, tb.x, tb.z) / det;
          q += cross(x, z, ta.x, ta.z) / det;
        }
        if (t < -0.00001 || t > 1.00001 || q < -0.00001 || q > 1.00001)
          continue;
        t = Math.max(0, Math.min(1, t));
        q = Math.max(0, Math.min(1, q));
        const pa = point(a.s.c, t),
          pb = point(b.s.c, q);
        if (Math.hypot(pa.x - pb.x, pa.z - pb.z) > 0.02)
          throw Error("Curve intersection did not converge");
        const key = [
          Math.min(a.index, b.index),
          Math.max(a.index, b.index),
          Math.round(pa.x * 100),
          Math.round(pa.z * 100),
        ].join(":");
        if (found.has(key)) continue;
        found.add(key);
        const ae = t < 1e-7 ? a.s.c[0] : t > 1 - 1e-7 ? a.s.c[3] : null,
          be = q < 1e-7 ? b.s.c[0] : q > 1 - 1e-7 ? b.s.c[3] : null;
        if (ae && be && ae.id === be.id) continue;
        // A grade-separated road stays out of the lower street's graph. Its deck
        // profile and physical supports are baked from these exact crossing points.
        const elevated = (line) =>
          line.s.road.overpass ||
          (line.s.road.viaduct &&
            Math.abs(pa.x - line.s.road.viaduct.x) < line.s.road.viaduct.rx &&
            Math.abs(pa.z - line.s.road.viaduct.z) < line.s.road.viaduct.rz);
        if (elevated(a) || elevated(b)) {
          const over = elevated(a) ? a : b,
            under = over === a ? b : a;
          if (!ae && !be)
            bridges.push({
              id: `urban-overpass:${bridges.length}`,
              parent: over.s.road.id,
              under: under.s.road.id,
              x: pa.x,
              z: pa.z,
            });
          continue;
        }
        const spatial = `${Math.round(pa.x / 0.1)},${Math.round(pa.z / 0.1)}`;
        let n = ae || be || coincident.get(spatial);
        if (!n) {
          n = {
            id: `network-junction-${crossings++}`,
            x: pa.x,
            z: pa.z,
            urban: !!(a.s.road.urban || b.s.road.urban),
          };
          layout.nodes.push(n);
          coincident.set(spatial, n);
        }
        coincident.set(spatial, n);
        if (ae && be && ae.id !== be.id) {
          // Identical endpoints from two independently authored fabrics share one node.
          for (const s of segments)
            for (const cut of s.cuts) if (cut.node.id === be.id) cut.node = n;
        }
        if (!ae) a.s.cuts.push({ t, node: n });
        if (!be) b.s.cuts.push({ t: q, node: n });
      }
  for (const road of layout.roads) {
    const points = [];
    for (const s of segments.filter((s) => s.road === road)) {
      const cuts = s.cuts
        .sort((a, b) => a.t - b.t)
        .filter((v, i, a) => !i || v.t - a[i - 1].t > 1e-7);
      for (let i = 1; i < cuts.length; i++) {
        const a = cuts[i - 1],
          b = cuts[i],
          left = split(s.c, b.t)[0],
          c = a.t ? split(left, a.t / b.t)[1] : left;
        const start =
          points.at(-1)?.node === a.node.id
            ? points.at(-1)
            : { node: a.node.id };
        start.dx = start.outDx = c[1].x - a.node.x;
        start.dz = start.outDz = c[1].z - a.node.z;
        if (start !== points.at(-1)) points.push(start);
        points.push({
          node: b.node.id,
          dx: b.node.x - c[2].x,
          dz: b.node.z - c[2].z,
          inDx: b.node.x - c[2].x,
          inDz: b.node.z - c[2].z,
        });
      }
    }
    road.points = points;
  }
  layout.overpasses = bridges;
  console.log(
    JSON.stringify({
      planarizedCrossings: crossings,
      gradeSeparated: bridges.length,
    }),
  );
  return layout;
}
