// WebGL2 adaptation of Three.js' MIT-licensed webgpu_volume_lighting example.
// Shared by the ground-air pass and the cached cloud volume. See
// docs/art-direction/VOLUMETRIC-ATMOSPHERE.md for source and integration notes.
export const volumeMediumGLSL = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D densityMap;
  uniform float clock;
  // The example multiplies three advected octaves. Sampling the same seeded
  // periodic volume keeps clouds and mist coherent without rebuilding textures.
  float volumeGrain(vec3 positionRay, vec3 scale) {
    vec3 wind=vec3(clock*.85,0.,clock*.27);
    vec3 q=(positionRay+wind)*scale;
    float a=texture(densityMap,q).r+.5;
    float b=texture(densityMap,q*.5+vec3(.31,.07,.73)).r+.5;
    float c=texture(densityMap,(positionRay+wind*1.7)*scale*.2+vec3(.17,.41,.23)).r+.5;
    return a*b*c;
  }
  float volumeTransmission(float extinction, float distance) {
    return exp(-max(extinction,0.)*max(distance,0.));
  }
  float volumePhase(float cosine,float anisotropy) {
    float g2=anisotropy*anisotropy;
    return (1.-g2)/pow(max(.04,1.+g2-2.*anisotropy*cosine),1.5);
  }
`;

// CPU reference for extinction/segment-continuity tests, not per-frame work.
export function volumeTransmission(extinction, distance) {
  return Math.exp(-Math.max(0,extinction)*Math.max(0,distance));
}

export const VOLUME_FOG_BUDGET=Object.freeze({steps:24,scale:.25,maxWidth:480,maxHeight:270,lights:6,range:900});
// Wisps modulate a persistent body of air. The former .53 floor exposed tall
// streaming scenery whenever a clear noise pocket crossed the driving view.
export const VOLUME_FOG_BANK=Object.freeze({floor:.80,variation:.45});
export function volumeResolution(width,height){
  const scale=Math.min(VOLUME_FOG_BUDGET.scale,VOLUME_FOG_BUDGET.maxWidth/Math.max(1,width),VOLUME_FOG_BUDGET.maxHeight/Math.max(1,height));
  return [Math.max(1,Math.ceil(width*scale)),Math.max(1,Math.ceil(height*scale))];
}
