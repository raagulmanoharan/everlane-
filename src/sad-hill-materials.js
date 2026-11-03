// Shared unpainted track material. Edge breakup is an alpha-tested cut into
// the supported soil, never a second transparent road ribbon or painted stripe.
export function configureValleyTrack(material,wetness){
 material.defines={...material.defines,PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};
 material.onBeforeCompile=shader=>{
  shader.uniforms.trackWetness=wetness||{value:.8};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
 attribute vec2 trackDistance;varying vec2 vTrackDistance;varying vec2 vTrackWorld;`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
 vTrackDistance=trackDistance;vTrackWorld=(modelMatrix*vec4(position,1.)).xz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
 varying vec2 vTrackDistance;varying vec2 vTrackWorld;uniform float trackWetness;
 float trackHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float trackNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(trackHash(i),trackHash(i+vec2(1.,0.)),f.x),mix(trackHash(i+vec2(0.,1.)),trackHash(i+1.),f.x),f.y);}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
 float trackEdge=abs(vTrackDistance.x),ragged=.12+trackNoise(vTrackWorld*2.7)*.35+trackNoise(vTrackWorld*.37)*.24;
 if(trackEdge>vTrackDistance.y-ragged)discard;
 float trackLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(trackLuma)*vec3(1.02,1.01,.96),.82);
 float wheelRuts=(1.-smoothstep(.15,.40,abs(trackEdge-1.05)))*(.35+.65*trackNoise(vTrackWorld*.44));
 diffuseColor.rgb*=1.12-wheelRuts*.28-trackWetness*.10+trackNoise(vTrackWorld*.16)*.12;`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=clamp(.88-trackWetness*wheelRuts*.22,.62,.97);`);
 };material.customProgramCacheKey=()=> 'sad-hill-gravel-track-v1';
}
