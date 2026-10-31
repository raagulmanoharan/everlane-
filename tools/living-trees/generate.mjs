/** CPU-only EZ-Tree export. Reuses the previously attributed bark material maps. */
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as THREE from 'three';
import {NodeIO} from '/tmp/vintage-optimizer/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/tmp/vintage-optimizer/node_modules/@gltf-transform/extensions/dist/index.js';
import {dedup,prune,weld,meshopt} from '/tmp/vintage-optimizer/node_modules/@gltf-transform/functions/dist/index.js';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from '/tmp/vintage-optimizer/node_modules/meshoptimizer/index.js';
const root=new URL('../../',import.meta.url).pathname;
// EZ-Tree's embedded image loader needs an image object; geometry generation does
// not need a canvas or renderer. Keep the original image bytes for GLB packaging.
globalThis.document={createElementNS:()=>({handlers:{},addEventListener(k,f){this.handlers[k]=f;},removeEventListener(){},set src(v){this._src=v;queueMicrotask(()=>this.handlers.load?.call(this));},get src(){return this._src},complete:true,width:1024,height:1024})};
const {Tree,TreePreset}=await import('@dgreenheck/ez-tree');
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const stats=[];
for(const [variant,seed] of [23399,3671,44166].entries()){
 const evergreen=variant===2;const tree=new Tree();tree.options.copy(TreePreset[evergreen?'Pine Large':'Oak Large']);tree.options.seed=seed;
 if(!evergreen){tree.options.branch.sections={0:8,1:5,2:3,3:2};tree.options.branch.segments={0:7,1:5,2:3,3:3};tree.options.branch.children={0:9,1:5,2:3};tree.options.leaves.count=24;tree.options.leaves.size*=1.15;tree.options.leaves.sizeVariance=.38;}
 // The conifer keeps its complete Pine Large branching/needle grammar.
 tree.generate();await Promise.resolve();
 const bounds=new THREE.Box3().setFromObject(tree),size=bounds.getSize(new THREE.Vector3()),scale=10/size.y;
 for(const part of [tree.branchesMesh,tree.leavesMesh])part.geometry.scale(scale,scale,scale);
 const leaf=tree.leavesMesh.geometry,pos=leaf.attributes.position,normal=leaf.attributes.normal,p=new THREE.Vector3(),centre=new THREE.Vector3(0,6.1,0);
 for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).sub(centre);p.y*=.65;p.normalize();normal.setXYZ(i,p.x,p.y,p.z);}
 const doc=await io.read(root+'public/assets/scenic-oak-'+(variant===1?'b':'a')+'.glb'),oldMeshes=doc.getRoot().listMeshes();
 const materials={bark:oldMeshes.find(m=>m.listPrimitives()[0].getMaterial().getAlphaMode()==='OPAQUE').listPrimitives()[0].getMaterial(),canopy:oldMeshes.find(m=>m.listPrimitives()[0].getMaterial().getAlphaMode()==='MASK').listPrimitives()[0].getMaterial()};
 if(variant===0||evergreen)fs.writeFileSync('/tmp/living-oak-leaf.png',Buffer.from(tree.leavesMesh.material.map.image.src.split(',')[1],'base64'));
 materials.canopy.getBaseColorTexture().setImage(fs.readFileSync('/tmp/living-oak-leaf.png')).setMimeType('image/png');materials.canopy.setBaseColorFactor([.87,.92,.76,1]).setEmissiveFactor([.025,.034,.012]);materials.bark.setBaseColorFactor([.75,.71,.62,1]);
 const scene=doc.getRoot().listScenes()[0];for(const node of [...scene.listChildren()])node.dispose();for(const mesh of oldMeshes)mesh.dispose();
 const buffer=doc.getRoot().listBuffers()[0],counts={};
 function add(name,geo,indices,material){const primitive=doc.createPrimitive().setMaterial(material);for(const [key,type,size] of [['position','POSITION','VEC3'],['normal','NORMAL','VEC3'],['uv','TEXCOORD_0','VEC2']])primitive.setAttribute(type,doc.createAccessor(name+' '+type,buffer).setType(size).setArray(new Float32Array(geo.attributes[key].array)));primitive.setIndices(doc.createAccessor(name+' indices',buffer).setType('SCALAR').setArray(new Uint32Array(indices)));scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));counts[name]=indices.length/3;}
 for(const [kind,part] of [['bark',tree.branchesMesh],['canopy',tree.leavesMesh]]){
  const geo=part.geometry,indices=new Uint32Array(geo.index.array);add(kind+' high',geo,indices,materials[kind]);
  if(kind==='bark'){const [simplified]=MeshoptSimplifier.simplify(indices,new Float32Array(geo.attributes.position.array),3,Math.floor(indices.length*.26/3)*3,.035,['Permissive']);add(kind+' medium',geo,simplified,materials[kind]);}
  else{
   // Whole leaf cards are sampled, never collapsed into a whole-tree billboard.
   // A small expansion conserves crown coverage while retaining the same branches.
   const reduced=geo.clone(),p=reduced.attributes.position,keep=[];
   for(let card=0;card<p.count/4;card++)if(Math.floor(card/2)%2===0){const start=card*4,c=new THREE.Vector3();for(let k=0;k<4;k++)c.add(new THREE.Vector3().fromBufferAttribute(p,start+k));c.multiplyScalar(.25);for(let k=0;k<4;k++){const q=new THREE.Vector3().fromBufferAttribute(p,start+k).sub(c).multiplyScalar(1.22).add(c);p.setXYZ(start+k,q.x,q.y,q.z);}keep.push(start,start+1,start+2,start,start+2,start+3);}
   add(kind+' medium',reduced,keep,materials[kind]);reduced.dispose();
  }
 }
 await doc.transform(dedup(),prune(),weld(),meshopt({encoder:MeshoptEncoder,level:'high'}));
 const file=evergreen?'public/assets/living-pine.glb':'public/assets/living-oak-'+(variant?'b':'a')+'.glb';await io.write(root+file,doc);stats.push({file,seed,triangles:counts,bytes:fs.statSync(root+file).size,height:10,leafTexture:1024,sha256:crypto.createHash('sha256').update(fs.readFileSync(root+file)).digest('hex'),sha1:crypto.createHash('sha1').update(fs.readFileSync(root+file)).digest('hex')});
}
fs.writeFileSync(root+'artifacts/living-tree-assets.json',JSON.stringify(stats,null,2)+'\n');console.log(JSON.stringify(stats,null,2));
