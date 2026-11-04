import {ecologyGLSL,ecologyUniform} from './ground-ecology.js';
import * as THREE from 'three';
import {getPavementCells,pavementQuads} from './paving.js';
import {rockWeatheringGLSL} from './rock-weathering.js';
import {wetSurfaceGLSL} from './wet-surface.js';
import {asphaltSamplingGLSL} from './road-material.js';

const field = `
float surfaceHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float surfaceNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(surfaceHash(i),surfaceHash(i+vec2(1.,0.)),f.x),mix(surfaceHash(i+vec2(0.,1.)),surfaceHash(i+vec2(1.)),f.x),f.y);}
`;
// Noise chooses offsets continuously rather than repeating a fixed UV tile.
// Both reads use the unwarped derivatives, keeping distant terrain mip-filtered.
const stochastic = `
vec3 terrainSample(sampler2D tex,vec2 uv){
 float k=surfaceNoise(uv*.071)*8.,i=floor(k),f=fract(k);
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 vec2 a=sin(vec2(3.,7.)*i+vec2(1.,2.))*13.7,b=sin(vec2(3.,7.)*(i+1.)+vec2(1.,2.))*13.7;
 vec3 ca=textureGrad(tex,uv+a,dx,dy).rgb,cb=textureGrad(tex,uv+b,dx,dy).rgb;
 float w=smoothstep(.16,.84,f-.08*dot(ca-cb,vec3(1.)));
 return mix(ca,cb,w);
}
vec3 terrainRelief(vec3 n,vec3 eye,float h){
 vec3 dx=dFdx(eye),dy=dFdy(eye),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);
 vec3 perturbed=abs(det)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
 return dot(perturbed,perturbed)>1.e-12?normalize(perturbed):n;
}
`;
function uniforms(world){
  const u=world.surfaceUniforms ||= {surfaceWetness:{value:0},surfaceAutumn:{value:0},surfaceSnow:{value:0},surfaceSummer:{value:0}};
  u.surfaceTime ||= {value:0};u.surfaceRain ||= {value:0};return u;
}
function worldPosition(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSurfaceWorld; varying vec3 vSurfaceNormal;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvSurfaceWorld=(modelMatrix*vec4(position,1.)).xyz;vSurfaceNormal=normalize(mat3(modelMatrix)*normal);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vSurfaceWorld;varying vec3 vSurfaceNormal;
uniform float surfaceWetness,surfaceAutumn,surfaceSnow,surfaceSummer;
${field}
${stochastic}`);
}

export function configureGround(world,material){
  material.defines={...material.defines,PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};
  const far=material===world.farMaterial;
  material.onBeforeCompile=shader=>{
    const cemetery=world.authored?.().plan?.('sad_hill');
    shader.uniforms.cemeteryCenter={value:new THREE.Vector2(cemetery?.x??1e8,cemetery?.z??1e8)};
    Object.assign(shader.uniforms,uniforms(world),{ecologySeed:ecologyUniform(world),uRoadCenters:{value:world.roadLookup},uRoadRange:{value:world.roadRange},uGroundGrass:{value:world.grassTexture},uGroundRock:{value:world.rockTexture},uGroundSoil:{value:world.botanicalSoilTexture||world.forestTexture},uGroundGravel:{value:world.gravelTexture},uNearChunks:{value:world.nearCoverage},uNearOrigin:{value:world.nearCoverageOrigin},uCoverageSize:{value:world.gridSize||11}});
    worldPosition(shader);
    shader.uniforms.rockWeathering={value:world.rockWeatheringTexture};
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+rockWeatheringGLSL);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float treeCover;attribute float fieldMask;attribute float aridity;varying float vTreeCover;varying float vFieldMask;varying float vAridity;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTreeCover=treeCover;vFieldMask=fieldMask;vAridity=aridity;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D uGroundGrass,uGroundRock,uGroundSoil,uGroundGravel,uRoadCenters,uNearChunks;
uniform vec2 uRoadRange,uNearOrigin,cemeteryCenter;uniform float uCoverageSize;varying float vTreeCover;varying float vFieldMask;varying float vAridity;
${ecologyGLSL}`)
      .replace('#include <map_fragment>',`
${far?'vec2 cover=(floor((vSurfaceWorld.xz+32.)/64.)-uNearOrigin+.5)/uCoverageSize;if(all(greaterThanEqual(cover,vec2(0.)))&&all(lessThan(cover,vec2(1.)))&&texture2D(uNearChunks,cover).r>.5)discard;':''}
vec2 p=vSurfaceWorld.xz, rotated=mat2(.764,-.645,.645,.764)*p;
float broad=surfaceNoise(p*.027),fine=surfaceNoise(p*.61);
vec3 grass=terrainSample(uGroundGrass,p*.38);
grass*=mix(vec3(.82,.96,.72),vec3(1.04,1.08,.87),smoothstep(.24,.76,broad));
vec3 meadow=ecologyWeights(p);
grass=mix(grass,grass*vec3(1.22,1.02,.70),meadow.x*.56);
grass=mix(grass,grass*vec3(.88,.81,.88),meadow.y*.42);
grass=mix(grass,grass*vec3(.82,.95,.77),meadow.z*.36);
grass=mix(grass,grass*vec3(1.14,.96,.72),surfaceSummer*.15+surfaceAutumn*.55);
vec3 soil=terrainSample(uGroundSoil,p*.5);
vec3 grit=terrainSample(uGroundGravel,p*.64)*vec3(.79,.83,.77);
grit=mix(grit,vec3(dot(grit,vec3(.2126,.7152,.0722)))*vec3(.94,.99,1.03),.72);
float rs=clamp((p.y-uRoadRange.x)/uRoadRange.y,0.,512.),ri=floor(rs);
vec4 region=mix(texture2D(uRoadCenters,vec2((ri+.5)/513.,.5)),texture2D(uRoadCenters,vec2((min(ri+1.,512.)+.5)/513.,.5)),fract(rs));
float dist=abs(p.x-region.r)-(region.a-8.1);
float ragged=surfaceNoise(p*2.1)*.13+surfaceNoise(p*.31)*.28;
float shoulderNoise=surfaceNoise(p*.83+17.);
float gravelBand=1.-smoothstep(8.00+ragged,8.70+ragged+shoulderNoise*.35,dist);
float earthBand=(1.-smoothstep(8.6+ragged,9.9+ragged+shoulderNoise*.5,dist))*(.5+shoulderNoise*.45);
float undergrowth=smoothstep(.08,.42,vTreeCover)*smoothstep(8.55,12.05,dist)*(.58+surfaceAutumn*.16);
// Old cultivation survives only as broken furrows beneath recolonising plants.
float furrows=.96+.04*sin(p.x*1.15+surfaceNoise(p*.08)*2.);
vec3 farmSoil=soil*vec3(.86,.81,.72)*furrows;
vec2 soilWarp=vec2(surfaceNoise(p*.031),surfaceNoise(p*.027+31.))*18.;
float exposedEarth=smoothstep(.50,.74,surfaceNoise((p+soilWarp)*.12)*.6+surfaceNoise(p*.49)*.4);
float patchSoil=max((1.-smoothstep(.08,.32,meadowPatch(p)))*.24,exposedEarth*.20)*smoothstep(8.55,10.,dist);
vec3 ground=mix(grass,soil,max(patchSoil,max(earthBand,undergrowth)));ground=mix(ground,farmSoil,max(0.,vFieldMask)*(.10+exposedEarth*.32));ground=mix(ground,grit,gravelBand);
// Project cliff stone along the dominant side of steep surfaces. A second
// top-down sample keeps gradual shoulders seamless and limits texture cost.
vec3 terrainNormal=abs(normalize(vSurfaceNormal));float slope=1.-terrainNormal.y;
vec2 cliffUV=terrainNormal.x>terrainNormal.z?vec2(vSurfaceWorld.z,vSurfaceWorld.y):vec2(vSurfaceWorld.x,vSurfaceWorld.y);
// World-anchored, non-periodic offsets and rotated scales break the stone
// tile grid. Implicit texture derivatives retain mip filtering across the smooth warp.
vec2 stoneWarp=vec2(surfaceNoise(p*.019),surfaceNoise(p*.023+vec2(31.,17.)))*5.;
vec2 stoneUV=p*.24+stoneWarp,faceUV=cliffUV*.24+stoneWarp;
vec3 rockTop=terrainSample(uGroundRock,stoneUV),rockFace=terrainSample(uGroundRock,faceUV);
rockTop*=.87+.19*surfaceNoise(p*.011);rockFace*=.87+.19*surfaceNoise(vec2(cliffUV.x*.013,cliffUV.y*.021));
vec3 rock=mix(rockTop,rockFace,smoothstep(.08,.38,slope));
float stoneLuma=dot(rock,vec3(.2126,.7152,.0722));rock=mix(rock,vec3(stoneLuma),.48)*vec3(.84,.88,.94);
vec3 mappedRockNormal;float mappedRockHeight,mappedRockRoughness;
weatheredRock(vSurfaceWorld,vSurfaceNormal,mappedRockNormal,mappedRockHeight,mappedRockRoughness);
rock*=.70+mappedRockHeight*.58;
float moss=smoothstep(.48,.72,surfaceNoise(p*.065+vSurfaceWorld.y*.018))*.32;
rock=mix(rock,grass*vec3(.70,.78,.61),moss);
ground=mix(ground,rock,max(0.,-vFieldMask)*(.28+exposedEarth*.38));
float exposed=smoothstep(.10,.36,slope+surfaceNoise(p*.08)*.10);
float mountainRock=region.g*smoothstep(9.,35.,dist)*(.45+surfaceNoise(p*.037)*.42);
float uplandRock=smoothstep(200.,700.,dist)*smoothstep(.035,.25,slope);
float rockCoverage=min(.98,max(uplandRock,exposed*.95+mountainRock));
ground=mix(ground,rock,rockCoverage);
vec3 badlands=mix(soil*vec3(1.05,.94,.80),rock*vec3(1.16,1.04,.87),.48+exposedEarth*.35);
ground=mix(ground,badlands,vAridity*.95);
float mottling=surfaceNoise((p+soilWarp)*.045)*.68+surfaceNoise(p*.42)*.32;
ground*=mix(.94,1.04,smoothstep(.22,.78,mottling));
float weatheredStrata=sin(vSurfaceWorld.y*.64+surfaceNoise(cliffUV*.07)*7.)*.5+.5;
ground*=1.-slope*weatheredStrata*.10;
// Local short limestone-valley turf: weathered soil between clumps rather than
// enormous photographed blades stretched over the entire grave field.
float cemeteryTurf=1.-smoothstep(150.,190.,distance(p,cemeteryCenter));
vec3 cemeterySoil=mix(soil*vec3(.88,.87,.78),grass*vec3(.65,.74,.55),.30+surfaceNoise(p*.23)*.20);
ground=mix(ground,cemeterySoil,cemeteryTurf);
// Rain darkens porous earth and forest litter; raised vegetation keeps its
// own leaf response. Avoid a luminous green substrate between the blades.
ground*=1.-surfaceWetness*(.28+patchSoil*.12+undergrowth*.10);
float snowMask=surfaceSnow*smoothstep(.32,.83,abs(vSurfaceNormal.y))*(.87+.13*fine)*smoothstep(8.25,9.65,dist);
ground=mix(ground,vec3(.85,.88,.87)*(.96+.04*fine),snowMask);
diffuseColor.rgb*=ground;
// Snow covers the colored grass material too; otherwise its green base tint
// turns the entire winter landscape pale green instead of snow.
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.82)*(.92+.08*fine),snowMask*.82);
// Fresnel reflection belongs to the PBR specular lobe, not diffuse albedo.
// Adding a grey grazing-angle wash here made the entire verge look milky.
`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float groundRelief=(surfaceNoise(vSurfaceWorld.xz*3.1)*.34+surfaceNoise(vSurfaceWorld.xz*.73)*.66)*(.018+.085*slope);
normal=terrainRelief(normal,-vViewPosition,groundRelief*(1.-snowMask*.7));
normal=normalize(mix(normal,mat3(viewMatrix)*mappedRockNormal,rockCoverage*(1.-snowMask)*.85));
normal=weatheredReliefNormal(normal,-vViewPosition,mappedRockHeight*1.2*rockCoverage*(1.-snowMask));`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(mix(.88+surfaceNoise(vSurfaceWorld.xz*.61)*.12,mappedRockRoughness,rockCoverage)-surfaceWetness*patchSoil*.16,.55,1.);`);
  };
  material.customProgramCacheKey=()=>`everwild-surface-ground-v14-${far}`;
}

export function configureRoad(world,material=world.roadMaterial){
  const maps=world.roadPBR;
  if(maps){material.map=maps.color;material.normalMap=maps.normal;material.roughnessMap=maps.surface;}
  else if(world.pavements){material.normalMap=world.pavements.asphalt.normalMap;material.roughnessMap=world.pavements.asphalt.roughnessMap;}
  // Shared scene HDR intensity is authoritative in Three r180. Per-material
  // envMapIntensity is ignored when envMap is inherited from scene.environment.
  material.normalScale.set(3.1,3.1);
  const mainRoad=material===world.roadMaterial;
  material.defines={...material.defines,SURFACE_FOG_GROUND:1};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms(world),{roadColor:{value:material.map},roadNormal:{value:material.normalMap},roadSurface:{value:material.roughnessMap},uShoulder:{value:world.gravelTexture},uRoadCenters:{value:world.roadLookup},uRoadRange:{value:world.roadRange}});worldPosition(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      #ifdef USE_NORMALMAP
      vNormalMapUv=(modelMatrix*vec4(position,1.)).xz/3.;
      #endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D uShoulder,uRoadCenters;uniform vec2 uRoadRange;uniform float surfaceTime,surfaceRain;
      ${wetSurfaceGLSL}
      ${asphaltSamplingGLSL}`)
      .replace('#include <map_fragment>',`
vec2 p=vSurfaceWorld.xz,roadA,roadB;float roadBlend;
asphaltCoordinates(p,roadA,roadB,roadBlend);
vec2 roadDx=dFdx(p/3.),roadDy=dFdy(p/3.);
vec3 roadData=asphaltRead(roadSurface,roadA,roadB,roadBlend,roadDx,roadDy);
// Millimetre-scale offset parallax uses the admitted height channel. It fades
// before the horizon and never displaces the driving/collision mesh.
float reliefFade=1.-smoothstep(8.,28.,length(vViewPosition));
if(reliefFade>.001){
 vec3 viewWorld=normalize(cameraPosition-vSurfaceWorld);
 vec2 shift=clamp(viewWorld.xz/max(abs(viewWorld.y),.25),vec2(-3.),vec2(3.))*(roadData.r-.55)*.004*reliefFade;
 roadA-=shift;roadB-=shift;
 roadData=asphaltRead(roadSurface,roadA,roadB,roadBlend,roadDx,roadDy);
}
vec3 road=asphaltRead(roadColor,roadA,roadB,roadBlend,roadDx,roadDy);
float across=abs(vMapUv.x*3.8);
float ri=clamp((p.y-uRoadRange.x)/uRoadRange.y,0.,512.);float rw=texture2D(uRoadCenters,vec2((floor(ri)+.5)/513.,.5)).a;float edgeAcross=across-(rw-8.1);
float worn=${mainRoad?'max(smoothstep(7.65,8.36,edgeAcross+wetNoise(p*1.7)*.32)*(.38+wetNoise(p*3.9)*.62),smoothstep(8.03,8.34,edgeAcross+wetNoise(p*2.7)*.07))':'0.'};
vec3 grit=texture2D(uShoulder,p*2.7).rgb;
float gritLuma=dot(grit,vec3(.2126,.7152,.0722));
grit=mix(grit,vec3(gritLuma)*vec3(.94,.99,1.03),.84)*(1.1+wetNoise(p*.83+17.)*.12);
float irregular=wetNoise(p*1.7),age=wetNoise(p*.045);
float repair=roadRepair(p),repairEdge=4.*repair*(1.-repair);
road*=mix(.78,1.04,age);
road*=1.-repair*.24-repairEdge*.13;
road=mix(road,grit,worn);
float tyre=exp(-pow((across-1.12)/.30,2.))+exp(-pow((across-2.60)/.30,2.));
road*=1.-tyre*.055;
float roadWater=pooledWater(p,surfaceWetness,surfaceSnow)*(1.-worn);
// Water enters low parts of the actual scanned aggregate first. Soft edges and
// continuous dampness avoid pale, opaque camouflage-like puddle decals.
roadWater*=1.-smoothstep(.67,.86,roadData.r);
// Absorption darkens wet bitumen; the water's reflection is added by the PBR
// lobes, not by lifting the diffuse colour into a grey puddle decal.
road*=1.-surfaceWetness*mix(.60,.28,worn)-roadWater*.08;
road*=mix(mix(.78,1.,smoothstep(.24,.72,roadData.r)),1.,worn);
float drift=wetNoise(p*vec2(.23,.065))*.65+wetNoise(p*vec2(.75,.28))*.35;
float vergeSnow=smoothstep(3.8+drift*1.1,7.75,edgeAcross)*(.68+.32*drift);
float blown=smoothstep(.60,.78,drift)*smoothstep(2.5,7.6,edgeAcross)*.42;
float slush=surfaceSnow*clamp(vergeSnow+blown,0.,.92)*(1.-clamp(tyre,0.,1.)*.76);
road=mix(road,vec3(.84,.87,.85)*(.85+.15*irregular),slush);
diffuseColor.rgb*=road;`)
      .replace('#include <roughnessmap_fragment>',`
float roughnessFactor=clamp(roadData.g*.98,.48,.98);
roughnessFactor=mix(roughnessFactor,.20+roadData.g*.25,surfaceWetness);
roughnessFactor=mix(roughnessFactor,roughnessFactor*.86,repair);
roughnessFactor=max(.14,mix(roughnessFactor,.14+roadData.g*.08,roadWater));
roughnessFactor=mix(roughnessFactor,.92,worn);
roughnessFactor=mix(roughnessFactor,.95,slush);`)
      .replace('#include <normal_fragment_maps>',`
#ifdef USE_NORMALMAP_TANGENTSPACE
vec3 stoneNormal=asphaltRead(roadNormal,roadA,roadB,roadBlend,roadDx,roadDy)*2.-1.;
stoneNormal.xy*=normalScale*mix(1.,.32,roadWater)*(1.-slush*.85);
normal=normalize(tbn*normalize(stoneNormal));
#endif
float rippleHeight=rainRipple(p,surfaceTime)*roadWater*surfaceRain;
// Scanned aggregate is millimetres across and correctly disappears into mips
// farther ahead. Centimetre-scale weathering gives the middle ground relief
// without enlarging the stones or adding displacement to the driving surface.
float weatheredRelief=(wetNoise(p*1.3)*.025+wetNoise(p*3.9+41.)*.012-repairEdge*.003)
 *(1.-roadWater*.88)*(1.-slush)*(1.-smoothstep(45.,120.,length(vViewPosition)));
normal=terrainRelief(normal,-vViewPosition,weatheredRelief+rippleHeight+(wetNoise(p*18.)-.5)*.009*worn*(1.-smoothstep(10.,35.,length(vViewPosition))));`)
      .replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
#ifdef USE_CLEARCOAT
// The wet film follows the stones instead of varnishing a smooth road plane.
clearcoatNormal=normalize(mix(normal,nonPerturbedNormal,roadWater*.28));
#endif`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat=surfaceWetness*mix(.20,.56,roadWater)*(1.-surfaceSnow)*(1.-worn*.8);
material.clearcoatRoughness=clamp(mix(.12+roadData.g*.10,.10+roadData.g*.06,roadWater),.10,.50);
#endif`);
  };
  material.customProgramCacheKey=()=> `everwild-scanned-asphalt-v4:${mainRoad}`;
}

export function configureAuxiliarySurfaces(world){
  world.paintMaterial.defines={...world.paintMaterial.defines,SURFACE_FOG_GROUND:1};
  world.vergeMaterial.map=world.gravelTexture;world.vergeMaterial.normalMap=world.botanicalSoilNormal||null;world.vergeMaterial.normalScale.set(.6,.6);world.vergeMaterial.color.copy(world.terrainMaterial.color);
  world.vergeMaterial.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms(world),{uVergeGrass:{value:world.grassTexture},uVergeSoil:{value:world.botanicalSoilTexture||world.forestTexture},uRoadCenters:{value:world.roadLookup},uRoadRange:{value:world.roadRange}});worldPosition(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
#ifdef USE_NORMALMAP
vNormalMapUv=(modelMatrix*vec4(position,1.)).xz*.5;
#endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uVergeGrass,uVergeSoil,uRoadCenters;uniform vec2 uRoadRange;')
      .replace('#include <map_fragment>',`
vec2 p=vSurfaceWorld.xz,rotated=mat2(.764,-.645,.645,.764)*p;float ri=clamp((p.y-uRoadRange.x)/uRoadRange.y,0.,512.);float rw=texture2D(uRoadCenters,vec2((floor(ri)+.5)/513.,.5)).a;float edge=abs(vMapUv.x*3.8)-(rw-8.1);
vec3 grit=terrainSample(map,p*.64)*vec3(.79,.83,.77);
grit=mix(grit,vec3(dot(grit,vec3(.2126,.7152,.0722)))*vec3(.94,.99,1.03),.72);
vec3 soil=terrainSample(uVergeSoil,p*.5);
vec3 grass=terrainSample(uVergeGrass,p*.38);
grass*=mix(vec3(.82,.96,.72),vec3(1.04,1.08,.87),smoothstep(.24,.76,surfaceNoise(p*.027)));
grass=mix(grass,grass*vec3(1.14,.96,.72),surfaceSummer*.15+surfaceAutumn*.55);
float ragged=surfaceNoise(p*2.1)*.13+surfaceNoise(p*.31)*.28;
float shoulderNoise=surfaceNoise(p*.83+17.);
float gritBand=1.-smoothstep(8.00+ragged,8.70+ragged+shoulderNoise*.35,edge),earthBand=(1.-smoothstep(8.6+ragged,9.9+ragged+shoulderNoise*.5,edge))*(.5+shoulderNoise*.45);
vec3 ground=mix(mix(grass,soil,earthBand),grit,gritBand);ground*=1.-surfaceWetness*.28;
ground=mix(ground,vec3(.84,.87,.86),surfaceSnow*smoothstep(8.25,9.65,edge)*.92);
diffuseColor.rgb*=ground;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float shoulderFootprint=max(length(dFdx(p)),length(dFdy(p)));
float shoulderRelief=(surfaceNoise(p*14.)-.5)*.009*(1.-smoothstep(.03,.16,shoulderFootprint))+(surfaceNoise(p*3.1)-.5)*.024;
normal=terrainRelief(normal,-vViewPosition,shoulderRelief);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(.92-surfaceWetness*earthBand*.22+(shoulderNoise-.5)*.12,.62,1.);`);
  };
  world.vergeMaterial.customProgramCacheKey=()=> 'everwild-earth-verge-v4';
  // Road paint loses tiny chips rather than remaining an immaculate solid stripe.
  world.paintMaterial.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms(world));worldPosition(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 stripeSpan;varying vec2 vStripeSpan;').replace('#include <begin_vertex>','#include <begin_vertex>\nvStripeSpan=stripeSpan;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vStripeSpan;\n'+wetSurfaceGLSL);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float paintFootprint=max(length(dFdx(vSurfaceWorld.xz)),length(dFdy(vSurfaceWorld.xz)));
float paintAA=1.-smoothstep(.02,.12,paintFootprint);
float wear=surfaceNoise(vSurfaceWorld.xz*38.);
float paintPatch=surfaceNoise(vSurfaceWorld.xz*vec2(1.2,.7)+27.),paintChips=surfaceNoise(vSurfaceWorld.xz*vec2(17.,6.));
float paintEdge=min(vStripeSpan.x,vStripeSpan.y-vStripeSpan.x);
float paintMissing=smoothstep(.50,.76,paintChips)*smoothstep(.38,.68,paintPatch);
float paintFray=(.004+paintPatch*.018+paintChips*.008)*(1.-smoothstep(.02,.14,paintFootprint));
if(paintAA>.3&&((paintMissing>.35&&wear>.34)||(vStripeSpan.y>0.&&paintEdge<paintFray)))discard;
float paintWater=pooledWater(vSurfaceWorld.xz,surfaceWetness,surfaceSnow);
diffuseColor.rgb*=(.63+.28*paintPatch)*(.84+.16*wear)*(1.-paintMissing*.18);
diffuseColor.rgb*=1.-surfaceWetness*.08-paintWater*.12;`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(.82,.16,paintWater)*(1.-surfaceSnow)+surfaceSnow*.95;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
normal=terrainRelief(normal,-vViewPosition,(wear*.0018+paintChips*.0012)*paintAA*(1.-paintWater));`);
  };
  world.paintMaterial.customProgramCacheKey=()=> 'everwild-worn-road-paint-v3';
}

export function updateSurfaceWeather(world,state){
  const u=uniforms(world),phase=(state.seasonPhase??((state.elapsed||0)/(1800*7)))%4;
  const weight=center=>{const d=Math.min(Math.abs(phase-center),4-Math.abs(phase-center));return 1-THREE.MathUtils.smoothstep(d,.25,1.0);};
  u.surfaceWetness.value=state.wetness||0;u.surfaceAutumn.value=state.gloomy?0:weight(2.5);u.surfaceSnow.value=(state.snowBlend??weight(3.5))*.92;u.surfaceSummer.value=state.gloomy?0:weight(1.5);
  u.surfaceTime.value=state.elapsed||0;u.surfaceRain.value=state.rainIntensity||0;
}

/** Human-scale pavement occurs around village cores, with open driveways. */
export function addVillagePavement(world,ox,oz,group){
  const positions=[],indices=[];
  const quad=(a,b,c,d)=>{const i=positions.length/3;positions.push(...a,...b,...c,...d);indices.push(i,i+2,i+1,i,i+3,i+2);};
  for(const cell of getPavementCells(world,oz-32,oz+32))for(const face of pavementQuads(cell))quad(...face.map(([x,y,z])=>[x-ox,y,z-oz]));
  if(!positions.length)return;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(positions.flatMap((v,i)=>i%3===1?[]:[v]),2));g.setIndex(indices);g.computeVertexNormals();
  world.concreteMaterial.side=THREE.DoubleSide;const mesh=new THREE.Mesh(g,world.concreteMaterial);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);
}
