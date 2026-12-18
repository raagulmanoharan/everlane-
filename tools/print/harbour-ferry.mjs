// Snapshot the original Lantern launch draw batches, without its camera-facing wake.
import * as T from 'three';
import {makeFerry} from '../../src/keeper-landing.js';

const boat=makeFerry().root.children[0],parts=[];
boat.traverse(o=>{
  if(!o.isMesh)return;
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
    const pose=new T.Matrix4(), col=new T.Color();
    if(o.isInstancedMesh){
      o.getMatrixAt(i,pose);
      o.getColorAt(i,col);
    }
    const g=o.geometry.clone().applyMatrix4(pose);
    const {position:p,color:c}=g.attributes;
    const tris=[];
    for(let j=0; j<g.index.count; j+=3)tris.push(Array.from(g.index.array.slice(j,j+3)));
    parts.push({v:Array.from(p.array),f:tris,colors:c?tris.map(([k])=>new T.Color().fromBufferAttribute(c,k).toArray()):[col.toArray()],emission:o.material.isMeshBasicNodeMaterial||o.material.type==='MeshBasicNodeMaterial'});
  }
});
process.stdout.write(JSON.stringify(parts));
