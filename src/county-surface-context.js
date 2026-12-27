import {arrivalPanels,arrivalGap,arrivalSurface} from './site-arrivals.js';
import {reachClearance} from './west-reach.js';
import {roadSiteInBucket} from './road-site-anchors.js';
import { districtRegion } from './county-districts.js';
import { countySnowPotential } from './climate.js';
import {createOrderedBoundsIndex} from './ordered-bounds-index.js';

// One spatial contract for terrain, plant clearance and material masks. The
// atlas owns geography; this object only caches short nearby segment lists.
// In particular, a bridge's X/Z footprint is not a ground-level road.
export const COUNTY_SURFACE_BUDGET = Object.freeze({
  cellSize: 64, radius: 64, buckets: 192, supportBuckets: 96, indexBytes:2*1024*1024,
});
export const ROAD_SURFACE = Object.freeze({ none: 0, asphalt: 1, gravel: 2, dirt: 3, concrete: 4 });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const surfaceOf = road => road?.surface || 'asphalt';
const codeOf = surface => ROAD_SURFACE[surface] || ROAD_SURFACE.asphalt;

/** Plant height means the full root-to-crown envelope, not camera height. */
export function roadIntersectsVegetation(road, groundY, height = 1, clearance = .35) {
  if (road.structure !== 'deck') return true;
  const top = road.surfaceY ?? road.y + .055;
  const bottom = road.underY ?? top - (road.deckThickness ?? 1.2);
  return groundY <= top + clearance && groundY + height >= bottom - clearance;
}

function boxDistance(x, z, p) {
  const c = Math.cos(p.rotationY || 0), s = Math.sin(p.rotationY || 0);
  const dx = x - p.x, dz = z - p.z;
  const u = Math.abs(c * dx - s * dz) - p.halfExtents[0] - .3;
  const v = Math.abs(s * dx + c * dz) - p.halfExtents[2] - .3;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0);
}

export function createCountySurfaceContext(county, {
  groundAt = (x, z) => county.grade?.(x, z, county.terrainAt(x, z)) ?? county.terrainAt(x, z),
  trunkSurfaceAt = null,
  trunkBridgeAt = z => county.manifest.bridges?.find(b => z >= b.start && z <= b.end),
} = {}) {
  const buckets = new Map(), supports = new Map();
  let indexBytes=0;
  const metrics = { bucketBuilds: 0, supportBuilds: 0, maxSegments: 0, queries: 0 };
  const { cellSize, radius } = COUNTY_SURFACE_BUDGET;
  function remember(cache, key, value, maximum) {
    const added=cache===buckets?(value.index?.bytes||0):0;
    while(cache.size&&(cache.size>=maximum||cache===buckets&&indexBytes+added>COUNTY_SURFACE_BUDGET.indexBytes)){
      const oldest=cache.keys().next().value;
      if(cache===buckets)indexBytes-=cache.get(oldest).index?.bytes||0;
      cache.delete(oldest);
    }
    indexBytes+=added;
    cache.set(key, value); return value;
  }
  function segment(q) {
    if (county.points && !q.centers && Number.isInteger(q.index)) {
      const a = q.index * 8, b = a + 8, p = county.points;
      return { id: q.id, index: q.index, road: q.road,
        ax: p[a], az: p[a + 2], bx: p[b], bz: p[b + 2], ay: p[a + 1], by: p[b + 1],
        fromS: p[a + 3], toS: p[b + 3], width: q.width,
        structure: q.structure, apron: !!(p[a + 6] & 32), surface: surfaceOf(q.road) };
    }
    // Pure CPU tests and older atlas readers can supply existing road cells.
    const a = q.centers?.[0], b = q.centers?.[1];
    if (!a || !b) return null;
    return { id: q.edge || q.id, index: q.index, road: q.road,
      ax: a[0], az: a[2], bx: b[0], bz: b[2], ay: a[1] - .055, by: b[1] - .055,
      fromS: q.fromS || 0, toS: q.toS || Math.hypot(b[0]-a[0],b[2]-a[2]),
      width: q.width, structure: q.structure, apron: !!q.pavementCuts, surface: surfaceOf(q) };
  }
  function bucket(x, z) {
    const ix = Math.floor(x / cellSize), iz = Math.floor(z / cellSize), key = `${ix},${iz}`;
    if (buckets.has(key)) return buckets.get(key);
    const cx = (ix + .5) * cellSize, cz = (iz + .5) * cellSize;
    const reach = radius + cellSize * Math.SQRT1_2 + 2;
    const list = county.surfacesNear ? county.surfacesNear(cx, cz, reach) : county.cellsNear(cx, cz, reach);
    const records = list.map(segment).filter(Boolean);
    for(const r of records){
      r.dx=r.bx-r.ax;r.dz=r.bz-r.az;r.length2=r.dx*r.dx+r.dz*r.dz;
      r.minX=Math.min(r.ax,r.bx);r.maxX=Math.max(r.ax,r.bx);r.minZ=Math.min(r.az,r.bz);r.maxZ=Math.max(r.az,r.bz);
    }
    metrics.bucketBuilds++; metrics.maxSegments = Math.max(metrics.maxSegments, records.length);
    const index=records.length>16&&records.length*44<=COUNTY_SURFACE_BUDGET.indexBytes?createOrderedBoundsIndex(records,r=>[r.minX-r.width/2,r.maxX+r.width/2,r.minZ-r.width/2,r.maxZ+r.width/2]):null;
    const arrivals=arrivalPanels(county,cx,cz)||arrivalPanels(county,cx-32,cz)||arrivalPanels(county,cx,cz-32)||arrivalPanels(county,cx-32,cz-32);
    const site=county.manifest?.peninsula && roadSiteInBucket(cx,cz,cellSize/2);
    return remember(buckets, key, { records, index, site, arrivals, apron: records.some(r => r.apron), deck:records.some(r=>r.structure==='deck') }, COUNTY_SURFACE_BUDGET.buckets);
  }
  function supportList(x, z) {
    if (!county.supportsNear) return [];
    const ix = Math.floor(x / cellSize), iz = Math.floor(z / cellSize), key = `${ix},${iz}`;
    if (supports.has(key)) return supports.get(key);
    const result = county.supportsNear((ix + .5) * cellSize, (iz + .5) * cellSize, cellSize * .8, groundAt);
    metrics.supportBuilds++;
    return remember(supports, key, result, COUNTY_SURFACE_BUDGET.supportBuckets);
  }
  function trunk(x, z) {
    if (!county.trunkAt || county.trunkActive && !county.trunkActive(z)) return null;
    const p = county.trunkAt(z), dx = (county.trunkAt(z + 2).x - county.trunkAt(z - 2).x) / 4;
    const run = Math.hypot(dx, 1), tx = dx / run, tz = 1 / run;
    const lateral = (x - p.x) / run;
    const bridge = trunkBridgeAt(z), structure = bridge ? 'deck' : 'ground';
    const surfaceY = trunkSurfaceAt ? trunkSurfaceAt(x, z) : p.y + .055;
    return { id: 'trunk', edge: 'trunk', x: p.x, z, worldX: p.x, worldZ: z,
      y: p.y, surfaceY, underY: surfaceY - 1.2, width: p.halfWidth * 2,
      distance: Math.abs(lateral), lateral, s: z, tx, tz, structure,
      road: { id: 'trunk', kind: 'highway', surface: 'asphalt' } };
  }
  function decorate(q, x, z) {
    const lateral = q.lateral ?? q.cross ?? ((x - q.worldX) * q.tz - (z - q.worldZ) * q.tx);
    const surface = q.surface??surfaceOf(q.road || q), halfWidth = q.width / 2;
    return { ...q, lateral, cross: lateral, along: q.s,
      tangent: [q.tx, q.tz], halfWidth, edgeDistance: q.distance - halfWidth,
      surface, surfaceCode: codeOf(surface), reflective: surface === 'asphalt' || surface === 'concrete' };
  }
  function climateAt(x, z, altitude) {
    const district = county.districts?.at?.(x, z) || null;
    const base = county.regionAt?.(z) || { type: 'countryside', weights: { countryside: 1, mountain: 0, village: 0 } };
    const region = districtRegion(base, district);
    return { district, region, biome: region.biome || region.type,
      snowPotential: countySnowPotential(altitude, district), climate: 'wet-county' };
  }
  function sample(x, z, { y, radius: search = radius, ground = false } = {}) {
    if (![x,z].every(Number.isFinite)) throw new RangeError('Surface coordinates must be finite.');
    metrics.queries++;
    const nearby = county.surfacesNear ? county.surfacesNear(x, z, Math.min(radius, Math.max(1, search)))
      : [county.nearest?.(x,z,{radius:search}), county.nearest?.(x,z,{radius:search,ground:true})].filter(Boolean);
    const inside = county.candidates?.(x,z) || [];
    const candidates = new Map();
    for (const q of nearby) candidates.set(q.index ?? q.id, { q, inside: q.distance <= q.width / 2 });
    // Atlas candidates include a small wheel/contact tolerance outside the
    // ribbon. A shader must not paint that tolerance onto adjacent wet soil.
    // Exact apron hits are projected onto the apron with distance zero.
    for (const q of inside) candidates.set(q.index ?? q.id, { q, inside: q.distance <= q.width / 2 + .01 });
    const access=arrivalSurface({county},x,z);
    if(access)candidates.set('arrival',{q:access,inside:true});
    const highway = trunk(x,z);
    if (highway && highway.distance < search) candidates.set('trunk', {q:highway,inside:highway.distance<=highway.width/2});
    let best = null, score = Infinity;
    for (const c of candidates.values()) {
      if (ground && c.q.structure === 'deck') continue;
      // Surface membership precedes proximity. At a crossing, world Y then
      // selects the actual ground road or elevated deck rather than whichever
      // segment happened to be inserted first in the atlas index.
      const vertical = Number.isFinite(y) ? Math.abs(y-c.q.surfaceY) : c.q.structure === 'deck' ? 2 : 0;
      const cost = (c.inside ? 0 : 1000) + vertical * 4 + c.q.distance;
      if (cost < score) { score = cost; best = c; }
    }
    const road = best ? decorate(best.q,x,z) : null;
    const groundY = groundAt(x,z), climate = climateAt(x,z,Number.isFinite(y)?y:groundY);
    return { ...climate, groundY, road, onRoad: !!best?.inside,
      onSurface: !!best?.inside && (!Number.isFinite(y) || Math.abs(y-road.surfaceY)<.35) };
  }
  function clearance(x, z, { height = 1, groundY, margin = 0, includeSupports = true } = {}) {
    if(reachClearance(x,z,margin))return -1;
    const b = bucket(x,z);
    let result = Infinity, base = groundY;const range={padding:radius+1e-8};
    const consider=r=>{
      // The immutable segment's envelope supplies a lower bound. Only compute
      // a projection when it could improve the best actual clearance so far.
      const reach=r.width/2+Math.min(result,radius)+1e-8;
      if(reach<0||x<r.minX-reach||x>r.maxX+reach||z<r.minZ-reach||z>r.maxZ+reach)return;
      const {dx,dz,length2}=r;
      const t = clamp(((x-r.ax)*dx+(z-r.az)*dz)/(length2||1));
      const distance = Math.hypot(x-r.ax-dx*t,z-r.az-dz*t)-r.width/2;
      if (distance >= result || distance > radius) return;
      if (r.structure === 'deck') {
        const top = mix(r.ay,r.by,t)+.055;
        base ??= groundAt(x,z);
        if (base>top+.35 || base+height<top-1.2-.35) return;
      }
      result = distance;
      range.padding=Math.min(result,radius)+1e-8;
    };
    if(b.index)b.index.visit(x,z,range,consider);else for(const r of b.records)consider(r);
    // Most county plants are kilometres from the historic trunk. Avoid making
    // a projected trunk object (and three height lookups) for every such blade.
    if(county.trunkAt && (!county.trunkActive || county.trunkActive(z))){
      const route=county.trunkAt(z);
      if(Math.abs(x-route.x)<route.halfWidth+radius){
        const highway=trunk(x,z);
        if(highway.structure==='deck')base??=groundAt(x,z);
        if(roadIntersectsVegetation(highway,base??0,height))result=Math.min(result,highway.distance-highway.width/2);
      }
    }
    // Junction apron corners extend outside the centreline ribbon. This query
    // is only needed in buckets containing an apron, never every grass blade.
    if (b.apron && result > -margin && result < 26)
      for (const q of county.candidates?.(x,z) || []){
        if(q.structure==='deck')base??=groundAt(x,z);
        if (roadIntersectsVegetation(q,base??0,height)) result = Math.min(result,-.1);
      }
    if(b.arrivals){
      const list=arrivalPanels(county,x,z);
      if(list)result=Math.min(result,arrivalGap(list,x,z)-.6);
    }
    if (includeSupports && b.deck)
      for (const p of supportList(x,z)) result = Math.min(result,boxDistance(x,z,p));
    if (includeSupports && b.site && height>b.site.minHeight)
      result = Math.min(result,boxDistance(x,z,b.site));
    return result-margin;
  }
  return { sample, climateAt, clearance,
    excludes: (x,z,options={}) => clearance(x,z,options)<=0,
    // Consumers making GPU material masks may request local cells, but cannot
    // accidentally scan the full county or grow a render-distance cache.
    window: (x,z,{radius:reach=128}={}) => county.cellsNear(x,z,Math.min(256,Math.max(16,reach))),
    clear() { buckets.clear(); supports.clear(); indexBytes=0; },
    get state() { return { ...metrics, buckets:buckets.size, supportBuckets:supports.size, maximumBuckets:COUNTY_SURFACE_BUDGET.buckets,indexBytes,maximumIndexBytes:COUNTY_SURFACE_BUDGET.indexBytes }; },
  };
}
