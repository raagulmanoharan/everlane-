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
    mood, mist, warmth, contrast:1.08+mood*.08, halation:.045+night*.025, chromatic:.35+mood*.2,
    saturation: .86 - mood * .18,
    exposure: 1.02 - mood * .035,
    bloomStrength: (.18 + mist * .16 + mood * .025 + night*.10),
    bloomRadius: .42 + mist * .14 + night*.08,
    bloomThreshold: 1.04,
    grain: .010 + mood * .004,
    vignette: .13 + mood * .09,
  };
}

