import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {terrainFixture,terrainCases,geometryDigest} from './fixtures/terrain-streaming-fixture.mjs';

// Frozen before the slice/allocation change, using main 783a59e's exact builder.
// Hash all attributes (including normals, colour and road chart) and topology.
const original=['439860338d118d2c4bc211a5f5e16ccdc9336d04de08084fe0b387eda1d575d9','828848ecda437e089a1be140e68c5984928b05e3a4e69bdbe5f490143b56472a'];
for(const [i,args] of terrainCases.entries()){
  const f=terrainFixture(World),task=f.world.buildTerrainGeometry(...args);let r,max=0,slices=0;
  do{const previous=f.samples;r=task.next();max=Math.max(max,f.samples-previous);slices++;}while(!r.done);
  assert(max<=4,'the frame scheduler must regain control after at most four terrain samples');
  assert.equal(f.samples,(args[3]+1)**2,'no repeated height queries or reduced terrain density');
  assert.equal(geometryDigest(r.value),original[i],'slicing preserves every rendered terrain byte');
  r.value.dispose();
  console.log(JSON.stringify({passed:true,vertices:f.samples,maxQueriesPerSlice:max,slices,bitExact:true}));
}

// Entering/exiting the old edge changes damp and normals. Recompute both,
// and never publish data from an unfinished overlap scan.
const moving=terrainFixture(World);
for(const [x,z,expected] of [[0,0,16641],[256,0,2064],[0,-256,3872],[4096,0,16641],[4097,0,16641]]){
 const before=moving.samples;
 const actual=moving.world.terrainGeometry(x,z,2048,128,true);
 const cold=terrainFixture(World).world.terrainGeometry(x,z,2048,128,true);
 assert.equal(geometryDigest(actual),geometryDigest(cold));
 assert.equal(moving.samples-before,expected,'only sample newly exposed ground');
 actual.dispose();cold.dispose();
}
