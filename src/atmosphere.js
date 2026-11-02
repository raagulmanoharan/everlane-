import * as THREE from 'three';

// A plain vector-shaped object deliberately retains its shared identity when
// Three clones material uniforms. Every material sees the same drifting air.
const drift={value:{x:0,y:0}};
const surfaceMist={value:{x:1,y:4.5,z:0}};
export function setSurfaceFogEnabled(enabled){surfaceMist.value.x=enabled?1:0;}
export function setFogGroundHeight(height){if(Number.isFinite(height))surfaceMist.value.z=height;}
export function updateHeightFog(seconds){
  if(!Number.isFinite(seconds))return;
  // Metres per second, with continuous gusts rather than a changing speed
  // multiplied by elapsed time (which would jump the entire fog field).
  drift.value.x=seconds*2.1+4*Math.sin(seconds*.065);
  drift.value.y=seconds*.65+2*Math.sin(seconds*.043);
}

/** One continuous height-fog field for terrain, native trees and impostors.
 * Streaming visibility is a separate coverage fade, never extra white fog. */
export function installHeightFog(){
  if(THREE.ShaderChunk.fog_pars_vertex.includes('varying vec3 vAtmosphereWorld;'))return;
  THREE.UniformsLib.fog.atmosphereDrift=drift;THREE.UniformsLib.fog.surfaceMist=surfaceMist;
  for(const shader of Object.values(THREE.ShaderLib))if(shader.uniforms.fogColor){shader.uniforms.atmosphereDrift=drift;shader.uniforms.surfaceMist=surfaceMist;}
  THREE.ShaderChunk.fog_pars_vertex+='\n#ifdef USE_FOG\nvarying vec3 vAtmosphereWorld;varying float vAtmosphereGround;\n#endif\n';
  THREE.ShaderChunk.fog_vertex+=`
#ifdef USE_FOG
  // Also valid for sprites and instances: undo the rigid view rotation.
  vAtmosphereWorld=cameraPosition+vec3(dot(viewMatrix[0].xyz,mvPosition.xyz),dot(viewMatrix[1].xyz,mvPosition.xyz),dot(viewMatrix[2].xyz,mvPosition.xyz));
  vAtmosphereGround=0.;
  #if defined(SURFACE_FOG_GROUND)
    vAtmosphereGround=vAtmosphereWorld.y;
  #elif defined(SURFACE_FOG_PLANT)
    #ifdef USE_BATCHING
      vAtmosphereGround=(modelMatrix*batchingMatrix[3]).y;
    #elif defined(USE_INSTANCING)
      vAtmosphereGround=(modelMatrix*instanceMatrix[3]).y;
    #else
      vAtmosphereGround=modelMatrix[3].y;
    #endif
  #elif defined(SURFACE_FOG_CARD)
    vAtmosphereGround=treeRoot.y;
  #endif
#endif
`;
  THREE.ShaderChunk.fog_pars_fragment+=`
#ifdef USE_FOG
varying vec3 vAtmosphereWorld;
varying float vAtmosphereGround;
uniform vec2 atmosphereDrift;
uniform vec3 surfaceMist;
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
    // Integrate just the local part of the sightline through dense valley air.
    // Its endpoint must use that same bounded distance: using the mountain's
    // full height here would make fog decrease along a receding uphill ray.
    float nearRange=airRange*smoothstep(12.,75.,airRange);
    float valleyRange=320.*(1.-exp(-nearRange/320.));
    float valleyEnd=mix(cameraPosition.y,vAtmosphereWorld.y,valleyRange/max(airRange,1.));
    float h0=clamp((cameraPosition.y-70.)/160.,-2.,60.);
    float h1=clamp((valleyEnd-70.)/160.,-2.,60.);
    float heightDelta=h1-h0;
    float heightIntegral=abs(heightDelta)<.001?exp(-.5*(h0+h1)):(exp(-h0)-exp(-h1))/heightDelta;
    vec2 airMid=mix(cameraPosition.xz,vAtmosphereWorld.xz,.5*valleyRange/max(airRange,1.))-atmosphereDrift;
    // The broad bank preserves the distant streaming veil. Smaller advected
    // wisps below provide readable motion without breathing the whole horizon.
    float bank=1.+.12*sin(airMid.x*.0023+airMid.y*.0011)+.06*sin(airMid.y*.0085+airMid.x*.004);
    // Local valley mist occupies a finite weather bank, not the entire ray
    // to a mountain kilometres away. Integrating dense ground fog over that
    // whole distance used to erase every ridge into the same opaque grey.
    float valleyDepth=valleyRange*fogDensity*.20*heightIntegral*bank;
    // A broad, softer rolloff still veils the independently dissolved detail
    // range, without a saturated wall at 250 m. Upper slopes emerge gradually.
    float visibilityRange=max(airRange-30.,0.)/185.;
    float horizonLayer=exp(-max(valleyEnd-cameraPosition.y,0.)/45.);
    valleyDepth+=1.65*(1.-exp(-visibilityRange*visibilityRange))*horizonLayer*bank;
    // Thin aerial haze accumulates over kilometres, separating middle ridges
    // from distant massifs instead of giving them identical extinction.
    float aerialDepth=airRange*(.000038+fogDensity*.0018);
    float opticalDepth=valleyDepth+aerialDepth;
    vec2 mistPosition=(vAtmosphereWorld.xz-atmosphereDrift)*vec2(.028,.018);
    float wisps=.7*mistNoise(mistPosition)+.3*mistNoise(mat2(.8,-.6,.6,.8)*mistPosition*2.13+17.3);
    float movingMist=smoothstep(.22,.78,wisps);
    // Soft banks cross the middle distance even while parked. They add to
    // the continuous valley veil; reuse the same field for low ground mist.
    opticalDepth+=movingMist*.66*smoothstep(18.,65.,airRange)*exp(-airRange/240.)*horizonLayer;
    #if defined(SURFACE_FOG_GROUND) || defined(SURFACE_FOG_PLANT) || defined(SURFACE_FOG_CARD)
      // Each end uses its own ground reference. Reusing the destination's
      // elevation at the camera created a bright horizontal stripe on cliffs
      // wherever their surface crossed camera height.
      float lowStart=max(cameraPosition.y-surfaceMist.z,1.)/surfaceMist.y;
      float lowEnd=max(vAtmosphereWorld.y-vAtmosphereGround,0.)/surfaceMist.y;
      float lowDelta=lowEnd-lowStart;
      float lowIntegral=abs(lowDelta)<.001?exp(-.5*(lowStart+lowEnd)):(exp(-lowStart)-exp(-lowEnd))/lowDelta;
      float lowBank=.25+1.1*movingMist;
      float lowPath=110.*(1.-exp(-airRange/110.));
      float lowNear=1.-exp(-pow(airRange/42.,2.));
      float lowDepth=lowPath*.014*lowIntegral*lowBank*lowNear;
      // Smooth saturation and overlap, with no fixed-distance cap or shelf.
      // Upper slopes and distant ridges keep the separate aerial haze above.
      opticalDepth+=.7*(1.-exp(-lowDepth/.7))*horizonLayer*exp(-airRange/650.)*surfaceMist.x;
    #endif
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
