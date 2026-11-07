// Compare exact native target hashes and submission counts, never cloud FPS.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const [beforeFile,afterFile,output]=process.argv.slice(2);
if(!beforeFile||!afterFile||process.argv.length>5)throw Error('Usage: node tools/webgpu/compare-mirror-frames.mjs before/report.json after/report.json [comparison.json]');
const before=JSON.parse(fs.readFileSync(beforeFile,'utf8')),after=JSON.parse(fs.readFileSync(afterFile,'utf8'));
assert(before.passed&&after.passed,'both native fixture runs must pass');
const a=before.shots.find(shot=>shot.state?.cases)?.state,b=after.shots.find(shot=>shot.state?.cases)?.state;
assert(a&&b,'mirror fixture cases are required');
assert.deepEqual(a.lightPool,b.lightPool);assert.deepEqual(a.mapSize,[2048,2048]);assert.deepEqual(a.mapSize,b.mapSize);
assert.deepEqual(a.cases.map(c=>c.name),b.cases.map(c=>c.name));
const report={kind:'Deterministic native WebGPU submission/traversal counts and exact target hashes; not hardware FPS',baselineMirrorSource:before.mirrorBaselineCommit||null,lightPool:b.lightPool,mapSize:b.mapSize,cases:[],passed:false};
for(let i=0;i<a.cases.length;i++){
  const old=a.cases[i],next=b.cases[i],name=old.name;
  assert.equal(next.mirrorSubmissions,old.mirrorSubmissions,name+': keep every reflection');
  assert.deepEqual(next.mirrors,old.mirrors,name+': exact half-float mirror pixels');
  if(name!=='error')assert.equal(next.mainImageHash,old.mainImageHash,name+': exact main-view PNG');
  assert.deepEqual(next.floorCallbacks,old.floorCallbacks,name+': per-camera render callbacks');
  assert.deepEqual(next.lodLevels,old.lodLevels,name+': per-camera LOD behavior');
  assert.deepEqual(next.lodDraws,old.lodDraws,name+': actual per-camera LOD draws');
  for(const key of ['shadowAutoRestored','targetRestored','sceneAutoRestored','mirrorsVisible'])assert.equal(next[key],true,name+': '+key);
  const expected=name==='manual-explicit'?1:name==='manual-cached'?0:name==='error'?1:2;
  assert.equal(next.shadowSubmissions,expected,name+': native shadow submissions');
  assert.equal(next.matrixUpdates,name==='error'?1:2,name+': scene-transform walks');
  report.cases.push({name,beforeShadowSubmissions:old.shadowSubmissions,afterShadowSubmissions:next.shadowSubmissions,beforeMatrixUpdates:old.matrixUpdates,afterMatrixUpdates:next.matrixUpdates,exactMirrorTargets:name==='error'?null:true,exactMainImage:name==='error'?null:true,callbacksAndLODUnchanged:true,restoration:true});
}
const cold=a.cases.find(c=>c.name==='cold');assert.equal(cold.shadowSubmissions,4);assert.equal(cold.matrixUpdates,4);
for(const state of [a,b]){
  const controls=[['cold','shadow-off-cold'],['after-error','shadow-off']].map(([on,off])=>{
    const lit=state.cases.find(c=>c.name===on),unshadowed=state.cases.find(c=>c.name===off);
    assert(lit&&unshadowed,'explicit visible-shadow controls are required');
    return lit.mirrors.some((m,i)=>m.hash!==unshadowed.mirrors[i].hash);
  });
  assert(controls.some(Boolean),'the pixel comparison must exercise visible shadows');
}
report.visibleShadowControl=true;report.passed=true;
if(output){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
