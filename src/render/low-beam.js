import {MathUtils} from 'three';
import {mix,smoothstep} from 'three/tsl';

// Candela per fitted outer lens. The original reflector still fills the
// verge. Additional flux is concentrated just under the horizontal cutoff.
export const HEADLAMP_PROFILE=Object.freeze({
  range:155,coneAngle:.60,penumbra:.94,spillAngle:1.22,spillWeight:.045,
  reflectorIntensity:1750,peakIntensity:15000,lensIntensity:24,aimDrop:.012,
  throwAngle:.214,lowerEdge:-.095,cutoffStart:.003,cutoffEnd:.055,strayFraction:.008,extraShadowMaps:0
});
const p=HEADLAMP_PROFILE;
export const reflectorCos=Math.cos(p.coneAngle);
const inner=Math.cos(p.coneAngle*(1-p.penumbra)),outer=Math.cos(p.spillAngle);
const throwCos=Math.cos(p.throwAngle),fill=p.reflectorIntensity/p.peakIntensity;

// Both inputs refer to the unit ray travelling OUT of the lens. Measuring
// height along the lamp's own up vector keeps the cutoff banked with the car.
// Preserve a trace of stray light above it for signs and wet foliage.
export function dippedBeam(forward,up){
  const skirt=mix(smoothstep(reflectorCos,inner,forward),smoothstep(outer,inner,forward),p.spillWeight);
  const throwLobe=smoothstep(throwCos,inner,forward).mul(smoothstep(p.lowerEdge,-.015,up));
  const cutoff=mix(1,p.strayFraction,smoothstep(p.cutoffStart,p.cutoffEnd,up));
  return mix(throwLobe,skirt,fill).mul(cutoff);
}

// Offline photometry checks in the same coordinates as the material and fog.
export function headlampAngularResponse(forward,up=0){
  const skirt=MathUtils.lerp(MathUtils.smoothstep(forward,reflectorCos,inner),
    MathUtils.smoothstep(forward,outer,inner),p.spillWeight);
  const throwLobe=MathUtils.smoothstep(forward,throwCos,inner)*MathUtils.smoothstep(up,p.lowerEdge,-.015);
  const cutoff=MathUtils.lerp(1,p.strayFraction,MathUtils.smoothstep(up,p.cutoffStart,p.cutoffEnd));
  return MathUtils.lerp(throwLobe,skirt,fill)*cutoff;
}
