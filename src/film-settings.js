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
    // Separate wet foreground materials from the mist without lifting fog or
    // crushing night detail. Both refinements fade continuously with daylight.
    mood, mist, warmth, contrast:1.085+mood*.025+(1-night)*.045,
    occlusionStrength:.55+(1-night)*.10,
    halation:.012+night*.008, chromatic:.08,
    saturation: .96 - mood * (.022 + night*.038),
    exposure: 1, // Exposure is calibrated once by the renderer's AgX output.
    bloomStrength: .145 + mist*.027 + night*.057,
    bloomRadius: .31 + mist*.09 + night*.055,
    bloomThreshold: 1.15 - night*.125,
    grain: .0025 + mood * .001,
    vignette: .04 + mood * .02,
  };
}

