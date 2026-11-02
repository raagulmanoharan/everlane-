import * as THREE from 'three';

/** Enhance the admitted sedan atlas in place: keep its paint, dirt, normal and
 * metal/rough maps. One shared body material, no mesh split or extra draw call. */
export function createVehicleFinish(source){
 const material=new THREE.MeshPhysicalMaterial();
 THREE.MeshStandardMaterial.prototype.copy.call(material,source);
 material.defines={STANDARD:'',PHYSICAL:''};
 material.name='Original weathered sedan paint';material.envMapIntensity=.92;
 material.clearcoat=.35;material.clearcoatRoughness=.23;
 const wet={value:0};
 material.onBeforeCompile=shader=>{
  shader.uniforms.carWetness=wet;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFinishPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFinishPosition=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   uniform float carWetness;varying vec3 vFinishPosition;
  `).replace('#include <lights_physical_fragment>',`
   // Dark rubber and bare metal in the same atlas must never get paint varnish.
   float finishLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   float paintMask=smoothstep(.10,.32,finishLuma)*(1.-smoothstep(.45,.9,metalnessFactor));
   float sillDirt=1.-smoothstep(.34,.92,vFinishPosition.y);
   roughnessFactor=mix(roughnessFactor,max(.28,roughnessFactor*.75),paintMask*carWetness*(1.-sillDirt*.7));
   #include <lights_physical_fragment>
   #ifdef USE_CLEARCOAT
   material.clearcoat=paintMask*(.12+carWetness*.45)*(1.-sillDirt*.75);
   material.clearcoatRoughness=mix(.32,.16,carWetness)+sillDirt*.18;
   #endif
  `).replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
   #ifdef USE_CLEARCOAT
   // Preserve the uploaded normal wear under a softened wet coat.
   clearcoatNormal=normalize(mix(normal,nonPerturbedNormal,.72));
   #endif
  `);
 };
 material.customProgramCacheKey=()=> 'weathered-sedan-physical-v1';
 return {material,update(weather){wet.value=THREE.MathUtils.clamp(weather.wetness||0,0,1)*(1-(weather.snowBlend||0));}};
}
