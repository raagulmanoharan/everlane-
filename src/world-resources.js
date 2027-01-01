import * as THREE from 'three';
import {NATIVE_TREE_LAYER} from './render/foliage-views.js';
import {COUNTY_PATCH_CAPACITY} from './grass-cover.js';
import {finishBuild} from './cooperative.js';
import {disposeWaterUniforms} from './water-material.js';
import {cancelAuthoredSitePreparation} from './authored-site-streaming.js';

// Instance buffers are chunk-owned; grass geometry and materials are shared.
export function acquireGrass(world,capacity){
  world.grassPool ||= new Map();
  const pool=world.grassPool.get(capacity);
  const mesh=pool?.pop()||new THREE.InstancedMesh(world.grass.geometry,world.grass.material,capacity);
  if(!mesh.userData.grassPoolCapacity){
    mesh.layers.set(NATIVE_TREE_LAYER);
    mesh.userData.grassPoolCapacity=capacity;
    // WebGPU treats DynamicDrawUsage as an unconditional upload every render
    // pass (including mirrors/shadows). Roots only change on chunk reuse;
    // buildGrassCover already marks that write with needsUpdate.
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  }else world.reusedGrassBuffers=(world.reusedGrassBuffers||0)+1;
  mesh.geometry=world.grass.geometry;mesh.count=capacity;mesh.visible=true;
  mesh.receiveShadow=true;
  return mesh;
}

export function recycleGrass(world,mesh){
  const capacity=mesh.userData.grassPoolCapacity;
  if(!capacity){mesh.dispose();return;}
  world.grassPool ||= new Map();
  let pool=world.grassPool.get(capacity);
  if(!pool){pool=[];world.grassPool.set(capacity,pool);}
  mesh.removeFromParent();mesh.count=0;mesh.boundingSphere=null;
  if(pool.length<(capacity<=COUNTY_PATCH_CAPACITY?32:8))pool.push(mesh);else mesh.dispose();
}

export function releaseChunk(world,chunk){
  world.undergrowth?.release(chunk.group);
  world.scene.remove(chunk.group);
  const owned=new Set(),grass=[];
  chunk.group.traverse(object=>{
    if(world.mobile&&object.userData.surveyClue)world.authoredRenderer.releaseBillboard(object);
    for(const geometry of object.userData.ownedGeometries||[])owned.add(geometry);
    if(object.isInstancedMesh){
      if(object.userData.grassPoolCapacity)grass.push(object);
      else object.dispose();
    }
  });
  for(const mesh of grass)world.recycleGrass(mesh);
  for(const geometry of owned)geometry.dispose();
}

function disposeModel(model){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  model.traverse(object=>{
    if(object.geometry)geometries.add(object.geometry);
    for(const material of (Array.isArray(object.material)?object.material:object.material?[object.material]:[]))materials.add(material);
  });
  for(const material of materials){
    for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
    material.dispose();
  }
  for(const texture of textures)texture.dispose();
  for(const geometry of geometries)geometry.dispose();
}

export function disposeWorld(world){
  world.disposed=true;
  world.textureLoader?.dispose?.();
  cancelAuthoredSitePreparation(world);
  world.siteDetails?.dispose();
  world.headlandModels?.dispose();
  world.scannedProps?.dispose();
  world.countySilhouettes?.dispose();
  world.countySurfaceContext?.clear();
  world.roadPBR?.dispose();
  world.architecture?.dispose();
  world.forestImpostors?.dispose();
  world.backdrop?.dispose();
  world.skyAccess?.map.dispose();
  // Complete staged resources while their shared kits are still alive.
  if(world.chunkJob){world.release(world.chunkJob.ready?.value??finishBuild(world.chunkJob.task));world.chunkJob=null;}
  if(world.farJob){world.release(finishBuild(world.farJob.task));world.farJob=null;}
  world.farRequest=null;
  for(const chunk of world.chunks.values())world.release(chunk);
  world.chunks.clear();world.treeCache.clear();world.groveCache?.clear();world.farGroveCache?.clear();
  for(const instance of world.authoredSiteInstances?.values()||[])world.release(instance);
  world.authoredSiteInstances?.clear();
  world.hill?.dispose();world.pavements.dispose();world.buildingKit.dispose();world.liminalKit.dispose();
  world.discoveryRenderer.dispose();world.discoverySilhouettes?.dispose();
  world.authoredRenderer.dispose();world.authoredWayfinding.dispose();world.roadSignRenderer.dispose();
  world.buildingCache.clear();world.settlementCache?.clear();world.lotCellCache?.clear();
  world.vegetation.dispose();
  if(world.benchModel)disposeModel(world.benchModel);
  world.undergrowth.dispose();world.surfaceDetails.dispose();
  for(const material of world.placeSigns?.values()||[]){material.map.dispose();material.dispose();}
  for(const material of world.flyoverSigns?.values()||[]){material.map.dispose();material.dispose();}
  for(const material of Object.values(world.placePalette||{}))material.dispose();
  if(world.farTerrain)world.release({group:world.farTerrain});
  for(const pool of world.grassPool?.values()||[])for(const mesh of pool)mesh.dispose();
  world.grassPool?.clear();
  world.farSamples=null;
  for(const value of Object.values(world))if(value?.isMaterial||value?.isBufferGeometry||value?.isTexture)value.dispose();
  world.grass.geometry.dispose();world.grass.farGeometry?.dispose();world.grass.material.dispose();
  disposeWaterUniforms(world.waterUniforms);
}
