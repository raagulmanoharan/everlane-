import Alea from 'alea';

const SPACING = 1450;
const JITTER = 220;
const ANCHOR_CACHE_LIMIT = 96;
const SAMPLE_CACHE_LIMIT = 512;
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const clamp01 = t => Math.max(0, Math.min(1, t));
const lerp = (a, b, t) => a + (b - a) * t;
const PROFILES={pasture:{relief:.45,woodland:0,conifers:.05,crags:0,grassland:1,tallGrass:0},wild_meadow:{relief:.60,woodland:0,conifers:.08,crags:0,grassland:1,tallGrass:1},meadow:{relief:.65,woodland:.45,conifers:.18,crags:0},forest:{relief:.85,woodland:1.2,conifers:.28,crags:.1},moor:{relief:1.1,woodland:.15,conifers:.6,crags:.3},alpine:{relief:1.25,woodland:.30,conifers:.94,crags:1},escarpment:{relief:1.05,woodland:.6,conifers:.75,crags:.75},village:{relief:.5,woodland:.3,conifers:.25,crags:0}};
const VILLAGE_NAMES = ['Low Fell', 'Bracken End', 'North Hollow', 'Greywater', 'Larch Cross', 'Ashcombe', 'Old Mere', 'Stonebridge', 'Briar Fold', 'Holloway', 'Moor End', 'Rook Hollow'];

export const REGION_LIMITS = Object.freeze({
  anchorSpacing: SPACING,
  anchorJitter: JITTER,
  minimumAnchorSeparation: SPACING - JITTER * 2,
  maximumAnchorSeparation: SPACING + JITTER * 2,
  minimumTransitionWidth: 300,
  maximumTransitionWidth: 750,
  anchorCacheLimit: ANCHOR_CACHE_LIMIT,
  sampleCacheLimit: SAMPLE_CACHE_LIMIT,
});

/**
 * Random-access place planning along the road, with long, varied cores and
 * C2-smooth edge blends. It describes scenery, never changes the safe route.
 * Coordinates and radii are metres. The ordinary drive advances toward -Z.
 */
export function createRegions(seed = 'evergreen') {
  const seedKey = String(seed), anchors = new Map(), samples = new Map(), boundaries = new Map(), cores = new Map(), villages = new Map();
  let activeInterval = null;
  const random = (channel, index) => Alea('everwild-places-v1', seedKey, channel, String(index))();

  function anchor(index) {
    if (!Number.isSafeInteger(index)) throw new RangeError('Region anchor index must be a safe integer.');
    if (anchors.has(index)) return anchors.get(index);
    const roll = random('kind', index);
    // The opening journey establishes the three environments promptly. Beyond
    // these anchors, independent choices can merge into longer natural regions.
    const type = index === 0 ? 'countryside' : index === -1 ? 'village' : index === -2 ? 'mountain'
      : roll < .43 ? 'countryside' : roll < .67 ? 'village' : 'mountain';
    const styles=type==='mountain'?['alpine','escarpment']:type==='village'?['village']:['meadow','forest','moor','pasture','wild_meadow'];
    const biome=styles[Math.floor(random('biome',index)*styles.length)],profile=PROFILES[biome];
    const v = random('vegetation', index), r = random('rock', index), o = random('openness', index);
    const name = type === 'village' ? VILLAGE_NAMES[Math.floor(random('name', index) * VILLAGE_NAMES.length)]
      : type === 'mountain' ? 'Mountain road' : 'Empty countryside';
    const item = Object.freeze({
      index, id: `${type}:${index}`, type, name, biome, ...profile,
      z: index * SPACING + (random('centre', index) * 2 - 1) * JITTER,
      seed: Math.floor(random('settlement-seed', index) * 4294967296) >>> 0,
      vegetation: type === 'countryside' ? .48 + v * .30 : type === 'village' ? .10 + v * .12 : .07 + v * .14,
      rockiness: type === 'mountain' ? .78 + r * .20 : type === 'village' ? .025 + r * .04 : .04 + r * .09,
      openness: type === 'countryside' ? .64 + o * .26 : type === 'mountain' ? .72 + o * .25 : .20 + o * .15,
      mountainSide: random('mountain-side', index) < .5 ? -1 : 1,
    });
    if (anchors.size >= ANCHOR_CACHE_LIMIT) anchors.delete(anchors.keys().next().value);
    anchors.set(index, item);
    return item;
  }

  /** Boundary between index and index + 1, independent of generation order. */
  function transition(index) {
    if (boundaries.has(index)) return boundaries.get(index);
    const a = anchor(index), b = anchor(index + 1);
    // A village approach needs a longer taper for the narrower local street.
    const village=a.type==='village'||b.type==='village';
    const width = village?700+random('transition-width',index)*50:300+random('transition-width', index)*300;
    const boundary = Object.freeze({ center: (a.z + b.z) * .5, width, start: (a.z + b.z - width) * .5,
      end: (a.z + b.z + width) * .5, leftIndex: index, rightIndex: index + 1 });
    if (boundaries.size >= ANCHOR_CACHE_LIMIT) boundaries.delete(boundaries.keys().next().value);
    boundaries.set(index, boundary);
    return boundary;
  }

  function sample(z) {
    if (!Number.isFinite(z)) throw new RangeError('Region coordinate must be finite.');
    if (samples.has(z)) return samples.get(z);
    let interval=activeInterval;
    if(!interval||z<interval.a.z||z>=interval.b.z){
      let index = Math.floor(z / SPACING);
      // Jitter is less than half the spacing, so these loops move at most once.
      while (anchor(index).z > z) index--;
      while (anchor(index + 1).z <= z) index++;
      interval={index,a:anchor(index),b:anchor(index+1),boundary:transition(index)};
      activeInterval=interval;
    }
    const {index,a,b,boundary}=interval;
    const t = fade(clamp01((z - boundary.start) / boundary.width));
    // A region core has identical immutable values at every coordinate. Reuse
    // those values instead of allocating a profile for every blade of grass.
    // Retain the interpolation endpoint as part of the key, including its
    // floating-point result, so revisits remain bit-for-bit deterministic.
    const coreIndex = t === 0 || t === 1 ? `${index}:${t}` : null;
    if (coreIndex !== null && cores.has(coreIndex)) return cores.get(coreIndex);
    const weights = { countryside: 0, village: 0, mountain: 0 };
    weights[a.type] += 1 - t; weights[b.type] += t;
    const dominant = t < .5 ? a : b;
    const value = Object.freeze({
      weights: Object.freeze(weights), type: dominant.type, name: dominant.name, regionId: dominant.id,
      biome: dominant.biome,grassland:lerp(a.grassland||0,b.grassland||0,t),tallGrass:lerp(a.tallGrass||0,b.tallGrass||0,t),
      relief:lerp(a.relief,b.relief,t),woodland:lerp(a.woodland,b.woodland,t),conifers:lerp(a.conifers,b.conifers,t),crags:lerp(a.crags,b.crags,t),
      vegetation: lerp(a.vegetation, b.vegetation, t),
      rockiness: lerp(a.rockiness, b.rockiness, t),
      openness: lerp(a.openness, b.openness, t),
      mountainSide: lerp(a.mountainSide, b.mountainSide, t),
    });
    if (coreIndex !== null) {
      if (cores.size >= ANCHOR_CACHE_LIMIT) cores.delete(cores.keys().next().value);
      cores.set(coreIndex, value);
    } else {
      if (samples.size >= SAMPLE_CACHE_LIMIT) samples.delete(samples.keys().next().value);
      samples.set(z, value);
    }
    return value;
  }

  function villageDescriptor(a) {
    const cached=villages.get(a.index);
    if(cached)return cached;
    // Keep all cottage lots inside the fully weighted village core, rather than
    // building across a countryside/mountain blending boundary.
    const before = transition(a.index - 1), after = transition(a.index);
    const clearCore = Math.min(a.z - before.end, after.start - a.z);
    const radius = Math.min(180 + random('village-radius', a.index) * 80, clearCore * .9);
    const village=Object.freeze({ id: a.id, index: a.index, z: a.z, radius, extent: radius * 2, seed: a.seed, name: a.name });
    if(villages.size>=ANCHOR_CACHE_LIMIT)villages.delete(villages.keys().next().value);
    villages.set(a.index,village);
    return village;
  }

  /** Returns clusters whose developed radius overlaps the requested interval. */
  function villageCentersNear(z, radius = 0) {
    if (!Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) throw new RangeError('Village query requires a finite position and nonnegative radius.');
    const found = [];
    const first = Math.floor((z - radius - 260 - JITTER) / SPACING);
    const last = Math.ceil((z + radius + 260 + JITTER) / SPACING);
    for (let index = first; index <= last; index++) {
      const a = anchor(index);
      if (a.type !== 'village') continue;
      const village = villageDescriptor(a);
      if (Math.abs(village.z - z) <= radius + village.radius) found.push(village);
    }
    return found;
  }

  return Object.freeze({
    sample, anchor, transition, villageCentersNear,
    get cacheSize() { return anchors.size; },
    get sampleCacheSize() { return samples.size; },
    get transitionCacheSize() { return boundaries.size; },
    get coreCacheSize() { return cores.size; },
    limits: REGION_LIMITS,
  });
}
