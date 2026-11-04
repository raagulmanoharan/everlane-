// Collapse very short blocks before designing junction turns. This makes streets
// meet an existing arterial at one junction instead of two almost adjacent ones.
export function consolidateJunctions(layout) {
  const nodes = new Map(layout.nodes.map((n) => [n.id, n]));
  const rank = (n) =>
    n.id.startsWith("network-junction-") ? 0 : n.id.includes(":block:") ? 1 : 2;
  let merged = 0;
  const moved = new Set();
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (const road of layout.roads) {
      for (let i = 1; i < road.points.length; i++) {
        const a = nodes.get(road.points[i - 1].node),
          b = nodes.get(road.points[i].node);
        if (a.id === b.id || Math.hypot(a.x - b.x, a.z - b.z) >= 145) continue;
        if (
          !road.expanded &&
          !a.id.startsWith("network-junction-") &&
          !b.id.startsWith("network-junction-")
        )
          continue;
        const keep = rank(a) >= rank(b) ? a : b,
          drop = keep === a ? b : a;
        keep.urban ||= drop.urban;
        moved.add(keep.id);
        for (const r of layout.roads)
          for (const p of r.points) if (p.node === drop.id) p.node = keep.id;
        merged++;
        changed = true;
      }
    }
    for (const r of layout.roads) {
      const ps = [];
      for (const p of r.points) {
        if (ps.at(-1)?.node === p.node)
          Object.assign(ps.at(-1), {
            dx: p.dx,
            dz: p.dz,
            outDx: p.outDx,
            outDz: p.outDz,
          });
        else ps.push({ ...p });
      }
      r.points = ps;
    }
    layout.roads = layout.roads.filter((r) => r.points.length > 1);
    if (!changed) break;
  }
  // Limit handles after a merge so a changed endpoint cannot fold a short block.
  for (const r of layout.roads)
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1],
        b = r.points[i],
        na = nodes.get(a.node),
        nb = nodes.get(b.node),
        run = Math.hypot(na.x - nb.x, na.z - nb.z);
      if (!moved.has(a.node) && !moved.has(b.node)) continue;
      for (const [p, kind] of [
        [a, "out"],
        [b, "in"],
      ]) {
        const x = p[kind + "Dx"] ?? p.dx,
          z = p[kind + "Dz"] ?? p.dz,
          len = Math.hypot(x, z) || 1,
          dx = (nb.x - na.x) / run,
          dz = (nb.z - na.z) / run;
        const align = (x * dx + z * dz) / len;
        const h = Math.min(len, run / 3);
        p[kind + "Dx"] = (align < 0.95 ? dx : x / len) * h;
        p[kind + "Dz"] = (align < 0.95 ? dz : z / len) * h;
      }
    }
  // When a local grid aligns with an older arterial, keep one carriageway.
  // Two curves between the same junctions would otherwise overlap for a block.
  const owners = new Map();
  for (const r of layout.roads)
    for (let i = 1; i < r.points.length; i++) {
      const key = [r.points[i - 1].node, r.points[i].node].sort().join("|"),
        old = owners.get(key);
      if (!old || (!r.expanded && old.r.expanded) || r.width > old.r.width)
        owners.set(key, { r, i });
    }
  const unique = [];
  let removed = 0;
  for (const r of layout.roads) {
    let run = [],
      part = 0;
    const flush = () => {
      if (run.length > 1)
        unique.push({
          ...r,
          id: part++ ? r.id + "/block-" + part : r.id,
          points: run,
        });
      run = [];
    };
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1],
        b = r.points[i],
        owner = owners.get([a.node, b.node].sort().join("|"));
      if (owner.r !== r || owner.i !== i) {
        removed++;
        flush();
        continue;
      }
      if (!run.length) run.push(a);
      run.push(b);
    }
    flush();
  }
  layout.roads = unique;
  console.log(
    JSON.stringify({
      consolidatedShortBlocks: merged,
      duplicateBlocksRemoved: removed,
    }),
  );
  return layout;
}
