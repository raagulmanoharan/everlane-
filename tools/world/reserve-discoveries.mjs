import Alea from "alea";
import { coastDistance } from "../../src/county-coast.js";
import { districtAt } from "../../src/county-districts.js";
// These are empty development parcels, not destinations or map markers.
export function reserveDiscoveries(manifest, points, heightAt) {
  const random = Alea("county-future-discoveries-1"),
    grid = new Map(),
    key = (x, z) => `${Math.floor(x / 512)},${Math.floor(z / 512)}`;
  for (const r of manifest.roads)
    for (let i = r.start; i < r.start + r.count; i += 4) {
      const p = points[i],
        k = key(p.x, p.z);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push({ p, r });
    }
  const reserves = [],
    roads = manifest.roads.filter((r) => !r.urban && r.length > 700);
  for (let attempt = 0; attempt < 12000 && reserves.length < 32; attempt++) {
    const r = roads[Math.floor(random() * roads.length)],
      p = points[r.start + Math.floor(random() * (r.count - 1))],
      side = random() < 0.5 ? -1 : 1,
      offset = 650 + random() * 650,
      x = p.x + p.tz * offset * side,
      z = p.z - p.tx * offset * side;
    if (
      Math.abs(x) < 3000 ||
      coastDistance(x, z) < 500 ||
      reserves.some((q) => Math.hypot(q.x - x, q.z - z) < 3000)
    )
      continue;
    if (
      manifest.lakes.some(
        (l) =>
          Math.hypot((x - l.x) / (l.rx + 450), (z - l.z) / (l.rz + 450)) < 1,
      )
    )
      continue;
    const district = districtAt(x, z);
    if (district && ["city", "village"].includes(district.kind)) continue;
    let near = false;
    for (
      let ix = Math.floor((x - 420) / 512);
      ix <= Math.floor((x + 420) / 512);
      ix++
    )
      for (
        let iz = Math.floor((z - 420) / 512);
        iz <= Math.floor((z + 420) / 512);
        iz++
      )
        for (const q of grid.get(`${ix},${iz}`) || [])
          if (Math.hypot(x - q.p.x, z - q.p.z) < 420) near = true;
    if (near) continue;
    const y = heightAt(x, z),
      relief = Math.max(
        ...[
          [300, 0],
          [-300, 0],
          [0, 300],
          [0, -300],
        ].map(([dx, dz]) => Math.abs(heightAt(x + dx, z + dz) - y)),
      );
    if (relief > 65) continue;
    reserves.push({
      id: `future-parcel-${reserves.length + 1}`,
      x,
      z,
      radius: 350,
      region: district?.id || "uplands",
      coastal: coastDistance(x, z) < 2500,
      access: { road: r.id, station: p.s, x: p.x, z: p.z },
      status: "unbuilt",
    });
  }
  if (reserves.length < 32)
    throw Error("Insufficient clear future discovery parcels");
  return reserves;
}
