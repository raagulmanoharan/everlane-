import * as THREE from 'three';

/** Shared, world-anchored wear for otherwise featureless standard materials.
 * Existing bark/leaf/sign/glass textures retain their own authored detail. */
export function installMaterialPatina(){
 if(THREE.ShaderChunk.fog_pars_fragment.includes('patinaNoise'))return;
 THREE.ShaderChunk.fog_pars_fragment+=`
#ifdef USE_FOG
float patinaHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float patinaNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(patinaHash(i),patinaHash(i+vec2(1.,0.)),f.x),mix(patinaHash(i+vec2(0.,1.)),patinaHash(i+1.),f.x),f.y);}
#endif
`;
 THREE.ShaderChunk.color_fragment+=`
#if defined(USE_FOG) && !defined(USE_MAP)
 vec2 wearP=vAtmosphereWorld.xz+vAtmosphereWorld.y*vec2(.37,.61);
 float wearMacro=patinaNoise(wearP*.42),wearFine=patinaNoise(wearP*7.3);
 float wearAA=1.-smoothstep(.04,.3,max(length(dFdx(wearP)),length(dFdy(wearP))));
 diffuseColor.rgb*=.92+.10*wearMacro+(wearFine-.5)*.07*wearAA;
#endif
`;
 THREE.ShaderChunk.roughnessmap_fragment+=`
#if defined(USE_FOG) && !defined(USE_ROUGHNESSMAP)
 roughnessFactor=clamp(roughnessFactor+(patinaNoise(vAtmosphereWorld.xz*.8+vAtmosphereWorld.y*.33)-.5)*.07,.04,1.);
#endif
`;
}
