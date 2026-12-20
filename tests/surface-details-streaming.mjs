import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import * as THREE from 'three';
import {buildSurfaceDetails,buildRocksNear,surfaceDetailsAt,createSurfaceDetails} from '../src/surface-details.js';
import {finishBuild} from '../src/cooperative.js';
import {createBankDetails} from '../src/bank-details.js';
import {usesReference,nodeTextures} from './helpers/node-graph.mjs';
import {World} from '../src/world.js';
import {oldGrowthPlanting,buildOldGrowthPlanting} from '../src/old-growth-grove.js';
import {sadHillTrees,buildSadHillTrees} from '../src/sad-hill-trees.js';

export function detailFixture(seed=731){
 const metrics={active:0,cancelled:0,completed:0,steps:0};
 return{seed,size:64,metrics,surfaceUniforms:{surfaceWetness:{value:.78},surfaceSnow:{value:0}},rockTexture:null,
  roadCenter:()=>0,roadHalfWidth:()=>8.1,regionAt:()=>({grassland:0}),ruralFieldAt:()=>({type:'barren'}),
  authored:()=>({near:()=>[],detailAllowed:()=>true}),county:{districts:{at:()=>({kind:'desert',weight:.7})}},
  waterAt:()=>false,groundcoverExcludes:(x,z)=>Math.abs(x)<8||z>120&&z<125,authoredExcludes:()=>false,
  buildingInfluence:()=>false,liminalExcludes:()=>false,branchExcludes:()=>false,buildingAccess:()=>false,bridgeAt:()=>false,
  roadClearance:x=>Math.abs(x)-8.1,groundHeightAt:(x,z)=>4+Math.sin(x*.02)*.2+Math.cos(z*.03)*.15,
  groundNormalAt:(x,z)=>new THREE.Vector3(0,Math.sin(x*.07+z*.03)>.82?.94:1,0),
  treesAt(){throw Error('Eager treesAt must never run when the cooperative placement generator exists');},
  *buildTreePlacements(cx,cz){
   metrics.active++;let complete=false;
   try{const trees=[];for(let i=0;i<16;i++){yield;metrics.steps++;trees.push({wx:cx*64+(i%4-1.5)*11,wz:cz*64+(Math.floor(i/4)-1.5)*11});}complete=true;return trees;}
   finally{metrics.active--;metrics[complete?'completed':'cancelled']++;}
  },
 };
}
export function detailSignature(world){
 // Keep the original rocks/puddles signature independent of the later fern
 // field. Verify the dry fixture still has no river-bank plants separately.
 const cells=[[1,0],[2,1],[-1,2],[3,-1],[0,0],[0,1]].map(([x,z])=>{
  const {rocks,puddles,ferns}=surfaceDetailsAt(world,x,z);
  assert.deepEqual(ferns,[]);
  return {rocks,puddles};
 });
 return createHash('sha256').update(JSON.stringify(cells)).digest('hex');
}

function run(){
 const cancelled=detailFixture(),task=buildSurfaceDetails(cancelled,2,1);
 while(!cancelled.metrics.active)assert.equal(task.next().done,false);
 assert.equal(cancelled.detailCache.size,0,'a partially planned tile must never enter the cache');
 task.return();assert.equal(cancelled.metrics.active,0);assert.equal(cancelled.metrics.cancelled,1,'delegated tree task receives cancellation');assert.equal(cancelled.detailCache.size,0);
 const afterCancellation=finishBuild(buildSurfaceDetails(cancelled,2,1)),clean=detailFixture(),reference=surfaceDetailsAt(clean,2,1);
 assert.deepEqual(afterCancellation,reference,'cancellation and retry preserve every rock, root stone and puddle');
 assert.strictEqual(surfaceDetailsAt(cancelled,2,1),afterCancellation,'published tiles retain the shared visible/collision array');
 const interleaved=detailFixture(),a=buildSurfaceDetails(interleaved,1,0),b=buildSurfaceDetails(interleaved,1,0);let ar,br;
 do{if(!ar?.done)ar=a.next();if(!br?.done)br=b.next();}while(!ar.done||!br.done);
 assert.deepEqual(ar.value,br.value,'two requests interleaving the same seed cannot reseed the stones');
 const third=buildSurfaceDetails(interleaved,1,0);third.return();assert.deepEqual(interleaved.detailCache.get('1,0'),ar.value,'cancellation never deletes a completed peer result');
 const region=detailFixture(),rocks=finishBuild(buildRocksNear(region,70,80,96)),expected=[];
 for(let x=0;x<=4;x++)for(let z=-1;z<=3;z++)expected.push(...surfaceDetailsAt(region,x,z).rocks);
 assert.deepEqual(rocks,expected,'collision iterator retains original cell order and identical visible stones');
 const display=detailFixture(),details=createSurfaceDetails(display),group=new THREE.Group();group.userData.ownedGeometries=[];
 const build=details.build(group,2,1);build.next();assert.equal(group.children.length,0,'a partial tile has no published draw instances');build.return();assert.equal(group.children.length,0);
 finishBuild(details.build(group,2,1));const result=surfaceDetailsAt(display,2,1);assert.deepEqual(group.userData.surfaceDetails,{rocks:result.rocks.length,ferns:result.ferns.length,puddles:result.puddles.length});
 const rockMesh=group.children.find(o=>o.isInstancedMesh);assert.equal(rockMesh?.count||0,result.rocks.length);details.dispose();for(const g of group.userData.ownedGeometries)g.dispose();
 const bounded=detailFixture();for(let x=1;x<=180;x++)surfaceDetailsAt(bounded,x,0);assert(bounded.detailCache.size<=161,'retain the existing bounded detail cache');
 const signature=detailSignature(detailFixture());
 // The two bank meshes share a single weather-aware material. Changing
 // weather must use live bindings without rekeying the shader or texture set.
 const scans=Array.from({length:4},()=>new THREE.Texture());
 const [rockTexture,rockWeatheringTexture,mossMap,mossNormals]=scans;
 const {surfaceUniforms}=detailFixture();
 const bank=createBankDetails({rockTexture,rockWeatheringTexture,mossMap,mossNormals,fernMap:null,surfaceUniforms});
 const [firstStone,secondStone]=[0,1].map(cx=>{
   const tile=new THREE.Group();
   bank.populate(tile,[{x:64*cx,y:4,z:1,radius:2,rotation:1}],[],cx,0);
   assert.equal(tile.children.length,1);
   return tile.userData.outcrops.material;
 });
 assert.equal(firstStone,secondStone);
 assert.equal(firstStone.map,mossMap);assert.equal(firstStone.normalMap,mossNormals);
 const bindings=nodeTextures(firstStone);
 assert(bindings.has(rockTexture)&&bindings.has(rockWeatheringTexture));
 assert([...bindings].every(map=>scans.includes(map)),'outcrops must reuse the terrain and moss scans');
 const {surfaceWetness,surfaceSnow}=surfaceUniforms;
 assert(usesReference(firstStone,surfaceWetness)&&usesReference(firstStone,surfaceSnow));
 const key=firstStone.customProgramCacheKey();
 for(const [wet,snow] of [[0,0],[1,0],[1,1]]){
   surfaceWetness.value=wet;surfaceSnow.value=snow;
   assert.equal(firstStone.customProgramCacheKey(),key);
 }
 bank.dispose();scans.forEach(t=>t.dispose());
 // Captured from the pre-refactor producer: 82 rocks and five puddles across
 // ordinary, tree-root, desert and roadside cells. Values and order both count.
 const legacySignature='20a3e7a8a818c25bd2ab22ea73f2b8dfa1d52b07572291cad32045c9ce899be5';
 assert.equal(signature,legacySignature,'cooperative refactor keeps the pre-change deterministic layout');
 const world=Object.assign(Object.create(World.prototype),{seed:42,size:64}),landmarks=[];
 for(const [id,build,sync,arg]of [['hollow_grove',buildOldGrowthPlanting,oldGrowthPlanting,42],['sad_hill',buildSadHillTrees,sadHillTrees,world]]){
  const plan=world.authored().plan(id),expected=sync(plan,arg),fresh={...plan},pending=build(fresh,arg);
  for(let i=0;i<20;i++)assert.equal(pending.next().done,false,'authored forest planning yields before completion');
  pending.return();const roots=finishBuild(build(fresh,arg));assert.deepEqual(roots,expected,'cancelled landmark planting restarts with the same complete rooted forest');
  assert.strictEqual(sync(fresh,arg),roots,'only complete immutable landmark plantings publish to cache');landmarks.push({id,trees:roots.length});
 }
 console.log(JSON.stringify({passed:true,signature,cancellation:true,interleaving:true,sharedVisibleCollisionArrays:true,cacheLimit:161,rockCount:rocks.length,landmarks}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
