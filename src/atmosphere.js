import * as THREE from 'three';

/** One colour model, two visibility budgets: streamed detail and persistent land.
 * The horizon/forest reserve is always resident and must not inherit the opaque
 * 250 m streaming veil. Both profiles agree throughout the near driving space. */
export function installHeightFog(){
  if(THREE.ShaderChunk.fog_pars_vertex.includes('varying vec3 vAtmosphereWorld;'))return;
  THREE.ShaderChunk.fog_pars_vertex+='\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;\n#endif\n';
  THREE.ShaderChunk.fog_vertex+=`
#ifdef USE_FOG
  // Also valid for sprites and instances: undo the rigid view rotation.
  vAtmosphereWorld=cameraPosition+vec3(dot(viewMatrix[0].xyz,mvPosition.xyz),dot(viewMatrix[1].xyz,mvPosition.xyz),dot(viewMatrix[2].xyz,mvPosition.xyz));
#endif
`;
  THREE.ShaderChunk.fog_pars_fragment+='\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;\n#endif\n';
  THREE.ShaderChunk.fog_fragment=`
#ifdef USE_FOG
  float airRange=length(vAtmosphereWorld-cameraPosition);
  float rise=vAtmosphereWorld.y-cameraPosition.y;
  #ifdef FOG_EXP2
    float heightDelta=clamp(rise/180.,-2.,32.);
    float heightIntegral=abs(heightDelta)<.001?1.:(1.-exp(-heightDelta))/heightDelta;
    float localDepth=airRange*fogDensity*(.20+.80*heightIntegral);
    float detailDepth=localDepth+smoothstep(140.,250.,airRange)*3.6;
    // Long-range terrain has four existing ridge bands. Low valleys retain
    // mist while higher wooded shoulders show through it; no white base skirt.
    float valley=exp(-max(rise,0.)/240.);
    float landscapeDepth=min(airRange,140.)*fogDensity*(.20+.80*heightIntegral);
    landscapeDepth+=airRange*.000105*(.65+.35*valley);
    landscapeDepth+=smoothstep(180.,1100.,airRange)*valley*.48;
    float persistent=0.;
    #ifdef LANDSCAPE_FOG
      persistent=1.;
    #endif
    #ifdef FOREST_FOG
      // Keep the nearby EZ Tree / impostor handover identical. Only the
      // permanently resident distant canopy uses the landscape visibility.
      persistent=smoothstep(180.,560.,airRange);
    #endif
    float fogFactor=1.-exp(-mix(detailDepth,landscapeDepth,persistent));
  #else
    float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
  #endif
  float distanceHaze=smoothstep(500.,16000.,airRange);
  vec3 atmosphericFog=fogColor*mix(vec3(1.),vec3(1.04,1.12,1.20),distanceHaze);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,atmosphericFog,clamp(fogFactor,0.,1.));
#endif
`;
}
