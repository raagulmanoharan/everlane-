import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createMeadowAtlas} from './meadow-atlas.js';

// The demo's three-cross grass tuft, refined with bent spans and fine blades.
// One shared asset for meadow and forest floor, never camera-facing billboards.
let asset;
export function shapeEZGrass(source){
 // Two vertical spans per card let wind bend the middle as well as the tips.
 // Preserve the EZ atlas and its three fixed crossing angles (12 triangles).
 const p=source.attributes.position,uv=source.attributes.uv,n=source.attributes.normal;
 if(p.count!==12)throw new Error('Unexpected EZ grass card layout');
 source.computeBoundingBox();const bottom=source.boundingBox.min.y,height=source.boundingBox.max.y-bottom;
 const positions=[],normals=[],uvs=[],indices=[];
 for(let card=0;card<3;card++){
  const start=positions.length/3,base=card*4;
  for(let row=0;row<3;row++)for(let side=0;side<2;side++){
   const t=row/2,a=base+side,b=a+2;
   const y=(THREE.MathUtils.lerp(p.getY(a),p.getY(b),t)-bottom)/height;
   positions.push(THREE.MathUtils.lerp(p.getX(a),p.getX(b),t)/height+Math.cos(card*2.1)*.10*y*y,y,THREE.MathUtils.lerp(p.getZ(a),p.getZ(b),t)/height+Math.sin(card*2.1)*.10*y*y);
   const normal=new THREE.Vector3(n.getX(a),.7,n.getZ(a)).normalize();normals.push(normal.x,normal.y,normal.z);
   uvs.push(THREE.MathUtils.lerp(uv.getX(a),uv.getX(b),t),THREE.MathUtils.lerp(uv.getY(a),uv.getY(b),t));
  }
  for(let row=0;row<2;row++){const a=start+row*2;indices.push(a,a+1,a+3,a,a+3,a+2);}
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(positions.length).fill(1),3));geometry.setIndex(indices);return geometry;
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
