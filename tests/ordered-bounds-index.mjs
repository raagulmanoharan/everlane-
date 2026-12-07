import assert from 'node:assert/strict';
import {createOrderedBoundsIndex} from '../src/ordered-bounds-index.js';

const records=Array.from({length:1024},(_,i)=>{
 const x=(i%32)*17-240,z=Math.floor(i/32)*21-310,w=1+i%7;
 return {id:i,ax:x,az:z,bx:x+5+(i%3),bz:z+9,width:w};
});
const bounds=r=>[Math.min(r.ax,r.bx)-r.width/2,Math.max(r.ax,r.bx)+r.width/2,Math.min(r.az,r.bz)-r.width/2,Math.max(r.az,r.bz)+r.width/2];
const index=createOrderedBoundsIndex(records,bounds);
assert(index.bytes<records.length*44,'compact hierarchy has bounded numeric storage');
let queries=0,visits=0;
const clearance=(r,x,z)=>{
 const dx=r.bx-r.ax,dz=r.bz-r.az,t=Math.max(0,Math.min(1,((x-r.ax)*dx+(z-r.az)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-r.ax-dx*t,z-r.az-dz*t)-r.width/2;
};
for(let z=-340;z<=400;z+=13.1)for(let x=-260;x<=330;x+=11.3){
 const range={padding:64};let actual=Infinity,expected=Infinity,actualId=null,expectedId=null,last=-1;
 for(const r of records){const d=clearance(r,x,z);if(d<expected&&d<=64){expected=d;expectedId=r.id;}}
 for(const r of index.query(x,z,range)){
  assert(r.id>last,'original record order is preserved');last=r.id;visits++;
  const d=clearance(r,x,z);if(d<actual&&d<=64){actual=d;actualId=r.id;range.padding=actual+1e-8;}
 }
 let visited=Infinity,visitedId=null;const visitRange={padding:64};index.visit(x,z,visitRange,r=>{const d=clearance(r,x,z);if(d<visited&&d<=64){visited=d;visitedId=r.id;visitRange.padding=d+1e-8;}});assert.equal(visited,expected);assert.equal(visitedId,expectedId);
 assert.equal(actual,expected);assert.equal(actualId,expectedId,'equal distances retain original identity');queries++;
}
assert(visits<queries*records.length*.15,'sparse queries reject most unrelated segments without thinning records');
for(const padding of [-3,-.1,0,1e-8,3,64])for(const x of [-1e5,0,records[0].ax,1e5]){
 const expected=records.filter(r=>{const b=bounds(r);return !(x<b[0]-padding||x>b[1]+padding||0<b[2]-padding||0>b[3]+padding);});
 const hits=new Set(index.query(x,0,padding));for(const r of expected)assert(hits.has(r));
}
const precise=[{bounds:[100000.000001,100000.000002,-100000.000002,-100000.000001]}];
assert.deepEqual([...createOrderedBoundsIndex(precise,r=>r.bounds).query(100000.0000015,-100000.0000015)],precise,'narrow distant bounds retain double precision');
assert.deepEqual([...createOrderedBoundsIndex([],bounds).query(0,0)],[]);
assert.throws(()=>createOrderedBoundsIndex([],bounds,0),RangeError);
console.log(JSON.stringify({passed:true,queries,visitedFraction:visits/(queries*records.length),indexBytes:index.bytes,checks:['original tie order','negative clearance','dynamic search contraction','large coordinates','empty index','bounded storage']}));

const nested=[];index.visit(0,0,2,r=>{const inner=[];index.visit(17,21,0,q=>inner.push(q.id));nested.push(r.id);assert.deepEqual(inner,[...index.query(17,21,0)].map(q=>q.id));});assert.deepEqual(nested,[...index.query(0,0,2)].map(q=>q.id),'nested visitors keep independent traversal state');
