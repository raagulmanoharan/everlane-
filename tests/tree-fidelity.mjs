import assert from 'node:assert/strict';
import {forestAtlasEntry,forestAtlasEntries,FOREST_ATLAS} from '../src/forest-atlas.js';
import {TREE_PRESETS,botanicalAppearance,variation} from '../src/botanical-plan.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {botanicalGeometry} from '../src/botanical-runtime.js';
import {buildNaturalGrove} from '../src/tree-groves.js';
import {finishBuild} from '../src/cooperative.js';

const entries=forestAtlasEntries();assert.equal(entries.length,24);
assert.equal(new Set(entries.map(e=>e.preset)).size,TREE_PRESETS.length);
for(const preset of TREE_PRESETS)for(const seed of [0,1,99,2147483647]){
 const entry=entries[forestAtlasEntry(preset,seed)];assert.equal(entry.preset,preset,'each real preset keeps its own age/species silhouette');assert.equal(entry.variant,seed%2);
}
assert.equal(FOREST_ATLAS.columns*FOREST_ATLAS.rows,entries.length*FOREST_ATLAS.views);
let leaves=0,undersides=0,uppersides=0,maxNormalError=0,extraBytes=0;
for(const preset of ['Oak Small','Oak Large','Ash Medium','Aspen Small','Pine Small','Pine Large']){
 const pair=generateBotanical(variation(preset,7301),'both');
 for(const level of ['full','far']){
  const d=pair[level].foliage,g=botanicalGeometry(d);
  assert(d.snowNormal instanceof Int8Array);assert.equal(d.snowNormal.byteLength,d.position.length,'three bytes per leaf vertex');
  assert(g.attributes.snowNormal.normalized);g.dispose();extraBytes+=d.snowNormal.byteLength;
  for(let i=0;i<d.position.length;i+=12){
   const p=d.position,a=[p[i+3]-p[i],p[i+4]-p[i+1],p[i+5]-p[i+2]],b=[p[i+6]-p[i],p[i+7]-p[i+1],p[i+8]-p[i+2]];
   const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=Math.hypot(...n)||1;
   for(let k=0;k<3;k++){const error=Math.abs(n[k]/length-d.snowNormal[i+k]/127);maxNormalError=Math.max(maxNormalError,error);assert(error<=1/254+.00001,'stored physical normal follows triangle winding');}
   for(let vertex=1;vertex<4;vertex++)assert.deepEqual(d.snowNormal.slice(i,i+3),d.snowNormal.slice(i+vertex*3,i+vertex*3+3),'one leaf plane keeps a coherent upper face');
   const up=d.snowNormal[i+1]/127;
   if(up>.12){uppersides++;assert(-up<.12,'opposite underside cannot also accumulate snow');}
   if(up<-.12){undersides++;assert(-up>.12,'only the opposite, upward side is snow-facing');}
   leaves++;
  }
 }
}
assert(uppersides>100&&undersides>100,'test covers both leaf orientations rather than only upper crown normals');

// A high deck must not erase a whole grove by X/Z alone. Trees tall enough to
// intersect it remain excluded, while fitting young trees retain their group.
const cutoff=18,world={seed:37,county:{inside:()=>true,districts:{influence:()=>false}},
 regionAt:()=>({grassland:0,conifers:.35,weights:{mountain:0}}),forestAt:()=>1,roadCenter:()=>0,roadHalfWidth:()=>8,roadHeight:()=>30,
 groundHeightAt:()=>30,heightAt:()=>30,waterAt:()=>false,siteAt:()=>({active:false}),
 roadClearance:(x,z,height)=>height>=cutoff?-5:100,signTreeExcludes:(x,z,height)=>height>=cutoff,
 surfaceContext:()=>({excludes:(x,z,{height})=>height>=cutoff}),
 discoveryExcludes:()=>{throw new Error('Flat county footprint must not be used for tree clearance');},discoveryPlansNear:()=>[],
 authored:()=>({treeExcludes:()=>false}),neighborhoodLaneAt:()=>false,buildingInfluence:()=>false,liminalExcludes:()=>false,branchExcludes:()=>false,flyoverSignExcludes:()=>false};
let fitting=0;
for(let z=-3;z<=3;z++)for(let x=1;x<=5;x++)for(const tier of ['near','far']){
 const trees=finishBuild(buildNaturalGrove(world,x,z,tier));
 for(const t of trees){assert(botanicalAppearance(t,world.seed).height<cutoff);fitting++;}
}
assert(fitting>100,'height-aware exclusion retains coherent groups of fitting trees');
console.log(JSON.stringify({passed:true,presets:TREE_PRESETS.length,atlasForms:entries.length,leafPlanes:leaves,maxNormalError,uppersides,undersides,extraBytesTested:extraBytes,treesFittingBelowDeck:fitting}));
