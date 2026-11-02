import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {GROVES,groveBlueprint,buildNaturalGrove,connectedTrees} from '../src/tree-groves.js';
import {finishBuild} from '../src/cooperative.js';
import {createSettlementLots} from '../src/settlements.js';
import {blockLanes,neighborhoodPlantings} from '../src/residential-blocks.js';

function fixture(seed=37){return Object.assign(Object.create(World.prototype),{
 seed,size:64,boundary:()=>({offset:x=>x}),regionAt:()=>({grassland:0,conifers:.4,weights:{mountain:0}}),forestAt:()=>1,
 roadCenter:()=>0,roadHalfWidth:()=>8,roadHeight:()=>10,groundHeightAt:()=>10,heightAt:()=>10,
 waterAt:x=>x>180,siteAt:()=>({active:false}),signTreeExcludes:(x,z)=>x>45&&x<70&&z>-30&&z<30,
 discoveryExcludes:()=>false,neighborhoodLaneAt:(x,z)=>x>80&&x<90&&Math.abs(z)<70,
 buildingInfluence:(x,z)=>x>30&&x<50&&z>30&&z<50,liminalExcludes:()=>false,branchExcludes:()=>false,flyoverSignExcludes:()=>false,
 authored:()=>({treeExcludes:()=>false}),
});}
const w=fixture(),coords=[];for(let z=-4;z<=4;z++)for(let x=-4;x<=4;x++)coords.push([x,z]);
const collect=(world,list)=>list.flatMap(([x,z])=>world.treesAt(x,z)).sort((a,b)=>a.id.localeCompare(b.id)),trees=collect(w,coords);
assert(trees.length>1000);assert.equal(new Set(trees.map(t=>t.id)).size,trees.length,'chunk ownership never duplicates roots');
assert.deepEqual(trees,collect(fixture(),[...coords].reverse()),'chunk order cannot change grove identity, placement or species seeds');
for(const t of trees.filter(t=>Math.abs(t.wx)<192&&Math.abs(t.wz)<192)){
 assert(trees.some(b=>b!==t&&Math.hypot(b.wx-t.wx,b.wz-t.wz)<=GROVES.near.link),'no isolated trees after road/water/building cuts');
 assert(Math.abs(t.wx)>=13.4&&!w.waterAt(t.wx,t.wz)&&!w.signTreeExcludes(t.wx,t.wz)&&!w.neighborhoodLaneAt(t.wx,t.wz)&&!w.buildingInfluence(t.wx,t.wz),'all access and habitat exclusions remain clear');
}
const groups=new Map();for(const t of trees){const key=t.id.slice(0,t.id.lastIndexOf(':'));if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t);}
let crossing=0;for(const group of groups.values())if(group.every(t=>Math.abs(t.wx)<192&&Math.abs(t.wz)<192)){
 assert.equal(connectedTrees(group,GROVES.near.link).length,group.length,'exclusions cannot leave singleton/pair remnants');
 if(new Set(group.map(t=>`${Math.floor((t.wx+32)/64)},${Math.floor((t.wz+32)/64)}`)).size>1)crossing++;
}
const seamWorld=fixture();seamWorld.size=50;const seamTrees=collect(seamWorld,coords),seamGroups=new Map();for(const t of seamTrees){const key=t.id.slice(0,t.id.lastIndexOf(':'));if(!seamGroups.has(key))seamGroups.set(key,new Set());seamGroups.get(key).add(`${Math.floor((t.wx+25)/50)},${Math.floor((t.wz+25)/50)}`);}
crossing=[...seamGroups.values()].filter(g=>g.size>1).length;assert(crossing>0,'groves survive nonaligned chunk boundaries');
assert.equal(new Set(seamTrees.map(t=>t.id)).size,seamTrees.length);
for(const tier of ['near','far'])for(let seed=0;seed<20;seed++){
 const world=fixture(seed),blueprint=groveBlueprint(2,0,seed,tier),grove=finishBuild(buildNaturalGrove(world,2,0,tier));
 assert.deepEqual(blueprint,groveBlueprint(2,0,seed,tier));assert(grove.length<=GROVES[tier].maxTrees);
 assert.deepEqual(grove,connectedTrees(grove,GROVES[tier].link));
}
// Both caches stay bounded through long travel, including empty meadow stands.
const meadow=fixture();meadow.regionAt=()=>({grassland:1,conifers:0,weights:{mountain:0}});
for(const tier of ['near','far'])for(let x=0;x<GROVES.cacheLimit+25;x++)assert.deepEqual(finishBuild(buildNaturalGrove(meadow,x,0,tier)),[]);
assert.equal(meadow.groveCache.size,GROVES.cacheLimit);assert.equal(meadow.farGroveCache.size,GROVES.cacheLimit);
w.groveCache.clear();w.treeCache.clear();assert.deepEqual(collect(w,coords),trees,'revisits after eviction reconstruct the same stands');
assert.deepEqual(connectedTrees([{wx:0,wz:0},{wx:3,wz:0},{wx:6,wz:0},{wx:100,wz:0}],9).map(p=>p.wx),[0,3,6]);

// Backyard companions remain paired; residential seams validate whole copses
// against runtime exclusions before assigning trees across chunk borders.
let pairs=0,groves=0;
for(let seed=0;seed<40;seed++){
 const lots=createSettlementLots({id:'village:test',z:0,radius:180},seed,()=>0,()=>10),block=lots[0].neighborhood;
 for(const l of lots)if(l.housing){const ts=l.housing.trees;assert(ts.length===0||ts.length===2);if(ts.length){pairs++;assert(Math.hypot(ts[0].x-ts[1].x,ts[0].z-ts[1].z)<4.4);}}
 if(!block)continue;const lanes=blockLanes(block),all=[];
 for(let z=-3;z<=3;z++)for(let x=-3;x<=3;x++)all.push(...neighborhoodPlantings(lots,seed,x*64,z*64,()=>0,()=>8.1,lanes,t=>t.x<100).trees);
 assert.equal(new Set(all.map(t=>t.id)).size,all.length);
 for(const t of all.filter(t=>Math.abs(t.x)<150&&Math.abs(t.z)<150)){assert(t.x<100);assert(all.some(b=>b!==t&&Math.hypot(t.x-b.x,t.z-b.z)<=8),'no isolated residential trees after runtime exclusions or ownership clipping');groves++;}
}
assert(pairs>100&&groves>100);
console.log(JSON.stringify({passed:true,trees:trees.length,crossingGroves:crossing,yardPairs:pairs,residentialTrees:groves,cacheLimit:GROVES.cacheLimit}));
