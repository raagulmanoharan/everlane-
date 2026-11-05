import {ShaderChunk} from 'three';

/** Homogeneous plaster/concrete only. Two translated phases of each existing
 * seamless map share one blend field, so albedo, normal, roughness and height
 * stay registered. Brick courses, timber boards and printed signs do not use
 * this sampler. No texture, material, light or per-frame allocation is added. */
export function configureStructuralSampling(material,{metresPerTile=3.2}={}){
 if(material.userData.structuralSampling)return material;
 material.userData.structuralSampling={metresPerTile};
 const before=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=shader=>{
  before.call(material,shader);
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nvarying vec3 vStructuralWorld;')
   .replace('#include <uv_vertex>',`#include <uv_vertex>
    vec4 structuralPosition=vec4(position,1.);vec3 structuralNormal=normal;
    #ifdef USE_INSTANCING
    structuralPosition=instanceMatrix*structuralPosition;
    structuralNormal=mat3(instanceMatrix)*structuralNormal;
    #endif
    vStructuralWorld=(modelMatrix*structuralPosition).xyz;
    vec3 structuralFace=abs(mat3(modelMatrix)*structuralNormal);
    vec2 structuralUv=(structuralFace.y>max(structuralFace.x,structuralFace.z)?vStructuralWorld.xz:structuralFace.x>structuralFace.z?vStructuralWorld.zy:vStructuralWorld.xy)/${metresPerTile.toFixed(4)};
    #ifdef USE_MAP
    vMapUv=structuralUv;
    #endif
    #ifdef USE_NORMALMAP
    vNormalMapUv=structuralUv;
    #endif
    #ifdef USE_BUMPMAP
    vBumpMapUv=structuralUv;
    #endif
    #ifdef USE_ROUGHNESSMAP
    vRoughnessMapUv=structuralUv;
    #endif`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 vStructuralWorld;
   vec2 structuralPhaseA,structuralPhaseB;float structuralPhaseBlend;
   float structuralHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float structuralNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(structuralHash(i),structuralHash(i+vec2(1.,0.)),f.x),mix(structuralHash(i+vec2(0.,1.)),structuralHash(i+1.),f.x),f.y);}
   vec4 structuralRead(sampler2D source,vec2 uv){
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    return mix(textureGrad(source,uv+structuralPhaseA,dx,dy),textureGrad(source,uv+structuralPhaseB,dx,dy),structuralPhaseBlend);
   }`)
   .replace('void main() {',`void main() {
    // Shared world-metre phase crosses mesh/panel and streamed chunk boundaries.
    float structuralPhase=structuralNoise((vStructuralWorld.xz+vStructuralWorld.y*vec2(.61,.37))*.061)*8.;
    float structuralCell=floor(structuralPhase);
    structuralPhaseA=sin(vec2(3.,7.)*structuralCell+vec2(1.,2.))*13.7;
    structuralPhaseB=sin(vec2(3.,7.)*(structuralCell+1.)+vec2(1.,2.))*13.7;
    structuralPhaseBlend=smoothstep(.15,.85,fract(structuralPhase));`);
  const sample=source=>source.replace(/texture2D\(\s*(map|normalMap|roughnessMap|bumpMap)\s*,\s*([^\n;]+?)\s*\)/g,'structuralRead( $1, $2 )');
  for(const chunk of ['map_fragment','normal_fragment_maps','roughnessmap_fragment','bumpmap_pars_fragment']){
   shader.fragmentShader=shader.fragmentShader.replace(`#include <${chunk}>`,sample(ShaderChunk[chunk])+`\n/* structural:${chunk} */`);
  }
 };
 material.customProgramCacheKey=()=>`${key()}:structural-phases-v1:${metresPerTile}`;
 material.needsUpdate=true;return material;
}
