import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {createRenderBudget} from '../src/render-budget.js';
import {createSceneBudget} from '../src/performance-policy.js';
import {loadRoadMaterial} from '../src/road-material.js';
import {prepareHill} from '../src/crosstown-renderer.js';

function run(pixelsFirst,{cpuMs=6,minRatio=.75,interval=24,respond=false}={}){
 const scene=createSceneBudget({pixelsFirst});
 const quality=createRenderBudget(1,()=>{},{minRatio});
 const changes=[];
 let lastTier=1,lastRatio=1;
 for(let elapsed=0;elapsed<14000;){
  const ms=respond&&lastRatio<1?18:interval;
  elapsed+=ms;
  scene.update(ms,{cpuMs,baseRatio:1,ratio:lastRatio,minRatio});
  quality.update(ms,{cpuMs,allowReduction:scene.pixelReductionReady});
  const ratio=quality.state.ratio,tier=scene.state.tier;
  if(tier!==lastTier||ratio!==lastRatio)changes.push({elapsed,ratio,tier});
  lastTier=tier;lastRatio=ratio;
 }
 scene.reset();
 assert.equal(scene.pixelReductionReady,false);
 return changes;
}
const old=run(false),coast=run(true),responsive=run(true,{respond:true});
console.log({old,coast,responsive});
assert.equal(old[0].tier,2);
assert.equal(coast[0].tier,1);
assert.equal(coast[0].ratio,.9);
assert.equal(responsive.length,1);
assert(coast.some(event=>event.tier===3));
for(const options of [{cpuMs:22},{minRatio:1},{interval:63},{interval:16}]){
 assert.deepEqual(run(true,options),run(false,options));
}

for(const compact of [false,true]){
 let bytes=0,disposed=0,count=0;
 const loader={load(url,ready){
  assert.equal(url.startsWith('/assets/road-pbr/drive/'),compact);
  bytes+=statSync('public'+url).size;
  count++;
  ready();return {dispose(){disposed++;}};
 }};
 const maps=loadRoadMaterial({loader,compact});
 await maps.ready;
 assert.equal(count,3);
 if(compact)assert(bytes<3000000);
 maps.dispose();
 assert.equal(disposed,3);
}

const urls=[];
globalThis.document={};
const world={county:{manifest:{crosstown:{}}},textureLoader:{async loadAsync(url){urls.push(url);return {};}}};
try{
 await prepareHill(world,true);
 for(let i=0;i<5;i++)assert.equal(world.ensureHill({x:-30502,z:-43084}),undefined);
 assert.equal(urls.length,1);
 assert(urls[0].endsWith('succession.webp'));
 assert.equal(world.hill,undefined);
}finally{delete globalThis.document;}
console.log('Greywater policy, shared planter texture and asphalt delivery passed');
