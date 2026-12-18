import {countyBuildingMassing} from './county-building-massing.js';
import {parcelIndex} from './lot-pages.js';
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
// Greyhaven port road. Retain the parcels and rear boundaries, vary the
// street wall using the existing warehouse, terrace and shopfront kits.
const portFrontages=new Map([
  ['greyhaven:lot:1182',['masonry',2,1.4]],
  ['greyhaven:lot:1184',['loft',4,0]],
  ['greyhaven:lot:1186',['terrace',3,.8]],
  ['greyhaven:lot:1187',['masonry',2,2.4]],
  ['greyhaven:lot:1189',['loft',5,.5]],
  ['greyhaven:lot:1190',['masonry',2,3.1]],
  ['greyhaven:lot:1191',['terrace',4,0]],
  ['greyhaven:lot:1192',['loft',4,1.1]],
  ['greyhaven:lot:1193',['masonry',3,.8]],
  ['greyhaven:lot:1195',['loft',2,2.2]],
  ['greyhaven:lot:1196',['terrace',4,0]],
]);

export function createDistrictIndex(manifest) {
  const {lots,resolve:readLot}=parcelIndex(manifest);
  // Keep the packed survey immutable. Near detail, distant meshes, entrances
  // and collision boxes all use the same resolved building at each address.
  const frontages=new WeakMap();
  function resolve(source){
    const lot=readLot(source);
    if(lot.countyDistrict!=='greyhaven'||lot.countyRoad!=='greyhaven-radial-8/part-2-2'||lot.setback!==undefined)return lot;
    if(frontages.has(lot))return frontages.get(lot);
    const design=portFrontages.get(lot.id);
    if(!design)return lot;
    const [architectureFamily,floors,setback]=design;
    const building={...lot,architectureFamily,floors,height:lot.height+(floors-lot.floors)*lot.floorHeight,setback};
    building.colliders=countyBuildingMassing(building).masses.map(m=>({
      center:[m.x,m.y,m.z],halfExtents:[m.w/2,m.h/2,m.d/2],
    }));
    frontages.set(lot,building);
    lotOrder.set(building,lotOrder.get(lot));
    return building;
  }
  const districts = manifest.districts || [],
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
  for (const l of lots) {
    const b = Math.floor(l.z / 64);
    if (!bands.has(b)) bands.set(b, []);
    bands.get(b).push(l);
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
        grid.get(k).push(l);
      }
  }
  for (const w of works)
    for (const p of w.barriers) {
      const k = key(p.x, p.z);
      if (!props.has(k)) props.set(k, []);
      props.get(k).push(p);
    }
  const near = (z, r = 64) => {
    const out = [];
    for (
      let b = Math.floor((z - r - 25) / 64);
      b <= Math.floor((z + r + 25) / 64);
      b++
    )
      for (const l of bands.get(b) || [])
        if (Math.abs(l.z - z) <= r + 25) out.push(resolve(l));
    return out;
  };
  // The existing footprint grid includes every lot centre. Reuse it for local
  // chunk queries instead of visiting an entire east-west strip of cities.
  function within(x, z, r = 64) {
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
        for (const lot of grid.get(`${ix},${iz}`) || [])
          if (Math.abs(lot.x - x) <= reach && Math.abs(lot.z - z) <= reach)
            found.add(resolve(lot));
    // Match the old band order so batching and plant seeds remain stable.
    return [...found].sort(
      (a, b) =>
        Math.floor(a.z / 64) - Math.floor(b.z / 64) ||
        lotOrder.get(a) - lotOrder.get(b),
    );
  }
  const lotOrder = new Map(lots.map((lot, i) => [lot, i]));
  function influence(x, z) {
    let best = null;
    for (const l of grid.get(key(x, z)) || []) {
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
        best = { height: l.y - 0.12, weight, lot: l };
    }
    if(best)best.lot=resolve(best.lot);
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
    get lots(){return manifest.districtLots||lots;},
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
    localLots(x,z){
      const local=grid.get(key(x,z))||[];
      for(let i=0;i<local.length;i++)local[i]=resolve(local[i]);
      return local;
    },
  };
}
