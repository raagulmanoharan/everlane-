/** EZ-Tree branch grammar with small folded leaf/needle surfaces instead of crown cards. */
import fs from 'node:fs';import crypto from 'node:crypto';import * as THREE from 'three';
import {NodeIO} from '/tmp/vintage-optimizer/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/tmp/vintage-optimizer/node_modules/@gltf-transform/extensions/dist/index.js';
import {dedup,prune,weld,meshopt} from '/tmp/vintage-optimizer/node_modules/@gltf-transform/functions/dist/index.js';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from '/tmp/vintage-optimizer/node_modules/meshoptimizer/index.js';
const root=new URL('../../',import.meta.url).pathname;
globalThis.document={createElementNS:()=>({handlers:{},addEventListener(k,f){this.handlers[k]=f;},removeEventListener(){},set src(v){this._src=v;queueMicrotask(()=>this.handlers.load?.call(this));},get src(){return this._src},complete:true,width:1024,height:1024})};
const {Tree,TreePreset}=await import('@dgreenheck/ez-tree');await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});const manifest=[];
for(const [variant,seed] of [23399,3671,44166].entries()){
 const pine=variant===2,tree=new Tree(),sprays=[];tree.options.copy(TreePreset[pine?'Pine Large':'Oak Large']);tree.options.seed=seed;
 if(!pine){tree.options.branch.sections={0:8,1:5,2:3,3:2};tree.options.branch.segments={0:7,1:5,2:3,3:3};tree.options.branch.children={0:9,1:5,2:3};tree.options.leaves.count=30;}
 // Record real branch attachment points supplied by EZ-Tree.
 tree.generateLeaf=function(origin,orientation){sprays.push({origin:origin.clone(),orientation:orientation.clone(),seed:this.rng.random()});};tree.generate();
 const branchBounds=new THREE.Box3().setFromObject(tree.branchesMesh),unit=10/branchBounds.getSize(new THREE.Vector3()).y;
 tree.branchesMesh.geometry.scale(unit,unit,unit);
 const doc=await io.read(root+'public/assets/living-'+(pine?'pine':variant?'oak-b':'oak-a')+'.glb'),scene=doc.getRoot().listScenes()[0];
 const bark=doc.getRoot().listMaterials().find(m=>m.getAlphaMode()==='OPAQUE');
 const leafTexture=doc.createTexture('EZ-Tree photo foliage').setImage(fs.readFileSync(root+'node_modules/@dgreenheck/ez-tree/src/lib/assets/leaves/'+(pine?'pine':'oak')+'_color.png')).setMimeType('image/png');
 const leafMaterial=doc.createMaterial('Folded photo '+(pine?'needle sprays':'leaf sprays')).setBaseColorTexture(leafTexture).setBaseColorFactor([1,1,1,1]).setMetallicFactor(0).setRoughnessFactor(.88).setAlphaMode('MASK').setAlphaCutoff(.43).setDoubleSided(true);
 for(const n of [...scene.listChildren()])n.dispose();for(const m of [...doc.getRoot().listMeshes()])m.dispose();const buffer=doc.getRoot().listBuffers()[0];const counts={};
 function add(name,g,idx,mat){const prim=doc.createPrimitive().setMaterial(mat);for(const [a,b,t] of [['position','POSITION','VEC3'],['normal','NORMAL','VEC3'],['uv','TEXCOORD_0','VEC2']])prim.setAttribute(b,doc.createAccessor(name+b,buffer).setType(t).setArray(new Float32Array(g.attributes[a].array)));prim.setIndices(doc.createAccessor(name+'index',buffer).setType('SCALAR').setArray(new Uint32Array(idx)));scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));counts[name]=idx.length/3;}
 const bg=tree.branchesMesh.geometry,bidx=new Uint32Array(bg.index.array);const [bmid]=MeshoptSimplifier.simplify(bidx,new Float32Array(bg.attributes.position.array),3,Math.floor(bidx.length*.18/3)*3,.025,['Permissive']);add('bark high',bg,bmid,bark);add('bark medium',bg,bmid,bark);
 for(const high of [true,false]){
  const positions=[],uv=[],indices=[];
  function leaf(origin,rotation,L,W,fold){const base=positions.length/3;
    const points=[[-W*.5,0,0],[W*.5,0,0],[W*.5,L,0],[-W*.5,L,0],[0,L*.5,fold]];
    for(const [x,y,z]of points){const v=new THREE.Vector3(x,y,z).applyEuler(rotation).add(origin).multiplyScalar(unit);positions.push(v.x,v.y,v.z);uv.push(x/W+.5,y/L);}
    indices.push(base,base+1,base+4,base+1,base+2,base+4,base+2,base+3,base+4,base+3,base,base+4);
  }
  for(let i=0;i<sprays.length;i++){
   const s=sprays[i];if(!high&&i%2)continue;
   const number=1;
   for(let k=0;k<number;k++){
    const rotation=s.orientation.clone();rotation.z+=(k-number*.5)*.7;rotation.y+=k*2.399+s.seed*1.7;
    const origin=s.origin.clone();const offset=new THREE.Vector3(0,k*.30,0).applyEuler(s.orientation);origin.add(offset);
    const length=(pine?3.6:3.0)*(high?1:1.27)*(0.82+s.seed*.36),width=length*(pine?.76:.85);
    leaf(origin,rotation,length,width,width*.14);
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();add('canopy '+(high?'high':'medium'),g,indices,leafMaterial);
 }
 await doc.transform(dedup(),prune(),weld(),meshopt({encoder:MeshoptEncoder,level:'high'}));const file='public/assets/botanical-'+(pine?'pine':variant?'oak-b':'oak-a')+'.glb';await io.write(root+file,doc);const bytes=fs.readFileSync(root+file);manifest.push({file,seed,branchAttachments:sprays.length,triangles:counts,size:bytes.length,sha:crypto.createHash('sha1').update(bytes).digest('hex')});
}
fs.writeFileSync(root+'public/assets/botanical-trees.json',JSON.stringify(manifest,null,2));console.log(manifest);
