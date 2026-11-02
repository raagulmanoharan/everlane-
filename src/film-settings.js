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
    mood, mist, warmth, contrast:1.045+mood*.03, halation:.012+night*.008, chromatic:.08,
    saturation: .96 - mood * .06,
    exposure: 1, // Exposure is calibrated once by the renderer's AgX output.
    bloomStrength: .12 + mist * .055 + night*.045,
    bloomRadius: .38 + mist * .10,
    bloomThreshold: 1.15,
    grain: .0025 + mood * .001,
    vignette: .04 + mood * .02,
  };
}

