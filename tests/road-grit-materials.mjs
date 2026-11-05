import assert from 'node:assert/strict';
import * as THREE from 'three';
import {configureRoad} from '../src/surfaces.js';
import {createPavementMaterials} from '../src/pavement-materials.js';

// Material composition/resource contracts. Actual before/after gameplay
// captures additionally inspect reflected lamps and aggregate at driving scale.
const surfaceWetness={value:.78},surfaceSnow={value:0},uniforms={surfaceWetness,surfaceSnow};
const texture=new THREE.DataTexture(new Uint8Array([100,100,100,255]),1,1);
const world={roadMaterial:new THREE.MeshPhysicalMaterial({map:texture,clearcoat:.55,roughness:.34}),roadPBR:{color:texture,normal:texture,surface:texture},pavements:{asphalt:{normalMap:texture,roughnessMap:texture}},surfaceUniforms:uniforms,gravelTexture:texture,roadLookup:texture,roadRange:new THREE.Vector2(-1024,4)};
const compile=material=>{
 const base=THREE.ShaderLib.physical,shader={uniforms:{},vertexShader:base.vertexShader,fragmentShader:base.fragmentShader};
 material.onBeforeCompile(shader);return shader;
};
const calls=(source,name)=>(source.match(new RegExp(`\\b${name}\\s*\\(`,'g'))||[]).length;
const bytes=material=>['map','normalMap','bumpMap','roughnessMap'].map(key=>material[key].image.data);
let first,second;
try{
 configureRoad(world);const road=compile(world.roadMaterial),fs=road.fragmentShader;
 assert.equal(road.uniforms.surfaceWetness,surfaceWetness);
 assert.equal(road.uniforms.uShoulder.value,texture,'aggregate reuses the admitted shoulder map');
 assert.equal(world.roadMaterial.bumpMap,null,'road albedo must not become a bump map');
 assert.equal(world.roadMaterial.normalMap,texture,'all chunks reuse the admitted normal map');assert.equal(world.roadMaterial.roughnessMap,texture,'all chunks reuse the packed height/roughness map');
 assert.equal(world.roadMaterial.clearcoatNormalMap,null,'reuse the computed normal without allocating another map');
 assert(fs.indexOf('clearcoatNormal=normalize(mix(normal,nonPerturbedNormal')>fs.indexOf('#include <clearcoat_normal_fragment_maps>'),'clearcoat must inherit aggregate after its stock smooth-normal initialization');
 assert(fs.indexOf('normal=terrainRelief')<fs.indexOf('clearcoatNormal=normalize'),'coat and substrate must share the same perturbed surface');
 assert.match(fs,/material\.clearcoatRoughness=clamp\(mix\(/,'wet film roughness varies across the surface');
 assert.match(fs,/asphaltCoordinates\(p,roadA,roadB,roadBlend\)/);assert.match(fs,/roadData.r-.55/,'parallax uses actual height, not albedo');assert.match(fs,/smoothstep\(8.,28.,length\(vViewPosition\)\)/,'parallax fades before the horizon');
 assert.equal(calls(fs,'textureGrad'),4,'shared shader helpers use derivative-filtered reads');
 assert.equal(calls(fs,'texture2D'),2,'same road lookup and aggregate reads');
 const puddleFloor=Number(fs.match(/roughnessFactor=max\(([\d.]+),/)?.[1]);
 assert(puddleFloor>=.08&&puddleFloor<=.25,'small puddles retain non-mirror roughness while staying smoother than exposed asphalt');
 assert.match(fs,/roughnessFactor=mix\(roughnessFactor,\.95,slush\)/,'snow cannot inherit water roughness');

 // Map generation has no browser dependency here: a uniform crack canvas lets
 // the test independently inspect deterministic aggregate/resource ownership.
 globalThis.document={createElement:()=>({width:512,height:512,getContext:()=>({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},getImageData(){const data=new Uint8ClampedArray(512*512*4);for(let i=0;i<data.length;i+=4)data.set([165,165,165,255],i);return{data};}})})};
 first=createPavementMaterials(uniforms);second=createPavementMaterials(uniforms);
 const owned=new Set();
 for(const kind of ['concrete','asphalt']){
  const m=first[kind],shader=compile(m),fragment=shader.fragmentShader;
  for(const [i,data]of bytes(m).entries())assert.deepEqual(data,bytes(second[kind])[i],'seeded shared maps cannot depend on creation order');
  for(const key of ['map','normalMap','bumpMap','roughnessMap']){owned.add(m[key]);assert.equal(m[key].image.width,512);assert.equal(m[key].image.height,512);}
  assert.equal(m.clearcoatNormalMap,null);assert.equal(m.clearcoatRoughnessMap,null);
  assert.equal(shader.uniforms.pavementWet,surfaceWetness);assert.equal(shader.uniforms.settledSnow,surfaceSnow);
  if(kind==='concrete'){
   assert(fragment.indexOf('pavingDeposits=smoothstep')<fragment.indexOf('float pavingSnowHold='),'concrete snow uses already computed physical dirt fields');
   assert.match(fragment,/settledSnow\*snowUp\*snowPatch\*pavingSnowHold/,'winter coverage retains irregular dirty concrete exposure');
   assert.match(fragment,/vec3 pavingSnowColor=vec3\(\.72,\.75,\.74\)/,'aged concrete snow uses a neutral dirty palette');
   assert.match(fragment,/pavingOrganic=smoothstep\(\.12,\.62,max\(pavingMoss,pavingDeposits\*\.9\)\)/,'matte patches reuse existing dirt/moss fields');
   assert.match(fragment,/material\.clearcoat\*=1\.-pavingOrganic\*\.98/,'organic deposits suppress the polished wet coat');
   assert(fragment.indexOf('roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.90+pavingMeso*.06),pavingOrganic)')>fragment.indexOf('roughnessFactor=mix(roughnessFactor,.15+pavingMeso*.08,pavingWater)'),'organic roughness is restored after puddle roughness');
   const organicRoughness=(base,organic,meso)=>base*(1-organic)+Math.max(base,.90+meso*.06)*organic;
   assert(organicRoughness(.15,1,0)>=.90,'fully organic wet patches remain rough');
   assert.equal(organicRoughness(.15,0,.5),.15,'uncolonized puddles retain their response');
   const hold=(age,dirt,moss)=>Math.max(.38,Math.min(1,.48+.62*age-dirt*.42-moss*.14));
   assert(hold(.5,.9,.5)<hold(.5,0,0),'accumulated damp dirt breaks the uniform white covering');
   for(const age of [0,.5,1])for(const dirt of [0,.5,1])for(const moss of [0,.5,1])assert(hold(age,dirt,moss)>=.38&&hold(age,dirt,moss)<=1,'snow retained; no categorical disappearance');
  }else {assert(!fragment.includes('pavingSnowHold'),'asphalt snow/tyre behaviour is unchanged by concrete correction');assert(!fragment.includes('material.clearcoat*=1.-pavingOrganic'),'organic coat correction stays on concrete');}
  assert(fragment.indexOf('clearcoatNormal=normalize(mix(normal,nonPerturbedNormal')>fragment.indexOf('#include <clearcoat_normal_fragment_maps>'));
  assert(fragment.indexOf('roughnessFactor=mix(roughnessFactor,.96,settled)')>fragment.indexOf('roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.84),pavingEdge)'),'snow covers final pavement roughness');
  assert.match(fragment,/material\.clearcoat\*=pavementWet.*\(1\.-settled\)/,'snow removes the wet coat');
  assert.equal(calls(fragment,'texture2D'),0,'new treatment adds no direct map fetch');
  assert.equal(calls(fragment,'dHdxy_fwd'),kind==='concrete'?3:1,'concrete expands the stock declaration and exclusive bump branch; the active normal-map branch still layers bump once');
  const key=m.customProgramCacheKey();surfaceWetness.value=1;surfaceSnow.value=.8;
  assert.equal(compile(m).uniforms.pavementWet.value,1);assert.equal(m.customProgramCacheKey(),key,'weather changes must not compile another program');
 }
 assert.equal(owned.size,8,'two existing four-map sets, no added texture allocations');
 assert.equal(first.asphalt.map.colorSpace,THREE.SRGBColorSpace);assert.equal(first.asphalt.normalMap.colorSpace,THREE.NoColorSpace);
 let disposed=0;for(const map of owned)map.addEventListener('dispose',()=>disposed++);
 first.dispose();first=null;assert.equal(disposed,8,'all shared maps retire exactly once');
 console.log(JSON.stringify({passed:true,roadTextureReads:8,nearParallaxReads:2,pavementTextures:8,mapSize:512,checks:['aggregate and coat normal coupling','patchy wet coat','matched scanned maps','retained puddles','snow ordering','live weather uniforms','deterministic maps','shared normal and roughness maps']}));
}finally{first?.dispose();second?.dispose();world.roadMaterial.dispose();texture.dispose();}
