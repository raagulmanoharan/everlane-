import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {CT_LIMITS,avenueTrees,crosstownStreet} from '../src/crosstown-street.js';
import {botanicalPlan} from '../src/botanical-plan.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {botanicalGeometry} from '../src/botanical-runtime.js';

const county=readAtlas(),seed=county.manifest.seedNumber;
const {west,east,north,south}=CT_LIMITS,tile=x=>64*Math.round(x/64);
const species=[{},{}],forms=new Map(),heights=[];
for(let x=tile(west);x<=east;x+=64)for(let z=tile(north);z<=south;z+=64){
 const trees=avenueTrees(county,x,z);
 assert.deepEqual(trees,avenueTrees(county,x,z),'streaming back in must retain the silhouette');
 const plans=crosstownStreet(county).at(x,z).filter(p=>p.kind==='tree');
 for(const t of trees){
  const p=botanicalPlan(t,seed);
  const side=species[plans.find(q=>q.id===t.id).seed%2];
  side[p.species]=(side[p.species]||0)+1;
  forms.set(p.preset,p);
  heights.push(t.height);
 }
}
for(const side of species){
 assert.equal(Object.keys(side).length,3,'both verges need all three broadleaf species');
 assert(Math.max(...Object.values(side))<.7*Object.values(side).reduce((a,b)=>a+b));
}
assert.equal(forms.size,4);
assert.equal(heights.length,124,'keep all original street tree roots');
assert(Math.max(...heights)-Math.min(...heights)>8);
let checked=0;
// Compare the transferable WebGPU buffers, including zero padding and
// quantization, against Three's original conversion of the compact format.
for(const p of forms.values()){
 const a=generateBotanical(p.options,'both'),b=generateBotanical(p.options,'both',{webgpu:true});
 for(const lod of ['full','far'])for(const part of ['bark','foliage']){
  const data=b[lod][part];
  const expected=botanicalGeometry(a[lod][part],{alignedNormals:true});
  const actual=botanicalGeometry(data,{alignedNormals:true});
  for(const [name,attribute]of Object.entries(expected.attributes)){
   const match=actual.getAttribute(name);
   assert.equal(match.itemSize,attribute.itemSize);assert.equal(match.normalized,attribute.normalized);
   assert.deepEqual(match.array,attribute.array);assert.equal(match.array,data[name]);
  }
  assert.deepEqual(actual.index.array,expected.index.array);checked++;
  expected.dispose();actual.dispose();
 }
}
console.log(JSON.stringify({species,canopies:heights.length,minHeight:Math.min(...heights),maxHeight:Math.max(...heights),layoutsChecked:checked}));
