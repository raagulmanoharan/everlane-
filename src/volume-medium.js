// CPU reference for extinction/segment-continuity tests, not per-frame work.
export function volumeTransmission(extinction, distance) {
  return Math.exp(-Math.max(0,extinction)*Math.max(0,distance));
}

// Metres along a view ray for extinction to drop to 1/e of its near value.
export const FOG_FALLOFF=310;
export const VOLUME_FOG_BUDGET=Object.freeze({steps:24,scale:.25,maxWidth:480,maxHeight:270,lights:6,range:900});
export function volumeResolution(width,height){
  const scale=Math.min(VOLUME_FOG_BUDGET.scale,VOLUME_FOG_BUDGET.maxWidth/Math.max(1,width),VOLUME_FOG_BUDGET.maxHeight/Math.max(1,height));
  return [Math.max(1,Math.ceil(width*scale)),Math.max(1,Math.ceil(height*scale))];
}
