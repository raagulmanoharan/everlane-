// Exact native image/count proof against the first-pass mirror implementation.
// These diagnostic scenes are not gameplay captures or hardware FPS evidence.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const [beforeFile,afterFile,output]=process.argv.slice(2);
if(!beforeFile||!afterFile||process.argv.length>5)throw Error('Usage: node tools/webgpu/compare-frame-view-shadows.mjs before/report.json after/report.json [comparison.json]');
const before=JSON.parse(fs.readFileSync(beforeFile,'utf8')),after=JSON.parse(fs.readFileSync(afterFile,'utf8'));
assert(before.passed&&after.passed,'both native fixture runs must pass');
assert(before.mirrorBaselineModules?.['src/mirrors.js']&&before.mirrorBaselineModules?.['src/render/mirror-shadow-reuse.js'],'both baseline modules must be frozen independently of the candidate');
const a=before.shots.find(s=>s.state?.cases)?.state,b=after.shots.find(s=>s.state?.cases)?.state;
assert(a&&b);assert.deepEqual(a.lightPool,b.lightPool);assert.deepEqual(a.mapSize,[2048,2048]);assert.deepEqual(a.mapSize,b.mapSize);
assert.deepEqual(a.cases.map(c=>c.name),b.cases.map(c=>c.name));
const report={kind:'Native whole-view shadow submission/traversal counts and exact target hashes; not hardware FPS',baseline:before.mirrorBaselineCommit,baselineModules:before.mirrorBaselineModules,lightPool:b.lightPool,mapSize:b.mapSize,cases:[],passed:false};
for(let i=0;i<a.cases.length;i++){
  const old=a.cases[i],next=b.cases[i],name=old.name,error=name==='error'||name==='main-error',ordinary=next.mainOnly||next.noMirrors||next.mode!=='cockpit';
  assert.equal(next.error,old.error,name+': matching controlled failure');
  assert.equal(next.mainCallbacks,old.mainCallbacks,name+': main callback dispatch');
  assert.equal(next.mainSubmissions,old.mainSubmissions,name+': preserve main rendering');
  assert.equal(next.mirrorSubmissions,old.mirrorSubmissions,name+': preserve all reflections');
  assert.deepEqual(next.floorCallbacks,old.floorCallbacks,name+': per-view callbacks');
  assert.deepEqual(next.lodDraws,old.lodDraws,name+': actual LOD draws');
  for(const key of ['shadowAutoRestored','targetRestored','sceneAutoRestored','mirrorsVisible'])assert.equal(next[key],true,name+': '+key);
  if(!error){assert.deepEqual(next.mirrors,old.mirrors,name+': exact half-float mirror targets');assert.equal(next.mainImageHash,old.mainImageHash,name+': exact main image');}
  const manual=name==='manual-explicit'||name==='manual-cached',different=(next.extraCaster&&!next.extraHidden||next.lodLayerCaster)&&!next.matchingLayers;
  const expectedShadows=error?1:name==='manual-cached'?0:manual||ordinary?1:different?2:1;
  const expectedBefore=error?1:name==='manual-cached'?0:manual||ordinary?1:2;
  assert.equal(old.shadowSubmissions,expectedBefore,name+': baseline native shadows');
  assert.equal(next.shadowSubmissions,expectedShadows,name+': candidate native shadows');
  assert.equal(old.matrixUpdates,error||ordinary?1:2,name+': baseline scene walks');
  assert.equal(next.matrixUpdates,1,name+': candidate scene walks');
  if(!error&&!ordinary)assert.equal(next.mainInScope,true,name+': main shares prepared scene matrices');
  report.cases.push({name,beforeShadowSubmissions:old.shadowSubmissions,afterShadowSubmissions:next.shadowSubmissions,beforeMatrixUpdates:old.matrixUpdates,afterMatrixUpdates:next.matrixUpdates,exactMirrorTargets:error?null:true,exactMainImage:error?null:true,actualLodDrawsUnchanged:true,postRenderLodDiagnosticChanged:JSON.stringify(old.lodLevels)!==JSON.stringify(next.lodLevels),restoration:true});
}
for(const state of [a,b]){
  const cold=state.cases.find(c=>c.name==='cold'),off=state.cases.find(c=>c.name==='shadow-off-cold');
  assert(cold.mirrors.some((m,i)=>m.hash!==off.mirrors[i].hash),'pixel comparison must exercise visible shadows');
}
report.visibleShadowControl=true;report.passed=true;
report.lodDiagnosticNote='The removed final shadow render previously left LOD.getCurrentLevel() at the shadow-camera selection after main rendered. That cached diagnostic may differ; actual per-view LOD draw lists and all captured pixels must match.';
if(output){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
