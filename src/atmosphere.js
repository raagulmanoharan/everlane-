import * as THREE from 'three';

// A plain vector-shaped object deliberately retains its shared identity when
// Three clones material uniforms. Every material sees the same drifting air.
const drift={value:{x:0,y:0}};
const surfaceMist={value:{x:1,y:4.5,z:0}};
const volumeFogState={value:{x:0,y:1}};
export const atmosphereUniforms={clock:{value:0},daylight:{value:1},surfaceMist};
export function setAtmosphereDaylight(value){atmosphereUniforms.daylight.value=THREE.MathUtils.clamp(value,0,1);volumeFogState.value.y=atmosphereUniforms.daylight.value;}
export function setVolumetricFogActive(enabled){volumeFogState.value.x=enabled?1:0;}
export function setSurfaceFogEnabled(enabled){surfaceMist.value.x=enabled?1:0;}
export function setFogGroundHeight(height){if(Number.isFinite(height))surfaceMist.value.z=height;}
export function updateHeightFog(seconds){
  if(!Number.isFinite(seconds))return;
  atmosphereUniforms.clock.value=seconds;
  // Metres per second, with continuous gusts rather than a changing speed
  // multiplied by elapsed time (which would jump the entire fog field).
  drift.value.x=seconds*2.1+4*Math.sin(seconds*.065);
  drift.value.y=seconds*.65+2*Math.sin(seconds*.043);
}

/** One continuous height-fog field for terrain, native trees and impostors.
 * Streaming visibility is a separate coverage fade, never extra white fog. */
export function installHeightFog(){
  if(THREE.ShaderChunk.fog_pars_vertex.includes('varying vec3 vAtmosphereWorld;'))return;
  THREE.UniformsLib.fog.atmosphereDrift=drift;THREE.UniformsLib.fog.surfaceMist=surfaceMist;THREE.UniformsLib.fog.volumeFogState=volumeFogState;
  for(const shader of Object.values(THREE.ShaderLib))if(shader.uniforms.fogColor){shader.uniforms.atmosphereDrift=drift;shader.uniforms.surfaceMist=surfaceMist;shader.uniforms.volumeFogState=volumeFogState;}
  THREE.ShaderChunk.fog_pars_vertex+='\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;\n#endif\n';
  THREE.ShaderChunk.fog_vertex+=`
#ifdef USE_FOG
  // Also valid for sprites and instances: undo the rigid view rotation.
  vAtmosphereWorld=cameraPosition+vec3(dot(viewMatrix[0].xyz,mvPosition.xyz),dot(viewMatrix[1].xyz,mvPosition.xyz),dot(viewMatrix[2].xyz,mvPosition.xyz));

#endif
`;
  THREE.ShaderChunk.fog_pars_fragment+=`
#ifdef USE_FOG
varying vec3 vAtmosphereWorld;
uniform vec2 atmosphereDrift;
uniform vec3 surfaceMist;
uniform vec2 volumeFogState;
float mistHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float mistNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);
  // Quintic interpolation keeps both density and its slope continuous as
  // wind carries a bank across cell boundaries.
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mistHash(cell),mistHash(cell+vec2(1.,0.)),f.x),
             mix(mistHash(cell+vec2(0.,1.)),mistHash(cell+vec2(1.)),f.x),f.y);
}
#endif
`;
  THREE.ShaderChunk.fog_fragment=`
#ifdef USE_FOG
  float airRange=length(vAtmosphereWorld-cameraPosition);
  #ifdef FOG_EXP2
    float opticalDepth=airRange*(.000038+fogDensity*.0018);
    float localDepth=0.,localSkyAccess=0.;
    // Skip the analytical local integral entirely during volume rendering.
    if(volumeFogState.x<.5){
    // Cheap continuous fallback for mirrors/direct renders. The main view
    // integrates local air in VolumetricFogPass instead, never twice.
    float localRange=310.*(1.-exp(-airRange/310.));
    float endY=mix(cameraPosition.y,vAtmosphereWorld.y,localRange/max(airRange,.001));
    float h0=max(cameraPosition.y-surfaceMist.z,0.)/52.;
    float h1=max(endY-surfaceMist.z,0.)/52.;
    float delta=h1-h0;
    float integral=abs(delta)<.001?exp(-.5*(h0+h1)):(exp(-h0)-exp(-h1))/delta;
    vec2 mid=mix(cameraPosition.xz,vAtmosphereWorld.xz,.5*localRange/max(airRange,.001))-atmosphereDrift;
    float bank=.85+.3*mistNoise(mid*.005);
    float low=exp(-abs((cameraPosition.y+endY)*.5-surfaceMist.z-2.)/13.)*surfaceMist.x;
    localDepth=localRange*fogDensity*1.1*bank*(.78*integral+.22*low);
    localSkyAccess=smoothstep(2.,65.,(cameraPosition.y+endY)*.5-surfaceMist.z);
    }
    float fogFactor=1.-exp(-opticalDepth);
  #else
    float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
  #endif
  float distanceHaze=1.-exp(-airRange/8000.);
  // Shadowed valley air scatters less light than the far sky. Let its neutral
  // grey approach the sky colour over distance, rather than whitening all
  // silhouettes to a single colour as soon as they enter fog.
  vec3 atmosphericFog=fogColor*mix(vec3(.78),vec3(.98,1.02,1.06),distanceHaze);
  // High slopes sit in shadowed overcast, not sunlit horizon air. Terrain and
  // its trees share this smooth response, keeping distant peaks from becoming
  // pale cut-outs against the clouds without reducing valley extinction.
  float cloudShadow=1.-exp(-max(vAtmosphereWorld.y-cameraPosition.y-350.,0.)/1500.);
  atmosphericFog*=mix(1.,.56,cloudShadow);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,atmosphericFog,clamp(fogFactor,0.,1.));
  #ifdef FOG_EXP2
    // Mirrors use the same shadowed valley radiance as the main volume.
    // Keep kilometre-scale haze separate instead of brightening nearby air.
    vec3 localFog=fogColor*mix(mix(.68,.38,volumeFogState.y),.78,localSkyAccess);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,localFog,1.-exp(-localDepth));
  #endif
  #ifndef PERSISTENT_SCENERY
    // Dissolve only streamed details into the already fogged landscape. The
    // previous opacity wall made nearby trees brighter than their backdrop.
    float streamFade=smoothstep(150.,260.,airRange);
    float streamPixel=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(streamPixel<streamFade)discard;
  #endif
#endif
`;
}
