import assert from 'node:assert/strict';
import {Tree} from '../src/vendor/ez-tree/tree.js';
import {variation,TREE_PRESETS} from '../src/botanical-plan.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {canopyExposure} from '../src/canopy-exposure.js';
import {TWIG_ERROR,TWIG_RADIUS} from '../src/branch-rings.js';
let triangles=0,revised=0,leaves=0,maxError=0,samples=0,branches=0;
for(const name of TREE_PRESETS)for(const seed of [41,7301]){
 const options=variation(name,seed),tree=new Tree();tree.options.copy(options);
 const source=tree.createGeometry(),a=generateBotanical(options,'full',{webgpu:true});
 let height=.01;
 for(const g of Object.values(source))for(let i=1;i<g.attributes.position.array.length;i+=3)height=Math.max(height,g.attributes.position.array[i]);
 const unit=10/height,b=a.bark;
 const projected=g=>g.attributes.position.array.map(v=>v*unit);
 assert.deepEqual(projected(source.leaves),a.foliage.position);
 assert.deepEqual(source.leaves.index.array,a.foliage.index);
 const shade=canopyExposure(source.leaves),positions=source.leaves.attributes.position;
 for(let i=0;i<positions.count;i++){
  const expected=Math.round(shade(positions.getX(i),positions.getY(i),positions.getZ(i))*255);
  assert.equal(a.foliage.canopy[i],Math.fround(expected/255));
 }
 leaves+=a.leafCount;
 const orig=projected(source.branches);
 let src=0,dst=0,indices=0;
 triangles+=source.branches.index.count/3;revised+=b.index.length/3;
 for(const branch of tree.skeleton.branches){
  const w=branch.segmentCount+1,n=branch.sections.length;
  let last=-1;
  for(let i=0;i<n;i++){
   const ring=(src+i*w)*3;
   let same=true;
   for(let j=0;j<w*3;j++)if(orig[ring+j]!==b.position[dst*3+j]){same=false;break;}
   if(!same){assert(i>0&&i<n-1&&branch.baseRadius*unit<TWIG_RADIUS);continue;}
   if(i){
    for(let s=last+1;s<i;s++)for(let j=0;j<w;j++){
     const t=(s-last)/(i-last);
     let e=0;
     for(let k=0;k<3;k++){
      const p=dst*3+j*3+k;
      e+=((1-t)*b.position[p-w*3]+t*b.position[p]-orig[(src+s*w+j)*3+k])**2;
     }
     maxError=Math.max(maxError,Math.sqrt(e));samples++;
    }
    for(let v=dst-w;v<dst-1;v++)for(const expected of [v,v+w,v+1,v+1,v+w,v+w+1])assert.equal(b.index[indices++],expected);
   }
   dst+=w;last=i;
  }
  assert.equal(last,n-1);src+=w*n;branches++;
 }
 assert.equal(indices,b.index.length);assert.equal(dst,b.normal.length/4);assert.equal(dst,b.uv.length/2);
 assert.equal(dst,b.position.length/3);
 for(const g of Object.values(source))g.dispose();
}
assert(samples>0&&maxError<=TWIG_ERROR+1e-6);
assert(revised<triangles*.8);
console.log({branches,triangles,revised,leaves,samples,maxError});
