import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createRoutePlanner,traceRoute} from '../src/county-route-planner.js';
import {laneDashes,noPassingZone} from '../src/road-marking-geometry.js';

const atlas=readAtlas(), index=atlas.manifest.roads.map(r=>{
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=r.start;i<r.start+r.count;i++){
    const x=atlas.points[i*8],z=atlas.points[i*8+2];
    bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z);
    bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z);
  }
  return {r,bounds};
});
const plan=createRoutePlanner(atlas,index);
const origin={...atlas.trunkAt(180),z:180};
const direct=plan(origin,{...atlas.trunkAt(280),z:280});
assert.equal(direct.legs.length,1);
assert(Math.abs(direct.metres-100)<2,'partial highway length');
assert.equal(plan(origin,origin).metres,0);
let longest=0;
for(const district of atlas.manifest.districts.slice(0,6)){
 const route=plan(origin,{x:district.x,z:district.z});
 assert(route && route.metres>0,district.name);
 longest=Math.max(longest,route.metres);
 let prior=null;
 for(const {arc} of route.legs){
  if(prior){
   assert.equal(prior.to,arc.from);
   assert(prior.exit.x*arc.enter.x+prior.exit.z*arc.enter.z>=Math.cos(25*Math.PI/180));
  }
  prior=arc;
 }
 let last,metres=0;
 traceRoute({
  moveTo(x,y){last=[x,y];},
  lineTo(x,y){metres+=Math.hypot(x-last[0],y-last[1]);last=[x,y];}
 },route);
 assert.deepEqual(last,[route.x,-route.z]);
 assert(Math.abs(metres-route.metres)<route.metres*.002,'drawn line follows the route');
 const back=plan({x:route.x,z:route.z},origin);
 assert(back && Math.abs(back.metres-route.metres)<1,'route is continuous in reverse');
}
const seams=[-12,-8,0,1,3,5,13,24,33,36];
let length=0;
for(let i=1;i<seams.length;i++){
 const start=seams[i-1],end=seams[i];
 for(const [a,b] of laneDashes(start,end)){
  assert(a>=0&&a<b&&b<=1);
  length+=(end-start)*(b-a);
 }
}
assert(Math.abs(length-16)<1e-7,'exact four-metre dashes across irregular tile seams');
const ordinary={county:true,width:8,role:'county',fromS:1,toS:9,points:[[0,0,0],[8,0,0],[0,0,8],[8,0,8]]};
assert(!noPassingZone(ordinary));
assert(noPassingZone({...ordinary,structure:'deck'}));
assert(noPassingZone({...ordinary,points:[...ordinary.points.slice(0,3),[8,0,9]]}));
console.log({districts:6,longest,dashCoverage:length});
