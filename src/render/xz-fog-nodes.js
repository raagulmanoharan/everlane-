import {float,exp,max} from 'three/tsl';
import {XZ_FOG_PROFILE as profile} from '../xz-fog.js';

/** Evaluate after object/instance/world transforms. No material patching,
 * per-object updates, alpha fading or clear-radius/far-distance cutoff. */
export function xzFogLayer(position,anchor,density){
 const range=position.xz.sub(anchor).length(),rho=max(density,0);
 const span=float(1).sub(exp(range.negate().div(profile.range))).mul(profile.range);
 return {range,bodyTransmission:exp(span.mul(rho).mul(profile.densityScale*profile.share).negate()),hazeTransmission:exp(range.mul(rho.mul(profile.hazeWeather).add(profile.hazeFloor)).negate())};
}
