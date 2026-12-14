import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Keep the original EZ Tree tuft, including the offset and angles of all
// three sprays. Its first copy survives the distance fade. The second grows
// alongside it, on a different axis. Both use the original glTF UVs.
let asset;
export function shapeEZGrass(source){
 if(source.attributes.position.count!==12||source.index?.count!==18)throw Error('Unexpected EZ Tree grass geometry');
 const tufts=[source.clone(),source.clone()];
 tufts[0].scale(.39,.49,.39).translate(-.11,0,.045);
 tufts[1].scale(.32,.32,.32).rotateY(1.34).translate(.22,0,-.09);
 const geometry=mergeGeometries(tufts);
 for(const tuft of tufts)tuft.dispose();
 const {position,normal}=geometry.attributes;
 const offsets=[],ids=[],n=new THREE.Vector3();
 for(let i=0;i<position.count;i++){
  const a=i-i%4;
  offsets.push(position.getX(i)-(position.getX(a)+position.getX(a+1))*.5,
    position.getZ(i)-(position.getZ(a)+position.getZ(a+1))*.5);
  ids.push(Math.floor(i/4));
  // Smooth across the three faces and retain local slope lighting.
  n.fromBufferAttribute(normal,i);n.y+=1.6;n.normalize();normal.setXYZ(i,n.x,n.y,n.z);
 }
 geometry.setAttribute('grassRibbonOffset',new THREE.Float32BufferAttribute(offsets,2));
 geometry.setAttribute('grassRibbonId',new THREE.Float32BufferAttribute(ids,1));
 geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(position.count*3).fill(1),3));
 geometry.computeBoundingSphere();geometry.boundingSphere.radius+=.25;
 return geometry;
}
export function loadEZGrass(){
 return asset ||= new GLTFLoader().loadAsync('/assets/ez-tree-v2/grass.glb').then(gltf=>{
  let mesh;gltf.scene.traverse(o=>{if(!mesh&&o.isMesh)mesh=o;});
  if(!mesh?.geometry||!mesh.material.map)throw new Error('EZ grass asset lacks geometry or texture');
  const geometry=shapeEZGrass(mesh.geometry),map=mesh.material.map;
  map.anisotropy=4;
  gltf.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
  return {geometry,map};
 });
}
