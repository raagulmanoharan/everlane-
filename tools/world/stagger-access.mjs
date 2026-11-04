import { curves, point, split } from "./curve-network.mjs";

// Supplemental roads must not all use a settlement/valley control point as
// their junction. Distribute them along the existing alignment before making
// exact intersections. This preserves every route without a ten-arm star.
export function staggerAccess(layout) {
  const segments = curves(layout),
    incident = new Map();
  for (const s of segments)
    for (const [index, start] of [
      [0, true],
      [3, false],
    ]) {
      const p = s.c[index],
        q = s.c[start ? 1 : 2],
        run = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      if (!incident.has(p.id)) incident.set(p.id, []);
      incident.get(p.id).push({
        s,
        start,
        out: { x: (q.x - p.x) / run, z: (q.z - p.z) / run },
      });
    }
  const moved = new Set(),
    relocated = [];
  for (const [id, arms] of incident) {
    const origin = arms[0].s.c[arms[0].start ? 0 : 3];
    if (
      origin.urban ||
      arms.length <= 4 ||
      id.startsWith("slip-") ||
      id.startsWith("terminal-")
    )
      continue;
    let pair = null,
      best = Infinity;
    for (let i = 0; i < arms.length; i++)
      for (let j = i + 1; j < arms.length; j++) {
        const a = arms[i],
          b = arms[j],
          dot = a.out.x * b.out.x + a.out.z * b.out.z,
          score =
            dot +
            (a.s.road === b.s.road ? -4 : 0) +
            (!a.s.road.expanded && !b.s.road.expanded ? -3 : 0);
        if (score < best) {
          best = score;
          pair = [a, b];
        }
      }
    const minor = arms
      .filter((a) => !pair.includes(a))
      .sort((a, b) => Number(a.s.road.expanded) - Number(b.s.road.expanded));
    // Keep the authored detour at the original three-way junction.
    minor.shift();
    const used = new Map(pair.map((a) => [a, 0]));
    for (const arm of minor) {
      const r = arm.s.road,
        pi = arm.start ? arm.s.index : arm.s.index + 1;
      if (pi !== 0 && pi !== r.points.length - 1) continue;
      if (moved.has(r.id + ":" + pi)) continue;
      const choices = pair.toSorted(
        (a, b) =>
          b.out.x * arm.out.x +
          b.out.z * arm.out.z -
          (a.out.x * arm.out.x + a.out.z * arm.out.z),
      );
      let selected;
      for (const through of choices) {
        const distance = 650 + used.get(through) * 620;
        const chain = segments
          .filter(
            (s) =>
              s.road === through.s.road &&
              (through.start
                ? s.index >= through.s.index
                : s.index <= through.s.index),
          )
          .sort((a, b) =>
            through.start ? a.index - b.index : b.index - a.index,
          );
        let total = 0;
        for (const host of chain) {
          let old = point(host.c, through.start ? 0 : 1);
          for (let k = 1; k <= 1000; k++) {
            const t = through.start ? k / 1000 : 1 - k / 1000,
              p = point(host.c, t),
              step = Math.hypot(p.x - old.x, p.z - old.z);
            if (total + step >= distance) {
              const f = (distance - total) / step,
                cutT = through.start
                  ? (k - 1 + f) / 1000
                  : 1 - (k - 1 + f) / 1000;
              const q = point(host.c, cutT),
                far = host.c[through.start ? 3 : 0];
              if (
                (incident.get(far.id) || []).length <= 2 ||
                Math.hypot(q.x - far.x, q.z - far.z) > 420
              )
                selected = { through, host, t: cutT, p: q, distance };
              break;
            }
            total += step;
            old = p;
          }
          if (
            selected ||
            total >= distance ||
            (incident.get(host.c[through.start ? 3 : 0].id) || []).length > 2
          )
            break;
        }
        if (selected) break;
      }
      if (!selected) throw Error(`No room to space rural accesses at ${id}`);
      const { through, host, t, p, distance } = selected,
        n = {
          id: `${id}:access:${relocated.length}`,
          x: p.x,
          z: p.z,
          staggeredAccess: true,
        };
      layout.nodes.push(n);
      host.cuts.push({ t, node: n });
      used.set(through, used.get(through) + 1);
      const endpoint = r.points[pi];
      // Re-aim this end toward the receiving road; preserve the remote endpoint.
      arm.s.c[arm.start ? 0 : 3] = n;
      const handle = arm.start ? 1 : 2,
        far = arm.s.c[arm.start ? 3 : 0],
        vx = far.x - n.x,
        vz = far.z - n.z,
        run = Math.hypot(vx, vz);
      arm.s.c[handle] = { x: n.x + vx / 3, z: n.z + vz / 3 };
      const farHandle = arm.start ? 2 : 1,
        h = arm.s.c[farHandle],
        hx = h.x - far.x,
        hz = h.z - far.z,
        hl = Math.hypot(hx, hz) || 1;
      if ((hx * -vx + hz * -vz) / (hl * run) < 0.5)
        arm.s.c[farHandle] = { x: far.x - vx / 3, z: far.z - vz / 3 };
      else if (hl > run * 0.4)
        arm.s.c[farHandle] = {
          x: far.x + (hx / hl) * run * 0.4,
          z: far.z + (hz / hl) * run * 0.4,
        };
      arm.s.cuts[arm.start ? 0 : 1] = { t: arm.start ? 0 : 1, node: n };
      endpoint.node = n.id;
      moved.add(r.id + ":" + pi);
      relocated.push({
        origin: id,
        node: n.id,
        road: r.id,
        via: through.s.road.id,
        setback: distance,
      });
    }
  }
  // Re-emit all exact cubic cuts; handles on either side may have different
  // magnitudes but retain the same tangent. OpenDRIVE consumes these controls.
  for (const road of layout.roads) {
    const points = [];
    for (const s of segments.filter((s) => s.road === road)) {
      const cuts = s.cuts.sort((a, b) => a.t - b.t);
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
  layout.spacedAccesses = relocated;
  console.log(JSON.stringify({ spacedRuralAccesses: relocated.length }));
  return layout;
}
