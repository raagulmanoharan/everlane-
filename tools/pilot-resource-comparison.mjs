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
 assert.equal(a.resources.vegetation.pending,0);assert.equal(a.resources.vegetation.uploads.queued,0);
 assert.equal(a.resources.vegetation.error,null);
 rows.push({pose:a.requested.name,before:{memory:b.memory,trees:b.resources.vegetation.trees,geometryBytes:b.resources.vegetation.geometryBytes},after:{memory:a.memory,trees:a.resources.vegetation.trees,geometryBytes:a.resources.vegetation.geometryBytes},delta:{geometries:a.memory.geometries-b.memory.geometries,textures:a.memory.textures-b.memory.textures},resources:a.resources});
}
assert.equal(rows.length,6);
// Compare the second and third returns, after both locations have been seen.
// A stable warm count is required; do not hide a monotonically growing cache.
for(const place of ['mere','north']){
 const a=rows.find(r=>r.pose===place+'-visit-1'),b=rows.find(r=>r.pose===place+'-visit-2');
 assert.deepEqual(b.after.memory,a.after.memory,place+' GPU resource count grew on warm return');
 assert.equal(b.after.geometryBytes,a.after.geometryBytes,place+' tree buffers grew on warm return');
 assert.equal(b.resources.treeCache,a.resources.treeCache,place+' tree planning cache grew');
 assert.equal(b.resources.buildingCache,a.resources.buildingCache,place+' building cache grew');
}
fs.writeFileSync(output,JSON.stringify({passed:true,beforeSource:before.sourceCommit,afterSource:after.sourceCommit,rows,
 limitations:['Same software-WebGL device and native cameras; no hardware FPS claim.','Repeated QA relocations exercise actual unload/re-entry, not continuous driving. Full uninterrupted control-driven journeys are recorded separately.','Three visits per place bound this observation; they cannot prove absence of every long-session leak.']},null,2));
console.log('Matched repeated-visit resource checks passed');
