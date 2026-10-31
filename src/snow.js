/** Directional, world-space snow on exposed upward-facing surfaces. Shared
 * uniforms make it follow the same smoothly changing season as the terrain. */
export function configureSnowMaterial(material,snowUniform){
 if(!material||!snowUniform||material.userData.seasonalSnow)return;
 material.userData.seasonalSnow=true;const previous=material.onBeforeCompile;
 material.onBeforeCompile=shader=>{
  previous.call(material,shader);shader.uniforms.settledSnow=snowUniform;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    varying vec3 vSettledNormal;varying vec3 vSettledPosition;`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 snowPosition=vec4(position,1.);vec3 snowNormal=normal;
    #ifdef USE_INSTANCING
      snowPosition=instanceMatrix*snowPosition;
      mat3 snowInstance=mat3(instanceMatrix);
      snowNormal/=vec3(dot(snowInstance[0],snowInstance[0]),dot(snowInstance[1],snowInstance[1]),dot(snowInstance[2],snowInstance[2]));
      snowNormal=snowInstance*snowNormal;
    #endif
    vSettledPosition=(modelMatrix*snowPosition).xyz;
    vSettledNormal=normalize(mat3(modelMatrix)*snowNormal);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    uniform float settledSnow;varying vec3 vSettledNormal;varying vec3 vSettledPosition;`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    float snowUp=smoothstep(.34,.82,normalize(vSettledNormal).y);
    float snowPatch=.88+.12*sin(vSettledPosition.x*2.4+sin(vSettledPosition.z*2.1))*sin(vSettledPosition.z*3.7);
    float settled=settledSnow*snowUp*snowPatch;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.86,.86),settled);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.96,settled);`);
 };
 const key=material.customProgramCacheKey.bind(material);material.customProgramCacheKey=()=>key()+':settled-snow-v1';material.needsUpdate=true;
}
