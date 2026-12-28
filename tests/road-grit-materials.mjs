import assert from 'node:assert/strict';
import * as THREE from 'three';
import {positionWorld} from 'three/tsl';
import {MeshPhysicalNodeMaterial} from '../src/render/materials.js';
import {finishSampler} from '../src/render/surface-nodes.js';
import {usesReference,nodeTextures,materialNodes} from './helpers/node-graph.mjs';
import {configureRoad} from '../src/surfaces.js';
import {createPavementMaterials} from '../src/pavement-materials.js';

// Resource/composition contracts only. Pixel-level aggregate, coat, organic
// roughness and winter response also require the native material/gameplay gates.
const surfaceWetness={value:.78},surfaceSnow={value:0},uniforms={surfaceWetness,surfaceSnow};
const texture=new THREE.DataTexture(new Uint8Array([100,100,100,255]),1,1);
const world={roadMaterial:new MeshPhysicalNodeMaterial({map:texture,clearcoat:.55,roughness:.34}),roadPBR:{color:texture,normal:texture,surface:texture},pavements:{asphalt:{normalMap:texture,roughnessMap:texture}},surfaceUniforms:uniforms,gravelTexture:texture,roadLookup:texture,roadRange:new THREE.Vector2(-1024,4)};
const bytes=material=>['map','normalMap','bumpMap','roughnessMap'].map(key=>material[key].image.data);
let first,second;
try{
 configureRoad(world);const road=world.roadMaterial;
 assert(road.isNodeMaterial);
 assert.equal(road.bumpMap,null,'albedo must not become a height map');
 assert.equal(road.normalMap,texture);assert.equal(road.roughnessMap,texture);
 assert.equal(road.clearcoatNormalMap,null,'computed aggregate normal is reused');
 for(const key of ['colorNode','normalNode','roughnessNode','clearcoatNode','clearcoatNormalNode','clearcoatRoughnessNode'])assert(road[key]?.isNode,key+' has a native implementation');
 assert(road.specularIntensityNode?.isNode,'wet substrate response must use the native physical material');
 assert(usesReference(road,surfaceWetness),'road reflectance follows live weather');
 const roadClone=road.clone(),roadKey=road.customProgramCacheKey(),wetBefore=surfaceWetness.value;
 surfaceWetness.value=.2;
 assert.equal(road.customProgramCacheKey(),roadKey,'changing road wetness cannot compile a pipeline');
 assert.equal(roadClone.specularIntensityNode,road.specularIntensityNode,'branch roads retain shared wet reflectance');
 assert(usesReference(roadClone,surfaceWetness),'cloned branch roads follow the same weather');
 surfaceWetness.value=wetBefore;roadClone.dispose();
 // A deterministic crack canvas isolates map generation from browser Canvas.
 globalThis.document={createElement:()=>({width:512,height:512,getContext:()=>({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},getImageData(){const data=new Uint8ClampedArray(512*512*4);for(let i=0;i<data.length;i+=4)data.set([165,165,165,255],i);return{data};}})})};
 first=createPavementMaterials(uniforms);second=createPavementMaterials(uniforms);
 const owned=new Set();
 for(const kind of ['concrete','asphalt']){
  const m=first[kind];assert(m.isNodeMaterial);
  for(const [i,data]of bytes(m).entries())assert.deepEqual(data,bytes(second[kind])[i],'maps cannot depend on creation order');
  for(const key of ['map','normalMap','bumpMap','roughnessMap']){owned.add(m[key]);assert.equal(m[key].image.width,512);assert.equal(m[key].image.height,512);}
  assert.equal(m.clearcoatNormalMap,null);assert.equal(m.clearcoatRoughnessMap,null);
  assert(usesReference(m,surfaceWetness)&&usesReference(m,surfaceSnow),'native pavement retains shared live weather');
  const maps=nodeTextures(m);assert(maps.has(m.bumpMap),'crack height remains layered even when aggregate normal map is present');
  // The material's patina nodes defer normal and roughness until build.
  // Inspect the bare sampling graph for those channels and check that the
  // pavement also uses these same gradient pairs for its crack height.
  const read=finishSampler(positionWorld.xz,kind==='asphalt');
  const graph=materialNodes({albedo:read(m.map),normal:read(m.normalMap,true),surface:read(m.roughnessMap)});
  const taps=map=>graph.filter(n=>n.isTextureNode&&n.value===map&&n.gradNode);
  const color=taps(m.map);
  assert.equal(color.length,2,'two samples per channel');
  for(const map of [m.normalMap,m.roughnessMap]){
   const samples=taps(map);
   assert.equal(samples.length,2);
   for(let i=0;i<2;i++){
    if(kind==='asphalt')assert.equal(samples[i].uvNode,color[i].uvNode,'all maps use the same rotation and offset');
    for(let axis=0;axis<2;axis++)assert.equal(samples[i].gradNode[axis],color[i].gradNode[axis],'matching mip gradients');
   }
  }
  const live=materialNodes(m).filter(n=>n.isTextureNode&&n.gradNode);
  const albedo=live.filter(n=>n.value===m.map),height=live.filter(n=>n.value===m.bumpMap);
  assert.equal(albedo.length,2);
  assert.equal(height.length,2);
  for(let i=0;i<2;i++)for(let axis=0;axis<2;axis++)assert.equal(albedo[i].gradNode[axis],height[i].gradNode[axis]);
  assert(m.normalNode?.isNode&&m.clearcoatNormalNode?.isNode&&m.clearcoatNode?.isNode);
  const key=m.customProgramCacheKey(),nodes=[m.colorNode,m.normalNode,m.roughnessNode];surfaceWetness.value=1;surfaceSnow.value=.8;
  assert.equal(m.customProgramCacheKey(),key,'weather cannot compile a new pipeline');assert.deepEqual([m.colorNode,m.normalNode,m.roughnessNode],nodes);
 }
 assert.equal(owned.size,8,'exactly the two existing four-map sets');
 assert.equal(first.asphalt.map.colorSpace,THREE.SRGBColorSpace);assert.equal(first.asphalt.normalMap.colorSpace,THREE.NoColorSpace);
 let disposed=0;for(const map of owned)map.addEventListener('dispose',()=>disposed++);
 first.dispose();first=null;assert.equal(disposed,8,'owned maps retire exactly once');
 const borrowed={color:new THREE.Texture(),normal:new THREE.Texture(),surface:new THREE.Texture()};
 let borrowedDisposals=0;for(const map of Object.values(borrowed))map.addEventListener('dispose',()=>borrowedDisposals++);
 const production=createPavementMaterials(uniforms,{asphaltMaps:borrowed}),a=production.asphalt;
 assert.equal(a.map,borrowed.color);assert.equal(a.normalMap,borrowed.normal);assert.equal(a.roughnessMap,borrowed.surface);
 assert(a.userData.scannedPavement);assert(!production.concrete.userData.scannedPavement);
 assert(a.bumpMap&&!Object.values(borrowed).includes(a.bumpMap),'weathered crack height stays independently owned');
 const own=new Set([production.concrete.map,production.concrete.normalMap,production.concrete.roughnessMap,production.concrete.bumpMap,a.bumpMap]);
 assert.equal(own.size,5,'production drops three redundant 512 maps without allocating another scanned set');
 let ownDisposals=0;for(const map of own)map.addEventListener('dispose',()=>ownDisposals++);
 const clone=a.clone();assert.equal(clone.map,borrowed.color);clone.dispose();production.dispose();
 assert.equal(ownDisposals,5);assert.equal(borrowedDisposals,0,'pavement retirement cannot destroy highway textures');
 for(const map of Object.values(borrowed))map.dispose();assert.equal(borrowedDisposals,3);
 console.log(JSON.stringify({passed:true,fallbackPavementTextures:8,productionOwnedTextures:5,productionBorrowedMaps:3,mapSize:512,checks:['native coat and aggregate graph','retained normal and bump maps','live pavement weather','deterministic maps','shared maps and disposal'],pixelGate:'native material/gameplay capture still required'}));
}finally{first?.dispose();second?.dispose();world.roadMaterial.dispose();texture.dispose();}
