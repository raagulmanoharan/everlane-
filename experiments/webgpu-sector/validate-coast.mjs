import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
const bytes=fs.readFileSync(new URL('./coast.json',import.meta.url));
const d=JSON.parse(bytes);
assert.equal(d.site.id,'keeper_pier');
assert.equal(d.site.x,82.74539621877682);assert.equal(d.site.z,-1944);
assert.equal(d.site.y,25.230565502937054);assert.equal(d.site.angle,-Math.PI/2);
for(const grid of [d,d.far]){assert.equal(grid.ground.length,grid.n**2);assert(grid.ground.every(Number.isFinite));assert.equal((grid.n-1)*grid.step,grid.radius*2);}
for(const p of d.roads){assert(p.length>=3);assert(p.flat().every(Number.isFinite));}
assert.equal(new Set(d.trees.map(t=>t.id)).size,d.trees.length);
for(const t of d.trees)assert([t.x,t.y,t.z,t.scale].every(Number.isFinite));
assert.equal(d.site.waterLayout.level,-2.4);assert(d.site.waterLayout.piers.length);
console.log(JSON.stringify({pass:true,snapshotSHA256:crypto.createHash('sha256').update(bytes).digest('hex'),site:d.site.id,roads:d.roads.length,originalTrees:d.trees.length,nearGroundSamples:d.ground.length,farGroundSamples:d.far.ground.length},null,2));
