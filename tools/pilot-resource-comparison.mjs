import fs from 'node:fs';
import assert from 'node:assert/strict';

const [beforeFile,afterFile,output]=process.argv.slice(2);
assert(beforeFile&&afterFile&&output,'Pass before capture.json, after capture.json and output.json');
const before=JSON.parse(fs.readFileSync(beforeFile)),after=JSON.parse(fs.readFileSync(afterFile));
assert(before.passed&&after.passed,'Only successful, source-stable captures count');
assert.deepEqual(before.viewport,after.viewport);
const rows=[];
for(const a of after.shots.filter(s=>s.requested.name.includes('-visit-'))){
 const b=before.shots.find(s=>s.requested.name===a.requested.name);assert(b);
 assert.deepEqual(a.requested,b.requested,'Matched camera/pose/condition request');
 assert.equal(a.chunks,81);assert.equal(b.chunks,81);
 assert.equal(a.resources.pendingChunks,0);assert.equal(b.resources.pendingChunks,0);
 for(const shot of [a,b]){
  assert.equal(shot.resources.vegetation.pending,0);assert.equal(shot.resources.vegetation.uploads.queued,0);
  assert.equal(shot.resources.vegetation.error,null);
  const u=shot.resources.understory;assert.equal(u.dropped,0);assert.equal(u.groundDetail.dropped,0);
  assert(u.groundDetail.triangles<=u.groundDetail.maximumTriangles);
  assert(u.activeInstances<=u.residentBatches*u.capacityPerBatch);
 }
 rows.push({pose:a.requested.name,before:{memory:b.memory,trees:b.resources.vegetation.trees,geometryBytes:b.resources.vegetation.geometryBytes},after:{memory:a.memory,trees:a.resources.vegetation.trees,geometryBytes:a.resources.vegetation.geometryBytes},delta:{geometries:a.memory.geometries-b.memory.geometries,textures:a.memory.textures-b.memory.textures},resources:a.resources});
}
assert.equal(rows.length,6);
// Compare the second and third returns, after both locations have been seen.
// A stable warm count is required; do not hide a monotonically growing cache.
for(const place of ['mere','north']){
 const a=rows.find(r=>r.pose===place+'-visit-1'),b=rows.find(r=>r.pose===place+'-visit-2');
 assert.deepEqual(b.after.memory,a.after.memory,place+' GPU resource count grew on warm return');
 assert.equal(b.resources.vegetation.drawBatches,a.resources.vegetation.drawBatches,place+' tree page count grew');
 assert.equal(b.resources.vegetation.trees,a.resources.vegetation.trees,place+' resident tree count changed');
 assert.equal(b.resources.understory.residentGroups,a.resources.understory.residentGroups,place+' resident undergrowth groups grew');
 assert.equal(b.resources.understory.residentBatches,a.resources.understory.residentBatches,place+' resident undergrowth batches grew');
 assert.equal(b.resources.pooledGrassBuffers,a.resources.pooledGrassBuffers,place+' grass pool grew');
 assert.equal(b.resources.treeCache,a.resources.treeCache,place+' tree planning cache grew');
 assert.equal(b.resources.buildingCache,a.resources.buildingCache,place+' building cache grew');
}
// Existing page sizes depend on the first worker result (botanical-runtime.js).
// Even the unchanged baseline varies in bytes while retaining 48 pages. Compare
// against one conservative standard-page allowance, not false byte equality.
// This is an observation bound; it does not change production memory limits.
const standardPageBytes=524288*12*4+1048576*4;
const baselinePeak=Math.max(...rows.map(r=>r.before.geometryBytes));
const candidatePeak=Math.max(...rows.map(r=>r.after.geometryBytes));
assert(candidatePeak<=baselinePeak+standardPageBytes,'Tree allocation exceeds baseline by more than one standard page');
for(const r of rows.filter(r=>r.pose.startsWith('north-'))){
 assert.equal(r.before.geometryBytes,0);assert.equal(r.after.geometryBytes,0);
 assert.equal(r.resources.vegetation.drawBatches,0,'Departed city tree pages were not released');
}
fs.writeFileSync(output,JSON.stringify({passed:true,allocation:{baselinePeak,candidatePeak,standardPageBytes,explanation:'Worker completion order changes fixed page capacity; stable page count and complete departure release checked separately.'},beforeSource:before.sourceCommit,afterSource:after.sourceCommit,rows,
 limitations:['Same software-WebGL device and native cameras; no hardware FPS claim.','Repeated QA relocations exercise actual unload/re-entry, not continuous driving. Full uninterrupted control-driven journeys are recorded separately.','Three visits per place bound this observation; they cannot prove absence of every long-session leak.','Ground-detail refinement may still report its one cooperative pending job in frozen capture mode. Instance/triangle caps and zero dropped instances are checked; this is not a claim that every refinement job has finished.']},null,2));
console.log('Matched repeated-visit resource checks passed');
