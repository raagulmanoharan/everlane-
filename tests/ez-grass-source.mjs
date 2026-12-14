import {readFileSync} from 'node:fs';
import * as THREE from 'three';

// Decode the shipped binary's original vertex streams without a DOM/image decoder.
export function grassSource(){
 const file=readFileSync(new URL('../public/assets/ez-tree-v2/grass.glb',import.meta.url));
 const length=file.readUInt32LE(12),doc=JSON.parse(file.subarray(20,20+length));
 const primitive=doc.meshes[0].primitives[0];
 function attribute(index){
  const accessor=doc.accessors[index],view=doc.bufferViews[accessor.bufferView];
  const size={VEC3:3,VEC2:2,SCALAR:1}[accessor.type],ArrayType={5126:Float32Array,5123:Uint16Array}[accessor.componentType];
  const offset=file.byteOffset+28+length+(view.byteOffset||0)+(accessor.byteOffset||0);
  return new THREE.BufferAttribute(new ArrayType(file.buffer,offset,accessor.count*size),size);
 }
 const geometry=new THREE.BufferGeometry().setIndex(attribute(primitive.indices));
 for(const [key,semantic] of [['position','POSITION'],['normal','NORMAL'],['uv','TEXCOORD_0']])
  geometry.setAttribute(key,attribute(primitive.attributes[semantic]));
 return geometry;
}
