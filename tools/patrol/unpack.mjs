// Unpack the existing meshopt game meshes for the Blender authoring step only.
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const dir='artifacts/archive';
mkdirSync(dir,{recursive:true});
await MeshoptDecoder.ready;
for(const asset of ['living-pine','living-oak-a','uploaded-car']){
 const glb=readFileSync('public/assets/'+asset+'.glb');
 const n=glb.readUInt32LE(12), doc=JSON.parse(glb.subarray(20,20+n));
 const src=glb.subarray(28+n),chunks=[];
 let size=0;
 for(const view of doc.bufferViews){
  const ext=view.extensions?.EXT_meshopt_compression;
  let bytes=src.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
  if(ext){
   bytes=Buffer.alloc(ext.count*ext.byteStride);
   MeshoptDecoder.decodeGltfBuffer(bytes,ext.count,ext.byteStride,src.subarray(ext.byteOffset||0,(ext.byteOffset||0)+ext.byteLength),ext.mode,ext.filter);
   delete view.extensions.EXT_meshopt_compression;
  }
  view.buffer=0;view.byteOffset=size;view.byteLength=bytes.length;
  const padding=Buffer.alloc((4-bytes.length%4)%4);
  chunks.push(bytes,padding);size+=bytes.length+padding.length;
 }
 doc.buffers=[{byteLength:size}];
 for(const key of ['extensionsRequired','extensionsUsed'])doc[key]=doc[key].filter(s=>s!=='EXT_meshopt_compression');
 const header=Buffer.from(JSON.stringify(doc)),h=Buffer.alloc((header.length+3)&~3,32);header.copy(h);
 const start=Buffer.from(glb.subarray(0,20)),bin=Buffer.alloc(8);
 start.writeUInt32LE(28+h.length+size,8);start.writeUInt32LE(h.length,12);
 bin.writeUInt32LE(size);bin.write('BIN',4);
 writeFileSync(dir+'/'+asset+'.glb',Buffer.concat([start,h,bin,...chunks]));
}
writeFileSync(dir+'/observatory.glb',gunzipSync(readFileSync('public/assets/headlands/north_observatory.glb.gz')));
