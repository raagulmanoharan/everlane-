import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {Document,NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {cloneDocument,dedup,prune,meshopt,simplify,transformMesh,mergeDocuments,weld,unpartition} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';

// Explicit private acquisition input; no downloads, purchases, or asset
// substitution. Source hashes must match the receipt before processing.
const [sourceRoot,outputRoot]=process.argv.slice(2);
if(!sourceRoot||!outputRoot)throw Error('Usage: node prepare-megascans.mjs PRIVATE_ACQUISITION_DIR PRIVATE_RUNTIME_DIR');
const receipts=JSON.parse(await fs.readFile(path.join(sourceRoot,'acquisition.json'),'utf8'));
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const settings={
 'mossy-rock':{near:1500,edge:512},'coastal-shelf':{near:6000,edge:1024},
 'fallen-tree':{near:4000,edge:1024},'concrete-barrier':{near:1200,edge:512},'rusty-barrel':{near:1000,edge:512},
};
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const triangles=d=>d.getRoot().listMeshes().reduce((sum,m)=>sum+m.listPrimitives().reduce((n,p)=>n+(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3,0),0);
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const manifest={schemaVersion:1,license:'Fab Standard License (separate from project code)',licenseUrl:'https://www.fab.com/eula',sourceTier:'official low GLB',assets:{},bytes:0,estimatedTextureBytes:0};
await fs.mkdir(outputRoot,{recursive:true});
for(const receipt of receipts){
 if(!receipt.acquired||receipt.price!==0||!settings[receipt.id])throw Error('Unqualified acquisition: '+receipt.id);
 const source=await fs.readFile(path.join(sourceRoot,'source',receipt.id,receipt.filename));
 if(hash(source)!==receipt.sha256)throw Error('Source hash mismatch: '+receipt.id);
 const doc=await io.readBinary(source),root=doc.getRoot(),nodes=root.listNodes().filter(n=>n.getMesh());
 if(nodes.length!==1||nodes[0].getMesh().listPrimitives().length!==1)throw Error('Expected one opaque primitive: '+receipt.id);
 const mesh=nodes[0].getMesh(),primitive=mesh.listPrimitives()[0],material=primitive.getMaterial();
 if(material.getAlphaMode()!=='OPAQUE')throw Error('Unexpected alpha material');
 transformMesh(mesh,nodes[0].getWorldMatrix());
 const positions=primitive.getAttribute('POSITION').getArray(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<positions.length;i++){if(!Number.isFinite(positions[i]))throw Error('Invalid position');const axis=i%3;min[axis]=Math.min(min[axis],positions[i]);max[axis]=Math.max(max[axis],positions[i]);}
 const dimensions=min.map((v,i)=>max[i]-v),matrix=[...identity];matrix[12]=-(min[0]+max[0])/2;matrix[13]=-min[1];matrix[14]=-(min[2]+max[2])/2;transformMesh(mesh,matrix);
 for(const n of root.listNodes())n.dispose();for(const scene of root.listScenes())scene.dispose();
 doc.createScene('prop').addChild(doc.createNode('prop').setMesh(mesh));
 // Outside surfaces of the closed meshes and embedded open scans are enough.
 material.setDoubleSided(false);
 let textureBytes=0;const textures=[];
 for(const tex of root.listTextures()){
  const color=tex===material.getBaseColorTexture(),normal=tex===material.getNormalTexture(),edge=color?settings[receipt.id].edge:normal?Math.min(768,settings[receipt.id].edge):512;
  const pipeline=sharp(Buffer.from(tex.getImage())).resize({width:edge,height:edge,fit:'inside',withoutEnlargement:true}).removeAlpha();
  const encoded=await(color?pipeline.jpeg({quality:87,chromaSubsampling:'4:4:4'}):pipeline.png({compressionLevel:9})).toBuffer({resolveWithObject:true});
  tex.setImage(encoded.data).setMimeType(color?'image/jpeg':'image/png').setURI('');
  const bytes=Math.ceil(encoded.info.width*encoded.info.height*4*4/3);textureBytes+=bytes;
  textures.push({role:color?'baseColor':normal?'normal':'AO-roughness-metalness',width:encoded.info.width,height:encoded.info.height,encodedBytes:encoded.data.length,estimatedDecodedMipBytes:bytes});
 }
 const sourceTriangles=triangles(doc),combined=new Document(),scene=combined.createScene('levels'),lods=[];
 for(let level=0;level<3;level++){
  const lod=cloneDocument(doc),target=Math.min(sourceTriangles,settings[receipt.id].near)*[1,.45,.16][level];
  await lod.transform(weld());
  if(target<sourceTriangles)await lod.transform(simplify({simplifier:MeshoptSimplifier,ratio:target/sourceTriangles,error:[.008,.02,.06][level],lockBorder:receipt.id!=='concrete-barrier'}));
  const count=triangles(lod);if(level===0&&count>settings[receipt.id].near)throw Error('Near triangle ceiling exceeded: '+receipt.id+' '+count);
  const mapped=mergeDocuments(combined,lod),sourceNode=lod.getRoot().listNodes().find(n=>n.getMesh()),node=mapped.get(sourceNode);node.setName(receipt.id+'-lod'+level);scene.addChild(node);
  for(const other of combined.getRoot().listScenes())if(other!==scene)other.dispose();lods.push(count);
 }
 combined.getRoot().setDefaultScene(scene);
 await combined.transform(dedup(),prune(),unpartition(),meshopt({encoder:MeshoptEncoder,level:'high'}));
 const filename=receipt.id+'.glb',bytes=Buffer.from(await io.writeBinary(combined));
 await fs.writeFile(path.join(outputRoot,filename),bytes);
 manifest.assets[receipt.id]={file:filename,bytes:bytes.length,sha256:hash(bytes),sourceSha256:receipt.sha256,listingUrl:receipt.listingUrl,sourceTriangles,dimensionsMetres:dimensions,lodTriangles:lods,textures,estimatedTextureBytes:textureBytes};
 manifest.bytes+=bytes.length;manifest.estimatedTextureBytes+=textureBytes;
 console.log(receipt.id,JSON.stringify({bytes:bytes.length,dimensionsMetres:dimensions,lods,texturesMiB:textureBytes/1048576}));
}
if(manifest.bytes>8*1024*1024||manifest.estimatedTextureBytes>46*1024*1024)throw Error('Pilot package budget exceeded');
await fs.writeFile(path.join(outputRoot,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('PACKAGE',manifest.bytes,'bytes;',manifest.estimatedTextureBytes,'estimated texture bytes');
