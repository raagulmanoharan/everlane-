import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createMeadowAtlas} from './meadow-atlas.js';

// Distant ground cover uses separated curved ribbons, not three large planes
// crossing through one point. The admitted EZ image remains the shared atlas.
let asset;
export function shapeEZGrass(source){
 if(!source?.attributes?.position)throw new Error('EZ grass requires source geometry');
 const positions=[],normals=[],uvs=[],indices=[],ribbonOffsets=[];
 for(let ribbon=0;ribbon<6;ribbon++){
  const start=positions.length/3,angle=ribbon*2.399963+.23,rootAngle=angle+1.15;
  const rootX=Math.cos(rootAngle)*(.12+(ribbon%3)*.065),rootZ=Math.sin(rootAngle)*(.12+(ribbon%3)*.065);
  // The reduced root count needs overlapping opaque leaf area, not shorter
  // copies of the photograph. Retain tall tufts under winter compression.
  const width=.64+(ribbon%3)*.08,height=.82+(ribbon%4)*.055,lean=.13+(ribbon%2)*.07;
  for(const [t,side]of [[0,-1],[0,1],[.53,-1],[.53,1],[1,0]]){
   const bend=lean*t*t,half=width*.5*(1-t*.60),x=rootX+Math.cos(angle)*bend,z=rootZ+Math.sin(angle)*bend;
   positions.push(x-Math.sin(angle)*half*side,height*t,z+Math.cos(angle)*half*side);
   // A shared geometric cross-section lets the cemetery narrow each ribbon
   // without collapsing the six separated roots into a single thin clump.
   ribbonOffsets.push(-Math.sin(angle)*half*side,Math.cos(angle)*half*side);
   const normal=new THREE.Vector3(Math.cos(angle)*.35,1,Math.sin(angle)*.35).normalize();normals.push(normal.x,normal.y,normal.z);
   uvs.push((side+1)/2,1-t);
  }
  indices.push(start,start+1,start+3,start,start+3,start+2,start+2,start+3,start+4);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('grassRibbonOffset',new THREE.Float32BufferAttribute(ribbonOffsets,2));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(positions.length).fill(1),3));geometry.setIndex(indices);return geometry;
}
export function loadEZGrass(){
 return asset ||= new GLTFLoader().loadAsync('/assets/ez-tree-v2/grass.glb').then(gltf=>{
  let mesh;gltf.scene.traverse(o=>{if(!mesh&&o.isMesh)mesh=o;});
  if(!mesh?.geometry||!mesh.material.map)throw new Error('EZ grass asset lacks geometry or texture');
  const geometry=shapeEZGrass(mesh.geometry);
  const map=createMeadowAtlas(mesh.material.map.image);mesh.material.map.dispose();
  gltf.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
  return {geometry,map};
 });
}
