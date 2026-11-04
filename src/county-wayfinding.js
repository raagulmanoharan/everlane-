// Reuse the weathered county sign model; the fixed graph supplies its content.
const cache = new WeakMap();
export function countySigns(atlas) {
  if (cache.has(atlas)) return cache.get(atlas);
  const result = [],
    nodes = new Map(atlas.manifest.nodes.map((n) => [n.id, n])),
    degree = new Map(),
    adjacency = new Map();
  // Sign the main highway as well as the side roads: its exits and finite ends
  // must be understandable from the driving lane before the decision point.
  function highwaySign(id, z, travel, title, subtitle, arrow) {
    const p = atlas.trunkAt(z),
      a = atlas.trunkAt(z - 4),
      b = atlas.trunkAt(z + 4),
      run = Math.hypot(b.x - a.x, 8),
      tx = ((b.x - a.x) / run) * travel,
      tz = (8 / run) * travel;
    result.push({
      id,
      x: p.x + tz * (p.halfWidth + 3.2),
      z: z - tx * (p.halfWidth + 3.2),
      heading: Math.atan2(-tx, -tz),
      routeZ: z,
      title,
      subtitle,
      arrow,
      road: "trunk",
    });
  }
  for (const [index, z] of atlas.manifest.interchanges.entries())
    for (const travel of [-1, 1]) {
      highwaySign(
        `county-exit:${index}:${travel}`,
        z - travel * 940,
        travel,
        atlas.roads.get(`cross-${index + 1}-3`).name,
        "EXIT AHEAD",
        "→",
      );
    }
  for (const [end, travel, name] of [
    [atlas.manifest.trunk.maxZ, 1, "Northshore Road"],
    [atlas.manifest.trunk.minZ, -1, "Southern Shore Road"],
  ]) {
    highwaySign(
      `county-terminal:${travel}`,
      end - travel * 180,
      travel,
      name,
      "ROAD FORKS AHEAD",
      "↔",
    );
  }
  for (const e of atlas.manifest.graph) {
    for (const id of [e.from, e.to]) {
      if (!adjacency.has(id)) adjacency.set(id, []);
      adjacency.get(id).push(e);
    }
    degree.set(e.from, (degree.get(e.from) || 0) + 1);
    degree.set(e.to, (degree.get(e.to) || 0) + 1);
  }
  for (const r of atlas.manifest.roads)
    for (const join of r.connections) {
      if (
        r.length < 400 ||
        r.kind === "fork" ||
        r.kind === "bend" ||
        (degree.get(join.node) || 0) < 3
      )
        continue;
      const node = nodes.get(join.node);
      if (!node) continue;
      const options = (adjacency.get(node.id) || []).filter(
        (e) => e.road !== r.id,
      );
      const other =
        options.find(
          (e) =>
            e.road === "trunk" || atlas.roads.get(e.road)?.parent !== r.parent,
        ) || options[0];
      let destinationRoad = atlas.roads.get(other?.road);
      if (destinationRoad?.kind === "fork") {
        const far = other.from === node.id ? other.to : other.from;
        const exit = (adjacency.get(far) || []).find(
          (e) =>
            (e.from === far || e.to === far) &&
            e.road !== other.road &&
            atlas.roads.get(e.road)?.kind !== "fork" &&
            atlas.roads.get(e.road)?.parent !== r.parent,
        );
        destinationRoad = atlas.roads.get(exit?.road) || destinationRoad;
      }
      const destination =
        other?.road === "trunk" ? "Mere Highway" : destinationRoad?.name;
      if (!destination) continue;
      for (const direction of [-1, 1]) {
        const station = join.s - direction * 140;
        if (station < 30 || station > r.length - 30) continue;
        let i = r.start;
        while (
          i < r.start + r.count - 2 &&
          atlas.points[(i + 1) * 8 + 3] < station
        )
          i++;
        const a = i * 8,
          x = atlas.points[a],
          z = atlas.points[a + 2],
          tx = atlas.points[a + 4] * direction,
          tz = atlas.points[a + 5] * direction;
        const target = nodes.get(
            other.from === node.id ? other.to : other.from,
          ),
          cross = target
            ? tx * (target.z - node.z) - tz * (target.x - node.x)
            : 0;
        result.push({
          id: `county-sign:${r.id}:${join.node}:${direction}`,
          x: x + tz * (r.width / 2 + 3.2),
          z: z - tx * (r.width / 2 + 3.2),
          heading: Math.atan2(-tx, -tz),
          routeZ: node.z,
          title: destination,
          subtitle:
            r.kind === "ramp" ? "GIVE WAY AT JUNCTION" : "JUNCTION AHEAD",
          arrow: cross > 0 ? "→" : "←",
          road: r.id,
        });
      }
    }
  result.push(...(atlas.manifest.roadworks || []).flatMap((w) => w.signs));
  // Settlement gateways name the place when entering from either end of a street.
  const streets = new Map();
  for (const l of atlas.manifest.districtLots || []) {
    if (atlas.roads.get(l.countyRoad)?.urban) continue;
    const key = l.countyDistrict + ":" + l.countyRoad;
    if (!streets.has(key))
      streets.set(key, {
        district: l.countyDistrict,
        road: l.countyRoad,
        min: l.station,
        max: l.station,
      });
    const s = streets.get(key);
    s.min = Math.min(s.min, l.station);
    s.max = Math.max(s.max, l.station);
  }
  for (const street of streets.values()) {
    const d = atlas.manifest.districts.find((d) => d.id === street.district),
      r = atlas.roads.get(street.road);
    for (const direction of [1, -1]) {
      const station = direction === 1 ? street.min - 100 : street.max + 100;
      if (station < 25 || station > r.length - 25) continue;
      let i = r.start;
      while (
        i < r.start + r.count - 2 &&
        atlas.points[(i + 1) * 8 + 3] < station
      )
        i++;
      const a = i * 8,
        x = atlas.points[a],
        z = atlas.points[a + 2],
        tx = atlas.points[a + 4] * direction,
        tz = atlas.points[a + 5] * direction;
      result.push({
        id: `district:${d.id}:${r.id}:${direction}`,
        x: x + tz * (r.width / 2 + 3.2),
        z: z - tx * (r.width / 2 + 3.2),
        heading: Math.atan2(-tx, -tz),
        routeZ: z,
        title: d.name,
        subtitle:
          d.kind === "city" ? "CITY LIMIT · 40 KM/H" : "VILLAGE · 30 KM/H",
        footer: "MERE COUNTY",
        arrow: "↑",
        road: r.id,
      });
    }
  }
  cache.set(atlas, result);
  return result;
}
