import Alea from 'alea';

const clamp01 = value => Math.min(1, Math.max(0, value));
const fade = value => value * value * value * (value * (value * 6 - 15) + 10);
const smoothRange = (a, b, value) => fade(clamp01((value - a) / (b - a)));

// Saturated ground outlasts individual showers in this permanently damp world.
// Rain may pause; roads, soil and foliage must not evaporate back to a dry biome.
export const WET_CLIMATE = Object.freeze({ minimum: .78, initial: .86 });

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
  return clamp01(Math.max(base,.22+wet*.52)+wet*gust*.22);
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
    sample(z, seconds, altitude = 16) {
      if (![z, seconds, altitude].every(Number.isFinite)) throw new RangeError('Climate coordinates must be finite.');
      // Fronts drift through the world as well as changing along the route. Each
      // layer uses its own seeded stream, avoiding synchronised rain/fog cycles.
      const front = field('front-local', z / 1250 + seconds / 7200) * .64
        + field('front-regional', z / 4200 - seconds / 18000) * .36
        + field('front-time', seconds / 820) * .24;
      const weather = .06 + smoothRange(-.38, .55, front) * .86;
      const moisture = clamp01(.51 + field('mist-valleys', z / 850 - seconds / 11000) * .34
        + field('mist-time', seconds / 1100) * .14);
      const wetness = clamp01(WET_CLIMATE.minimum + moisture * .14 + weather * .06);
      const valley = 1 - smoothRange(4, 36, altitude);
      const mist = clamp01(.66 + moisture * .23 + valley * .07 + weather * .05);
      const cloudCover = clamp01(.90 + weather * .06 + .04 * (field('cloud-depth', z / 1800 + seconds / 9300) * .5 + .5));
      const warmth = 0; // Perpetual overcast: fronts vary, clear/sunny breaks do not.
      const mood = clamp01(.34 + cloudCover * .40 + mist * .20 + weather * .10 - warmth * .16);
      const wind = clamp01(.20 + weather * .32 + .20 * (field('wind', z / 900 + seconds / 2200) * .5 + .5));
      return { weatherAmount: weather, wetness, cloudCover, mist, warmth, mood, wind };
    },
    get cacheSize() { return cache.size; },
  };
}
