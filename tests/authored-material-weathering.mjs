import assert from 'node:assert/strict';
import * as THREE from 'three';
import {configureSnowMaterial} from '../src/snow.js';
import {configureAuthoredWeathering} from '../src/authored-material-weathering.js';

// Material composition contract. Real gameplay captures additionally compile
// these programs in WebGL and review aging at normal driving distances.
const map=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const snow={value:.92},wetness={value:.7};
const base=THREE.ShaderLib.standard;
const compile=material=>{
 const shader={uniforms:{},vertexShader:base.vertexShader,fragmentShader:base.fragmentShader};
 material.onBeforeCompile(shader);return shader;
};
const materials=[];
try{
 for(const kind of ['concrete','plaster','steel','galvanized','copper','dark','paint','gravel']){
  const material=new THREE.MeshStandardMaterial({map,bumpMap:map,roughness:.8});materials.push(material);
  let previousCalls=0;material.onBeforeCompile=shader=>{previousCalls++;shader.uniforms.existingHook={value:7};};
  configureSnowMaterial(material,snow);
  configureAuthoredWeathering(material,kind,wetness);
  const key=material.customProgramCacheKey(),shader=compile(material);
  configureAuthoredWeathering(material,kind,wetness);
  assert.equal(material.customProgramCacheKey(),key,'repeated setup must not duplicate hooks/cache variants');
  assert.equal(previousCalls,1,'weathering must retain the prior material hook');
  assert.equal(shader.uniforms.existingHook.value,7);
  assert.equal(shader.uniforms.authoredWetness,wetness,'wetness follows the shared world state');
  assert.equal(shader.uniforms.settledSnow,snow,'weathering retains the shared snow state');
  assert.equal(material.map,map);assert.equal(material.bumpMap,map,'existing mapped/bump resources survive');
  const fs=shader.fragmentShader;
  assert(fs.indexOf('float authoredAge')<fs.indexOf('float snowUp'),'snow must cover the weathered color');
  assert(fs.indexOf('authoredRust*.25')<fs.indexOf('roughnessFactor=mix(roughnessFactor,.96,settled)'),'snow must cover weathered roughness');
  assert(fs.indexOf('metalnessFactor*=')>fs.indexOf('#include <metalnessmap_fragment>'),'oxidation uses dielectric response after the metalness map');
  assert(fs.indexOf('vec3 authoredDx')>fs.indexOf('#include <normal_fragment_maps>'),'pitting combines with the existing bump normal');
  assert.match(shader.vertexShader,/vAuthoredSurface=position;/,'move/rotate shared instances without moving their stains');
  assert(!fs.includes('texture2D('),'aging must not add texture reads');
  assert(fs.includes('authoredGrainAA')&&fs.includes('authoredChipAA'),'subpixel aging requires footprint filtering');
 }
 assert.equal(new Set(materials.map(material=>material.customProgramCacheKey())).size,8,'material profiles cannot alias different shader programs');
 wetness.value=1;snow.value=0;
 assert(materials.every(material=>compile(material).uniforms.authoredWetness.value===1),'streamed templates retain live weather state');
 const standalone=new THREE.MeshStandardMaterial();materials.push(standalone);
 configureAuthoredWeathering(standalone,'steel');assert.equal(compile(standalone).uniforms.authoredWetness.value,0,'unconfigured fixture defaults dry');
 assert.throws(()=>configureAuthoredWeathering(standalone,'paint'),/already configured/,'a shared material cannot silently change profile');
 console.log(JSON.stringify({passed:true,profiles:8,checks:['mapped material aging','snow ordering','shared live weather','existing hooks and maps','stable shader cache variants','local coordinates','filtered relief','zero added texture reads']}));
}finally{materials.forEach(material=>material.dispose());map.dispose();}
