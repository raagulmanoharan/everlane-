import * as THREE from 'three';

const bounded = (value, fallback = 0) => Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0, 1) : fallback;
/** Pure target calculation; the runtime smooths these values before rendering. */
export function deriveFilmSettings(weather = {}) {
  const wet = bounded(weather.weatherAmount, .35);
  const mood = bounded(weather.mood, .4 + wet * .45);
  const mist = bounded(weather.mist, wet * .5);
  const warmth = bounded(weather.warmth, .2);
  const night = 1-bounded(weather.daylight,1);
  return {
    mood, mist, warmth, contrast:1.10+mood*.10, halation:.065+night*.035, chromatic:.85+mood*.4,
    saturation: .76 - mood * .22,
    exposure: .97 - mood * .055,
    bloomStrength: (.22 + mist * .27 + mood * .035 + night*.17),
    bloomRadius: .48 + mist * .17 + night*.10,
    bloomThreshold: 1.04,
    grain: .017 + mood * .006,
    vignette: .13 + mood * .09,
  };
}

