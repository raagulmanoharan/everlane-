// Native implementation of the player-centred horizontal-distance idea in
// red-reddington's XZFog: https://discourse.threejs.org/t/87619
// The forum's WebGL patcher is not copied. Keep existing volumetric depth,
// height and lighting; reserve a small part of its extinction for stable XZ air.
// Keep a stable veil on elevated facades/trees while the remaining optical
// depth belongs to moving, height-dependent wisps. No clear bubble or fog wall.
export const XZ_FOG_PROFILE=Object.freeze({share:.26,range:310,densityScale:1.45,hazeFloor:.000038,hazeWeather:.0018});

// CPU reference for diagnostic readback/continuity checks, not frame work.
export function xzFogReference(point,anchor,density){
 const range=Math.hypot(point.x-anchor.x,point.z-anchor.z),rho=Math.max(0,density);
 const span=-XZ_FOG_PROFILE.range*Math.expm1(-range/XZ_FOG_PROFILE.range);
 return {range,bodyTransmission:Math.exp(-span*rho*XZ_FOG_PROFILE.densityScale*XZ_FOG_PROFILE.share),hazeTransmission:Math.exp(-range*(XZ_FOG_PROFILE.hazeFloor+rho*XZ_FOG_PROFILE.hazeWeather))};
}
