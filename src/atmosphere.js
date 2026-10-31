import * as THREE from 'three';

/** Analytic height-weighted air extinction shared by all standard scene materials. */
export function installHeightFog(){
  if(THREE.ShaderChunk.fog_pars_vertex.includes('varying vec3 vAtmosphereWorld;'))return;
  THREE.ShaderChunk.fog_pars_vertex+= '\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;\n#endif\n';
  THREE.ShaderChunk.fog_vertex+= `
#ifdef USE_FOG
  // mvPosition also exists for sprites and already includes instance transforms.
  // Undo the rigid view rotation without an inverse matrix per vertex.
  vAtmosphereWorld=cameraPosition+vec3(dot(viewMatrix[0].xyz,mvPosition.xyz),dot(viewMatrix[1].xyz,mvPosition.xyz),dot(viewMatrix[2].xyz,mvPosition.xyz));
#endif
`;
  THREE.ShaderChunk.fog_pars_fragment+='\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;\n#endif\n';
  THREE.ShaderChunk.fog_fragment=`
#ifdef USE_FOG
  #ifdef FOG_EXP2
    // One continuous optical-depth integral for ground, foliage and summits.
    // The previous short-range squared fog plus a second mountain curve made
    // foothills turn opaque white while their peaks remained dark.
    float rayLength=length(vAtmosphereWorld-cameraPosition);
    float heightDelta=clamp((vAtmosphereWorld.y-cameraPosition.y)/350.,-2.,32.);
    float heightIntegral=abs(heightDelta)<.001?1.:(1.-exp(-heightDelta))/heightDelta;
    float airDepth=rayLength*fogDensity*(.55+.45*heightIntegral);
    // A soft local mist bank makes the streaming boundary optically opaque.
    // It begins beyond the readable driving corridor, without a visible wall.
    airDepth+=smoothstep(140.,250.,rayLength)*3.6;
    float fogFactor=1.-exp(-airDepth);
  #else
    float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
  #endif
  // Warmer low-lying mist and a cooler distant veil share the weather's
  // continuously changing base colour; height affects density as before.
  float distanceHaze=smoothstep(300.,6000.,length(vAtmosphereWorld-cameraPosition));
  float valleyHaze=1.-smoothstep(8.,90.,vAtmosphereWorld.y);
  vec3 coolHaze=fogColor*vec3(.96,.985,1.);
  vec3 lowHaze=fogColor*vec3(.985,1.,.985);
  vec3 atmosphericFog=mix(fogColor,coolHaze,distanceHaze);
  atmosphericFog=mix(atmosphericFog,lowHaze,valleyHaze*.22);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,atmosphericFog,fogFactor);
#endif
`;
}
