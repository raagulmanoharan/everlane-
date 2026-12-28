import Alea from 'alea';

const clamp01 = value => Math.min(1, Math.max(0, value));
const fade = value => value * value * value * (value * (value * 6 - 15) + 10);
const smoothRange = (a, b, value) => fade(clamp01((value - a) / (b - a)));

// Saturated ground outlasts individual showers in this permanently damp world.
// Rain may pause; roads, soil and foliage must not evaporate back to a dry biome.
export const WET_CLIMATE = Object.freeze({ minimum: .78, initial: .86 });

// County geography replaces the old "one season every four kilometres" rule.
// Snow belongs to high alpine ground; ordinary settlements, wet badlands and
// low forest roads keep their dark, saturated surfaces in every part of the map.
export const COUNTY_SNOWLINE = Object.freeze({ start: 900, full: 1450 });
export function countySnowPotential(altitude = 0, district = null) {
  if (!Number.isFinite(altitude)) throw new RangeError('Snow altitude must be finite.');
  const alpine = smoothRange(COUNTY_SNOWLINE.start, COUNTY_SNOWLINE.full, altitude);
  const temperate = ['city','village','desert','lakeside'].includes(district?.kind)
    ? clamp01(district.weight ?? 1) : 0;
  return alpine * (1 - temperate);
}

/** Continuous winter coverage across regional/season wrap boundaries. */
export function winterBlend(seasonPhase=0){
  const phase=((seasonPhase%4)+4)%4,distance=Math.min(Math.abs(phase-3.5),4-Math.abs(phase-3.5));
  const t=clamp01((distance-.25)/.75);
  return 1-t*t*(3-2*t);
}

/** Shared rain-driven gusts for foliage, precipitation, audio and airborne grit. */
export function weatherWind(base=0,rain=0,time=0){
  const wet=smoothRange(.35,.95,clamp01(rain));
  const gust=.5+.5*Math.sin(time*.24+Math.sin(time*.07)*1.7);
  // A dry squall rolls in and lets go even between rain cells. Two long
  // periods break the cycle without introducing high-frequency jitter.
  const swell=.5+.5*Math.sin(time*.56+1.8*Math.sin(time*.167));
  const squall=swell*swell*(.07+.043*Math.sin(time*.197))*(1+.75*smoothRange(.25,.65,base));
  return clamp01(Math.max(base,.22+wet*.52)+wet*gust*.22+(1-wet)*squall);
}

/** Smooth, random-access regional climate; bounded caching never affects values. */
export function createClimate(seed = 'evergreen') {
  const cache = new Map();
  function knot(channel, index) {
    const key = `${channel}:${index}`;
    if (cache.has(key)) return cache.get(key);
    const value = Alea('everwild-climate-v1', String(seed), channel, String(index))() * 2 - 1;
    if (cache.size >= 256) cache.delete(cache.keys().next().value);
    cache.set(key, value);
    return value;
  }
  function field(channel, coordinate) {
    const index = Math.floor(coordinate), t = fade(coordinate - index);
    return knot(channel, index) * (1 - t) + knot(channel, index + 1) * t;
  }
  return {
    sample(z, seconds, altitude = 16, x = 0) {
      if (![x, z, seconds, altitude].every(Number.isFinite)) throw new RangeError('Climate coordinates must be finite.');
      // Fronts drift through the world as well as changing along the route. Each
      // layer uses its own seeded stream, avoiding synchronised rain/fog cycles.
      const front = field('front-local', (z + x * .37) / 1250 + seconds / 7200) * .64
        + field('front-regional', (z - x * .61) / 4200 - seconds / 18000) * .36
        + field('front-time', seconds / 820) * .24;
      // Regional fronts can leave a parked player in the same rainless pocket
      // for hours. Smaller passing cells cross every district. Their centres,
      // duration and strength vary independently; smooth tails cross cell seams.
      const localTime=seconds+field('shower-region',(z+x*.43)/3800)*140;
      const cell=Math.floor(localTime/360);
      let shower=0;
      for(let i=cell-1;i<=cell+1;i++){
        const centre=(i+.5)*360+knot('shower-arrival',i)*64;
        const halfWidth=100+knot('shower-width',i)*24;
        const body=1-smoothRange(0,halfWidth,Math.abs(localTime-centre));
        shower=Math.max(shower,body*(.84+knot('shower-energy',i)*.07));
      }
      const weather = Math.max(.06 + smoothRange(-.38, .55, front) * .86,shower);
      const moisture = clamp01(.51 + field('mist-valleys', (z + x * .53) / 850 - seconds / 11000) * .34
        + field('mist-time', seconds / 1100) * .14);
      const wetness = clamp01(WET_CLIMATE.minimum + moisture * .14 + weather * .06);
      const valley = 1 - smoothRange(4, 36, altitude);
      const mist = clamp01(.66 + moisture * .23 + valley * .07 + weather * .05);
      const cloudCover = clamp01(.90 + weather * .06 + .04 * (field('cloud-depth', (z-x*.29) / 1800 + seconds / 9300) * .5 + .5));
      const warmth = 0; // Perpetual overcast: fronts vary, clear/sunny breaks do not.
      const mood = clamp01(.34 + cloudCover * .40 + mist * .20 + weather * .10 - warmth * .16);
      const wind = clamp01(.20 + weather * .32 + .20 * (field('wind', (z+x*.71) / 900 + seconds / 2200) * .5 + .5));
      return { weatherAmount: weather, wetness, cloudCover, mist, warmth, mood, wind };
    },
    get cacheSize() { return cache.size; },
  };
}
