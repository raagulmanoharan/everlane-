import assert from 'node:assert/strict';import * as THREE from 'three';
import {World} from '../src/world.js';import {addNeighborhoodWear} from '../src/neighborhood-streets.js';
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const mat=new THREE.MeshStandardMaterial(),w=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,treeCache:new Map(),buildingCache:new Map(),buildingKit:{yardPatch:mat.clone(),townTrim:mat.clone()},roadsideDark:mat.clone(),roadsideMetal:mat.clone()});
let services=0,geometries=0;for(const style of ['old_service_town','village']){
 const start=w.settlementStart(style);
 for(let z=Math.round(start/64)*64-128;z<start+128;z+=64){
  const group=new THREE.Group();group.userData.ownedGeometries=[];addNeighborhoodWear(w,0,z,group);services+=group.userData.neighborhoodWear?.services||0;
  for(const geometry of group.userData.ownedGeometries){assert([...geometry.attributes.position.array].every(Number.isFinite));geometries++;geometry.dispose();}
 }
}
assert(services>0);assert(geometries>0);mat.dispose();console.log(JSON.stringify({passed:true,services,geometries}));
