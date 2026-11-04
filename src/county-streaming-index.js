// Fixed topology is indexed once. Streaming queries inspect only nearby nodes,
// even when the rest of the county contains thousands of roads.
export function createCountyStreamingIndex(manifest) {
  const size = 256,
    cells = new Map(),
    nodes = new Map();
  for (const node of manifest.nodes) {
    const record = { node, targets: [] };
    nodes.set(node.id, record);
    const key = `${Math.floor(node.x / size)},${Math.floor(node.z / size)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(record);
  }
  for (const edge of manifest.graph) {
    const a = nodes.get(edge.from),
      b = nodes.get(edge.to);
    if (!a || !b) continue;
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const dx = to.node.x - from.node.x,
        dz = to.node.z - from.node.z;
      const length = Math.hypot(dx, dz) || 1;
      from.targets.push({
        x: from.node.x + (dx / length) * 130,
        z: from.node.z + (dz / length) * 130,
      });
    }
  }
  return {
    targetsNear(x, z, radius = 180) {
      const targets = [];
      for (
        let ix = Math.floor((x - radius) / size);
        ix <= Math.floor((x + radius) / size);
        ix++
      )
        for (
          let iz = Math.floor((z - radius) / size);
          iz <= Math.floor((z + radius) / size);
          iz++
        )
          for (const record of cells.get(`${ix},${iz}`) || [])
            if (Math.hypot(record.node.x - x, record.node.z - z) < radius)
              targets.push(...record.targets);
      return targets;
    },
  };
}
