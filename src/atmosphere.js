import * as THREE from 'three';

// A plain vector-shaped object deliberately retains its shared identity when
// Three clones material uniforms. Every material sees the same drifting air.
const drift={value:{x:0,y:0}};
export function updateHeightFog(seconds){
  if(!Number.isFinite(seconds))return;
  drift.value.x=seconds*1.3;drift.value.y=seconds*.45;
}

/** One continuous height-fog field for terrain, native trees and impostors.
 * Streaming visibility is a separate coverage fade, never extra white fog. */
export function installHeightFog(){
  if(THREE.ShaderChunk.fog_pars_vertex.includes('varying vec3 vAtmosphereWorld;'))return;
  THREE.UniformsLib.fog.atmosphereDrift=drift;
  for(const shader of Object.values(THREE.ShaderLib))if(shader.uniforms.fogColor)shader.uniforms.atmosphereDrift=drift;
  THREE.ShaderChunk.fog_pars_vertex+='\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;\n#endif\n';
  THREE.ShaderChunk.fog_vertex+=`
#ifdef USE_FOG
  // Also valid for sprites and instances: undo the rigid view rotation.
  vAtmosphereWorld=cameraPosition+vec3(dot(viewMatrix[0].xyz,mvPosition.xyz),dot(viewMatrix[1].xyz,mvPosition.xyz),dot(viewMatrix[2].xyz,mvPosition.xyz));
#endif
`;
  THREE.ShaderChunk.fog_pars_fragment+='\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;uniform vec2 atmosphereDrift;\n#endif\n';
  THREE.ShaderChunk.fog_fragment=`
#ifdef USE_FOG
  float airRange=length(vAtmosphereWorld-cameraPosition);
  #ifdef FOG_EXP2
    // Integrate exponential density along the sightline. Low valleys retain
    // mist; a ray towards a high ridge spends less distance in the dense layer.
    // Absolute world height avoids a fog plane attached to the camera.
    float h0=clamp((cameraPosition.y-70.)/80.,-2.,60.);
    float h1=clamp((vAtmosphereWorld.y-70.)/80.,-2.,60.);
    float heightDelta=h1-h0;
    float heightIntegral=abs(heightDelta)<.001?exp(-.5*(h0+h1)):(exp(-h0)-exp(-h1))/heightDelta;
    vec2 airMid=(cameraPosition.xz+vAtmosphereWorld.xz)*.5-atmosphereDrift;
    // Slow wind advection uses the same two sine samples as the static mist.
    // The smaller bank gives gradual movement without another texture or pass.
    float bank=1.+.22*sin(airMid.x*.0023+airMid.y*.0011)+.14*sin(airMid.y*.0085+airMid.x*.004);
    float opticalDepth=airRange*(fogDensity*.39*heightIntegral*bank+.000039);
    float fogFactor=1.-exp(-opticalDepth);
  #else
    float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
  #endif
  float distanceHaze=1.-exp(-airRange/8000.);
  vec3 atmosphericFog=fogColor*mix(vec3(1.),vec3(.98,1.02,1.06),distanceHaze);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,atmosphericFog,clamp(fogFactor,0.,1.));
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
