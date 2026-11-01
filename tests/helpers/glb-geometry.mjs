import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

/** Inspect the real compressed asset without a DOM or texture loader. */
export async function readGLBGeometry(path,nodeName){
  const bytes=fs.readFileSync(path),length=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+length)),binary=bytes.subarray(28+length);
  await MeshoptDecoder.ready;const views=new Map();
  function view(index){
    if(views.has(index))return views.get(index);
    const v=doc.bufferViews[index],extension=v.extensions?.EXT_meshopt_compression;let data;
    if(extension){data=new Uint8Array(extension.count*extension.byteStride);MeshoptDecoder.decodeGltfBuffer(data,extension.count,extension.byteStride,binary.subarray(extension.byteOffset||0,(extension.byteOffset||0)+extension.byteLength),extension.mode,extension.filter);}
    else data=binary.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
    views.set(index,data);return data;
  }
  const types={5120:[Int8Array,'getInt8'],5121:[Uint8Array,'getUint8'],5122:[Int16Array,'getInt16'],5123:[Uint16Array,'getUint16'],5125:[Uint32Array,'getUint32'],5126:[Float32Array,'getFloat32']},sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  function attribute(index){
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],data=view(a.bufferView),[Type,get]=types[a.componentType],size=sizes[a.type],stride=v.byteStride||size*Type.BYTES_PER_ELEMENT;
    const values=new Type(a.count*size),reader=new DataView(data.buffer,data.byteOffset,data.byteLength);
    for(let i=0;i<a.count;i++)for(let j=0;j<size;j++)values[i*size+j]=reader[get]((a.byteOffset||0)+i*stride+j*Type.BYTES_PER_ELEMENT,true);
    const source=new THREE.BufferAttribute(values,size,!!a.normalized);
    if(size===1)return source;
    const floats=new Float32Array(values.length);for(let i=0;i<a.count;i++)for(let j=0;j<size;j++)floats[i*size+j]=source.getComponent(i,j);
    return new THREE.BufferAttribute(floats,size);
  }
  const node=doc.nodes.find(n=>n.name===nodeName),primitive=doc.meshes[node.mesh].primitives[0],geometry=new THREE.BufferGeometry();
  for(const [semantic,key] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv']])geometry.setAttribute(key,attribute(primitive.attributes[semantic]));
  geometry.setIndex(attribute(primitive.indices));
  const matrix=node.matrix?new THREE.Matrix4().fromArray(node.matrix):new THREE.Matrix4().compose(new THREE.Vector3().fromArray(node.translation||[0,0,0]),new THREE.Quaternion().fromArray(node.rotation||[0,0,0,1]),new THREE.Vector3().fromArray(node.scale||[1,1,1]));
  geometry.applyMatrix4(matrix);return geometry;
}
