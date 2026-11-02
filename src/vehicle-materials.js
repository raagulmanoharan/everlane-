import * as THREE from 'three';

/** Enhance the admitted sedan atlas in place: keep its paint, dirt, normal and
 * metal/rough maps. One shared body material, no mesh split or extra draw call. */
export function createVehicleFinish(source){
 const material=new THREE.MeshPhysicalMaterial();
 THREE.MeshStandardMaterial.prototype.copy.call(material,source);
 material.defines={STANDARD:'',PHYSICAL:''};
 material.name='Original weathered sedan paint';material.envMapIntensity=.92;
 material.clearcoat=.35;material.clearcoatRoughness=.23;
 const wet={value:0},clock={value:0};
 material.onBeforeCompile=shader=>{
  shader.uniforms.carWetness=wet;
  shader.uniforms.carWeatherTime=clock;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFinishPosition,vFinishNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFinishPosition=position;vFinishNormal=normal;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   uniform float carWetness,carWeatherTime;varying vec3 vFinishPosition,vFinishNormal;
   float paintHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float paintBeads(vec2 uv){
    vec2 q=uv*72.,cell=floor(q),p=fract(q)-.5;
    float seed=paintHash(cell);p-=(vec2(paintHash(cell+7.),paintHash(cell+19.))-.5)*.55;
    float radius=.045+seed*seed*.15;
    float aa=1.-smoothstep(.35,.95,max(length(dFdx(q)),length(dFdy(q))));
    return pow(max(0.,1.-dot(p,p)/(radius*radius)),2.)*step(.38,seed)*aa;
   }
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 panelNormal=abs(normalize(vFinishNormal));
   vec2 panelUV=panelNormal.y>.65?vFinishPosition.xz:(panelNormal.x>panelNormal.z?vFinishPosition.zy:vFinishPosition.xy);
   float coatBeads=paintBeads(panelUV);
   float runSeed=paintHash(vec2(floor(panelUV.x*21.),7.));
   float runoff=pow(max(0.,1.-abs(fract(panelUV.x*21.+runSeed*.4)-.5)*2.),18.)
    *(.5+.5*sin(panelUV.y*13.+runSeed*71.+carWeatherTime*.23))*(1.-panelNormal.y)*step(.72,runSeed);
   float coatPaintMask=smoothstep(.10,.32,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)))*(1.-smoothstep(.45,.9,metalnessFactor));
   float coatHeight=(coatBeads*.00038+runoff*.00012)*carWetness*coatPaintMask;
   vec3 qx=dFdx(-vViewPosition),qy=dFdy(-vViewPosition),rx=cross(qy,normal),ry=cross(normal,qx);
   float determinant=dot(qx,rx);
   vec3 wetPaintNormal=normalize(max(abs(determinant),1.e-10)*normal-sign(determinant)*(dFdx(coatHeight)*rx+dFdy(coatHeight)*ry));
   normal=normalize(mix(normal,wetPaintNormal,.35));
  `).replace('#include <lights_physical_fragment>',`
   // Dark rubber and bare metal in the same atlas must never get paint varnish.
   float finishLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   float paintMask=smoothstep(.10,.32,finishLuma)*(1.-smoothstep(.45,.9,metalnessFactor));
   float sillDirt=1.-smoothstep(.34,.92,vFinishPosition.y);
   roughnessFactor=mix(roughnessFactor,max(.28,roughnessFactor*.75),paintMask*carWetness*(1.-sillDirt*.7));
   #include <lights_physical_fragment>
   #ifdef USE_CLEARCOAT
   material.clearcoat=paintMask*(.12+carWetness*.45)*(1.-sillDirt*.75);
   material.clearcoatRoughness=mix(.32,.14,carWetness)+sillDirt*.18+coatBeads*.055;
   #endif
  `).replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
   #ifdef USE_CLEARCOAT
   // Preserve the uploaded normal wear under a softened wet coat.
   clearcoatNormal=normalize(mix(wetPaintNormal,nonPerturbedNormal,.40));
   #endif
  `);
 };
 material.customProgramCacheKey=()=> 'weathered-sedan-physical-v2';
 return {material,update(weather){wet.value=THREE.MathUtils.clamp(weather.wetness||0,0,1)*(1-(weather.snowBlend||0));clock.value=weather.elapsed||0;}};
}
