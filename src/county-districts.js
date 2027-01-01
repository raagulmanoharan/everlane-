import { coastX } from "./county-coast.js";
// Fixed land-use districts. Soft borders are shared by maps, ecology and terrain.
export const COUNTY_DISTRICTS = [
  {
    id: "greyhaven",
    name: "Greyhaven Port",
    kind: "city",
    style: "port",
    x: coastX(-35500) + 2100,
    z: -35500,
    rx: 6500,
    rz: 6500,
  },
  {
    id: "mere-city",
    name: "Mere City",
    kind: "city",
    x: -8000,
    z: -21000,
    rx: 10000,
    rz: 9800,
  },
  {
    id: "dunwich",
    name: "Dunwich",
    kind: "city",
    x: 8000,
    z: -54872,
    rx: 6600,
    rz: 6800,
  },
  {
    id: "bracken-village",
    name: "Bracken Village",
    kind: "village",
    x: -23800,
    z: -8000,
    rx: 900,
    rz: 1100,
  },
  {
    id: "alder-village",
    name: "Alder Village",
    kind: "village",
    x: 8000,
    z: -11808,
    rx: 750,
    rz: 950,
  },
  {
    id: "millstead",
    name: "Millstead",
    kind: "village",
    x: -8000,
    z: -46440,
    rx: 850,
    rz: 1000,
  },
  {
    id: "bracken-water",
    name: "Bracken Lakes",
    kind: "lakeside",
    x: -23300,
    z: -12600,
    rx: 3500,
    rz: 4400,
  },
  {
    id: "mere-water",
    name: "Mere Reservoir",
    kind: "lakeside",
    x: 16300,
    z: -47700,
    rx: 3800,
    rz: 4000,
  },
  {
    id: "blackwater",
    name: "Blackwater Forest",
    kind: "forest",
    x: -17000,
    z: -28800,
    rx: 11000,
    rz: 7500,
  },
  {
    id: "pine-reach",
    name: "Pine Reach Forest",
    kind: "forest",
    x: 15000,
    z: -31000,
    rx: 10000,
    rz: 8500,
  },
  {
    id: "north-farms",
    name: "North Fell Countryside",
    kind: "countryside",
    x: -16000,
    z: -2500,
    rx: 13000,
    rz: 6500,
  },
  {
    id: "mere-downs",
    name: "Mere Downs",
    kind: "countryside",
    x: -17000,
    z: -48000,
    rx: 11500,
    rz: 8500,
  },
  {
    id: "ash-basin",
    name: "Ash Basin Desert",
    kind: "desert",
    x: 21500,
    z: -62000,
    rx: 10000,
    rz: 9500,
  },
];
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export function districtWeight(d, x, z) {
  const r = Math.hypot((x - d.x) / d.rx, (z - d.z) / d.rz),
    t = clamp01((r - 0.68) / 0.42);
  return 1 - t * t * (3 - 2 * t);
}
export function districtAt(x, z, districts = COUNTY_DISTRICTS) {
  let best = null,
    score = 0;
  for (const d of districts) {
    const weight = districtWeight(d, x, z),
      p = ["city", "village"].includes(d.kind)
        ? 3
        : d.kind === "lakeside"
          ? 2
          : 1;
    if (weight * p > score) {
      score = weight * p;
      best = { ...d, weight };
    }
  }
  return best;
}
export function districtRegion(region, d) {
  if (!d) return region;
  const w = d.weight,
    blend = (a, b) => (a ?? 0) * (1 - w) + b * w,
    r = { ...region, weights: { ...region.weights }, district: d.id, landUse:d.kind };
  r.name = d.name;
  if(w>.5){
    r.type=['city','village'].includes(d.kind)?'village':'countryside';
    r.biome=({city:'urban',village:'settlement',forest:'wet-forest',desert:'wet-badland',lakeside:'wetland',countryside:'wet-meadow'})[d.kind]||r.biome;
  }
  if (d.kind === "forest") {
    r.woodland = blend(r.woodland, 1);
    r.grassland = blend(r.grassland, 0);
    r.conifers = blend(r.conifers, 0.88);
    r.weights.village *= 1 - w;
    r.weights.countryside = blend(r.weights.countryside, 1);
  }
  if (d.kind === "desert") {
    r.woodland = blend(r.woodland, 0);
    r.grassland = blend(r.grassland, 1);
    r.weights.village *= 1 - w;
    r.aridity = w;
  }
  if (d.kind === "countryside") {
    r.woodland = blend(r.woodland, 0.25);
    r.grassland = blend(r.grassland, 0.35);
    r.weights.village *= 1 - w;
  }
  return r;
}
export function badlandRelief(x, z) {
  const d = COUNTY_DISTRICTS.find((d) => d.kind === "desert"),
    w = districtWeight(d, x, z);
  if (!w) return 0;
  // Broad terraced mesas cut by winding drainage; continuous at district edges.
  const ridge = Math.abs(Math.sin(x * 0.0011 + Math.sin(z * 0.0008) * 1.4));
  const strata = Math.round(ridge * 5) / 5,
    terraced = ridge * 0.25 + strata * 0.75;
  return w * (terraced * 95 + Math.sin((x + z) * 0.0027) * 7);
}
export function createDistrictIndex(manifest, parcelAt) {
  const districts = manifest.districts || [],
    lots = manifest.districtLots || [],
    works = manifest.roadworks || [],
    bands = new Map(),
    grid = new Map(),
    props = new Map(),
    regions = new Map();
  for (const d of districts)
    for (
      let x = Math.floor((d.x - d.rx * 1.1) / 4096);
      x <= Math.floor((d.x + d.rx * 1.1) / 4096);
      x++
    )
      for (
        let z = Math.floor((d.z - d.rz * 1.1) / 4096);
        z <= Math.floor((d.z + d.rz * 1.1) / 4096);
        z++
      ) {
        const k = `${x},${z}`;
        if (!regions.has(k)) regions.set(k, []);
        regions.get(k).push(d);
      }
  const key = (x, z) => `${Math.floor(x / 128)},${Math.floor(z / 128)}`;
  // Store parcel numbers in both indexes. The number is already the
  // original sort order and the mobile page address.
  for (let ordinal=0;ordinal<lots.length;ordinal++) {
    const l=lots[ordinal];
    const b = Math.floor(l.z / 64);
    if (!bands.has(b)) bands.set(b, []);
    bands.get(b).push(ordinal);
    const reach = Math.hypot(l.width, l.depth) / 2 + 20;
    for (
      let x = Math.floor((l.x - reach) / 128);
      x <= Math.floor((l.x + reach) / 128);
      x++
    )
      for (
        let z = Math.floor((l.z - reach) / 128);
        z <= Math.floor((l.z + reach) / 128);
        z++
      ) {
        const k = `${x},${z}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(ordinal);
      }
  }
  for (const w of works)
    for (const p of w.barriers) {
      const k = key(p.x, p.z);
      if (!props.has(k)) props.set(k, []);
      props.get(k).push(p);
    }
  // Index only lightweight footprints on phones. Resolve full, unchanged lot
  // data at the boundary, after sorting and deduplicating the spatial hits.
  const resolve = parcelAt || (i => lots[i]);
  const near = (z, r = 64, centerX) => {
    const out = [];
    for (
      let b = Math.floor((z - r - 25) / 64);
      b <= Math.floor((z + r + 25) / 64);
      b++
    )
      for (const i of bands.get(b) || [])
        if (Math.abs(lots[i].z - z) <= r + 25) {
          // Same coarse bound as the collision patch. Use the compact
          // dimensions before inflating the parcel and all its neighbours.
          const lot=lots[i];
          if(Number.isFinite(centerX)&&Math.abs(lot.x-centerX)>r+Math.max(lot.width,lot.depth))continue;
          out.push(resolve(i));
        }
    return out;
  };
  // The existing footprint grid includes every lot centre. Reuse it for local
  // chunk queries instead of visiting an entire east-west strip of cities.
  function within(x, z, r = 64, footprintOnly=false) {
    const found = new Set(),
      reach = r + 25;
    for (
      let ix = Math.floor((x - reach) / 128);
      ix <= Math.floor((x + reach) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - reach) / 128);
        iz <= Math.floor((z + reach) / 128);
        iz++
      )
        for (const i of grid.get(`${ix},${iz}`) || [])
          if (Math.abs(lots[i].x - x) <= reach && Math.abs(lots[i].z - z) <= reach)
            found.add(i);
    // Match the old band order so batching and plant seeds remain stable.
    return [...found].sort(
      (a,b) => Math.floor(lots[a].z / 64) - Math.floor(lots[b].z / 64) || a-b
    ).map(footprintOnly?i=>lots[i]:resolve);
  }
  function influence(x, z) {
    let best = null;
    for (const i of grid.get(key(x, z)) || []) {
      const l=lots[i];
      const c = Math.cos(l.angle),
        s = Math.sin(l.angle),
        dx = x - l.x,
        dz = z - l.z,
        u = c * dx - s * dz,
        v = s * dx + c * dz,
        edge = Math.max(
          Math.abs(u) - l.width / 2 - 1,
          Math.abs(v) - l.depth / 2 - 1,
          0,
        ),
        t = clamp01(edge / 12),
        weight = 1 - t * t * (3 - 2 * t);
      if (weight > 0 && (!best || weight > best.weight))
        best = { height: l.y - 0.12, weight, lot: i };
    }
    // Terrain and forest tests only use height and weight. Resolve
    // building interiors on actual demand, never for a horizon probe.
    if (best && parcelAt) {
      const i=best.lot;
      Object.defineProperty(best,'lot',{enumerable:true,configurable:true,get(){
        const lot=resolve(i);
        Object.defineProperty(best,'lot',{value:lot,enumerable:true,writable:true});
        return lot;
      }});
    } else if(best) best.lot=lots[best.lot];
    return best;
  }
  function barriersNear(x, z, r = 96) {
    const out = [];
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
        for (const p of props.get(`${ix},${iz}`) || [])
          if (Math.abs(p.x - x) < r + 4 && Math.abs(p.z - z) < r + 4)
            out.push(p);
    return out;
  }
  return {
    districts,
    works,
    lots,
    at: (x, z) =>
      districtAt(
        x,
        z,
        regions.get(`${Math.floor(x / 4096)},${Math.floor(z / 4096)}`) || [],
      ),
    near,
    within,
    influence,
    barriersNear,
    localLots: (x, z) => (grid.get(key(x, z)) || []).map(resolve),
  };
}
