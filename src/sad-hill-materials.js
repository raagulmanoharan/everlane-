// Shared unpainted track material. Edge breakup is an alpha-tested cut into
// the supported soil, never a second transparent road ribbon or painted stripe.
export function configureValleyTrack(material,wetness,{dirt=false,soilMap=null,edgeMap=null}={}){
 material.defines={...material.defines,PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};
 material.defaultAttributeValues={...material.defaultAttributeValues,trackDistance:[0,1000]};
 material.onBeforeCompile=shader=>{
  shader.uniforms.trackWetness=wetness||{value:.8};
  shader.uniforms.trackSoil={value:edgeMap||soilMap||material.map};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
 attribute vec2 trackDistance;varying vec2 vTrackDistance;varying vec2 vTrackWorld;`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
 vTrackDistance=trackDistance;vTrackWorld=(modelMatrix*vec4(position,1.)).xz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
 varying vec2 vTrackDistance;varying vec2 vTrackWorld;uniform float trackWetness;uniform sampler2D trackSoil;
 float trackHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float trackNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(trackHash(i),trackHash(i+vec2(1.,0.)),f.x),mix(trackHash(i+vec2(0.,1.)),trackHash(i+1.),f.x),f.y);}
 vec3 trackSoilSample(vec2 uv){
  float k=trackNoise(uv*.071)*8.,i=floor(k),f=fract(k);
  vec2 dx=dFdx(uv),dy=dFdy(uv),a=sin(vec2(3.,7.)*i+vec2(1.,2.))*13.7,b=sin(vec2(3.,7.)*(i+1.)+vec2(1.,2.))*13.7;
  vec3 ca=textureGrad(trackSoil,uv+a,dx,dy).rgb,cb=textureGrad(trackSoil,uv+b,dx,dy).rgb;
  return mix(ca,cb,smoothstep(.16,.84,f-.08*dot(ca-cb,vec3(1.))));
 }`)
   .replace('#include <map_fragment>',`#include <map_fragment>
 float trackEdge=abs(vTrackDistance.x),halfTrack=vTrackDistance.y;
 float trackPatch=trackNoise(vTrackWorld*.16),marginNoise=trackNoise(vTrackWorld*.43+vec2(19.,7.));
 float marginPatch=smoothstep(.23,.77,trackPatch*.65+marginNoise*.35);
 float laneCentre=halfTrack>2.8?halfTrack*.5:0.;
 float rutWander=(trackNoise(vTrackWorld*.095)-.5)*.13;
 // Erosion stops outside the outer wheel rut, even on a narrow single track.
 // The shared route/physics width is unchanged; only loose edge grains recede.
 float erosionLimit=min(.58,max(.02,halfTrack-laneCentre-.82-rutWander-.34-.06));
 float ragged=min(erosionLimit,.04+marginPatch*erosionLimit*.82+trackNoise(vTrackWorld*1.1)*.12);
 if(trackEdge>vTrackDistance.y-ragged)discard;
 float trackLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(trackLuma)*vec3(1.07,1.03,.96),${dirt?'.25':'.58'});
 // Two wheel paths per usable lane, with small persistent lateral wander.
 // A wide two-way gravel route needs four tracks, not a dark central stripe.
 float rutDistance=abs(abs(trackEdge-laneCentre)-.82-rutWander);
 float wheelRuts=(1.-smoothstep(.13,.34,rutDistance))*(.56+.44*trackNoise(vTrackWorld*.31));
 float oldCenter=(1.-smoothstep(.22,.85,trackEdge))*smoothstep(.42,.72,trackNoise(vTrackWorld*.23));
 diffuseColor.rgb*=.90-wheelRuts*.27-trackWetness*.13+trackPatch*.24;
 // Remap the averaged noise before selecting margin width: averaging it
 // directly left an almost constant-width brown ribbon on a straight road.
 // Keep the existing two filtered reads, now for actual loose soil. Regional
 // ground finishes can replace the nominal gravel shoulder with earth/rock.
 // Raw neutral gravel also bypassed the material diffuse tint here, creating
 // a pale painted rim even though the surrounding surface was damp brown soil.
 float marginWidth=.40+marginPatch*1.25;
 float dampMargin=smoothstep(halfTrack-marginWidth,halfTrack-ragged,trackEdge);
 vec3 marginEarth=trackSoilSample(vTrackWorld*.5)*diffuse;
 float earthLuma=dot(marginEarth,vec3(.2126,.7152,.0722));
 marginEarth=mix(marginEarth,vec3(earthLuma)*vec3(1.03,1.,.94),.30);
 marginEarth*=(1.-trackWetness*.28)*(.90+marginNoise*.10);
 // No constant-width replacement stripe: soil and compacted grains interleave
 // through the existing metre-scale margin field, preserving both wheel paths.
 diffuseColor.rgb=mix(diffuseColor.rgb,marginEarth,dampMargin*(.72+.28*marginPatch)*(1.-wheelRuts*.72));
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.73,.77,.59),oldCenter*.52);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=clamp(.94-trackWetness*(wheelRuts*(.32+.22*trackNoise(vTrackWorld*.37))+dampMargin*.16),.36,.97);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 float trackFootprint=max(length(dFdx(vTrackWorld)),length(dFdy(vTrackWorld)));
 float trackFine=trackNoise(vTrackWorld*23.)*.012*(1.-smoothstep(.018,.10,trackFootprint));
 float trackRelief=trackFine+trackNoise(vTrackWorld*2.8)*.026-wheelRuts*.026+dampMargin*trackNoise(vTrackWorld*3.1)*.013;
 vec3 trackDx=dFdx(-vViewPosition),trackDy=dFdy(-vViewPosition);
 vec3 trackR1=cross(trackDy,normal),trackR2=cross(normal,trackDx);float trackDet=dot(trackDx,trackR1);
 vec3 trackN=abs(trackDet)*normal-sign(trackDet)*(dFdx(trackRelief)*trackR1+dFdy(trackRelief)*trackR2);
 if(dot(trackN,trackN)>1.e-12)normal=normalize(trackN);`);
 };material.customProgramCacheKey=()=> dirt?'county-dirt-track-v5':'sad-hill-gravel-track-v6';
}
