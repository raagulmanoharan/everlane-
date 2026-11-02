import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {billboardVariant} from '../src/billboards.js';
import {journeySurfaceCandidates} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';

const world=Object.assign(Object.create(World.prototype),{seed:2,size:64});
let minimumWidth=Infinity,maximumWidth=0,last;
for(let z=-100000;z<=0;z+=10){
  const width=world.roadHalfWidth(z);minimumWidth=Math.min(minimumWidth,width);maximumWidth=Math.max(maximumWidth,width);
  if(last!==undefined)assert(Math.abs(width-last)<.15,'trunk width must transition smoothly');last=width;
}
assert(minimumWidth<7.5&&maximumWidth>9.2,'county route retains narrow and highway sections');
const plan=world.authored().plan('north_observatory'),other=Object.assign(Object.create(World.prototype),{seed:2,size:64}).authored().plan(plan.id);
assert.deepEqual(plan.journey.nodes,other.journey.nodes,'connected-road nodes are deterministic');
assert.deepEqual(plan.journey.edges.map(e=>e.points),other.journey.edges.map(e=>e.points),'road geometry is deterministic');
const nodes=new Map(plan.journey.nodes.map(n=>[n.id,n])),highway=plan.journey.nodes.filter(n=>n.kind==='highway'),campus=plan.journey.nodes.filter(n=>n.kind==='campus');
assert(highway.length>=2&&campus.length>0,'route must connect the highway to a real campus and a distinct exit');
const visited=new Set([highway[0].id]);
for(let i=0;i<nodes.size;i++)for(const arc of plan.journey.graph.edges){
  assert(nodes.has(arc.from)&&nodes.has(arc.to),'graph has a dangling connection');
  if(visited.has(arc.from))visited.add(arc.to);if(visited.has(arc.to))visited.add(arc.from);
}
assert(campus.every(n=>visited.has(n.id))&&highway.every(n=>visited.has(n.id)),'destination and return must share a connected physical road network');
assert(Math.hypot(highway[0].x-highway.at(-1).x,highway[0].z-highway.at(-1).z)>80,'return joins a distinct highway location');
let samples=0;
for(const edge of plan.journey.edges){
  assert(edge.width>=7,'every offered vehicle branch has usable pavement');
  for(const q of edge.points.filter((_,i)=>i%5===0)){
    const v=sitePoint(plan,q.x,q.z),candidates=journeySurfaceCandidates(plan,v.x,v.z,{worldSpace:true});
    assert(candidates.some(s=>s.edge===edge.id&&s.distance<.1&&Math.abs(s.y-q.y)<.1),'surface index must preserve each road, including stacked levels');
    assert(world.authoredExcludes(v.x,v.z),'roads exclude vegetation');samples++;
  }
}
for(const junction of plan.journey.junctions){
  assert(world.buildingAccess(junction.side,junction.routeZ),'guardrail must open at actual highway connections');
  assert(junction.edge&&junction.node,'navigation must refer to real graph connections');
}
const signs=Array.from({length:32},(_,i)=>billboardVariant(42,i)),variants=new Set(signs.map(s=>JSON.stringify(s))).size;
assert(variants>25,'signs vary');
console.log(JSON.stringify({passed:true,width:[minimumWidth,maximumWidth],site:plan.id,nodes:nodes.size,surfaceSamples:samples,signVariants:variants}));
