import * as THREE from 'three';

/** Shared, world-anchored wear for otherwise featureless standard materials.
 * Existing bark/leaf/sign/glass textures retain their own authored detail. */
export function installMaterialPatina(){
 if(THREE.ShaderChunk.fog_pars_fragment.includes('patinaNoise'))return;
 THREE.ShaderChunk.fog_pars_fragment+=`
#ifdef USE_FOG
float patinaHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float patinaNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(patinaHash(i),patinaHash(i+vec2(1.,0.)),f.x),mix(patinaHash(i+vec2(0.,1.)),patinaHash(i+1.),f.x),f.y);}
// Blend all three planes so vertical walls receive the same metre-scale grain
// as horizontal props, without stretching or adding UVs to shared geometry.
float patinaGrain(vec3 p,vec3 weights){return dot(vec3(patinaNoise(p.yz),patinaNoise(p.zx),patinaNoise(p.xy)),weights);}
#endif
`;
 THREE.ShaderChunk.color_fragment+=`
#if defined(USE_FOG) && defined(STANDARD) && defined(OPAQUE) && !defined(USE_MAP) && !defined(MATERIAL_RELIEF)
 vec3 patinaFace=cross(dFdx(vAtmosphereWorld),dFdy(vAtmosphereWorld));
 vec3 patinaWeights=pow(abs(patinaFace)/max(length(patinaFace),1.e-10),vec3(4.));
 patinaWeights/=max(dot(patinaWeights,vec3(1.)),.0001);
 float patinaFootprint=max(length(dFdx(vAtmosphereWorld)),length(dFdy(vAtmosphereWorld)));
 float patinaAA=1.-smoothstep(.012,.065,patinaFootprint);
 float patinaAmount=smoothstep(.25,.7,roughness);
 float patinaGrit=patinaGrain(vAtmosphereWorld*38.,patinaWeights);
 vec2 wearP=vAtmosphereWorld.xz+vAtmosphereWorld.y*vec2(.37,.61);
 float wearMacro=patinaNoise(wearP*.42),wearFine=patinaNoise(wearP*7.3);
 float wearAA=1.-smoothstep(.04,.3,max(length(dFdx(wearP)),length(dFdy(wearP))));
 diffuseColor.rgb*=.92+.10*wearMacro+(wearFine-.5)*.09*wearAA+(patinaGrit-.5)*.16*patinaAA*patinaAmount;
#endif
`;
 THREE.ShaderChunk.roughnessmap_fragment+=`
#if defined(USE_FOG) && defined(STANDARD) && defined(OPAQUE) && !defined(USE_MAP) && !defined(MATERIAL_RELIEF) && !defined(USE_ROUGHNESSMAP)
 roughnessFactor=clamp(roughnessFactor+((wearFine-.5)*.16+(patinaGrit-.5)*.20*patinaAA)*patinaAmount,.04,1.);
#endif
`;
 THREE.ShaderChunk.normal_fragment_maps+=`
#if defined(USE_FOG) && defined(STANDARD) && defined(OPAQUE) && !defined(USE_MAP) && !defined(MATERIAL_RELIEF) && !defined(USE_NORMALMAP) && !defined(USE_BUMPMAP) && !defined(FLAT_SHADED)
 // Derivative bump in view space: sub-millimetre relief, fading before aliasing.
 float patinaHeight=(patinaGrit-.5)*.0008*patinaAA*patinaAmount;
 vec3 patinaDx=dFdx(-vViewPosition),patinaDy=dFdy(-vViewPosition);
 vec3 patinaR1=cross(patinaDy,normal),patinaR2=cross(normal,patinaDx);
 float patinaDet=dot(patinaDx,patinaR1);
 vec3 patinaNormal=abs(patinaDet)*normal-sign(patinaDet)*(dFdx(patinaHeight)*patinaR1+dFdy(patinaHeight)*patinaR2);
 if(dot(patinaNormal,patinaNormal)>1.e-12)normal=normalize(patinaNormal);
#endif
`;
}
