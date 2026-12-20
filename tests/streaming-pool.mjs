import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {chunkWindow} from '../src/streaming.js';
import {COUNTY_PATCH_CAPACITY, GRASS_CAPACITY} from '../src/grass-cover.js';

const geometry = new THREE.PlaneGeometry(), material = new THREE.MeshBasicMaterial();
const scene = new THREE.Scene();
const world = Object.assign(Object.create(World.prototype), {scene, grass: {geometry, material}});

// A county chunk uses four quadrant buffers. Other chunks have one full buffer.
// Both pools keep eight chunks' worth of instances and dispose the overflow.
function checkPool(capacity, buffersPerChunk) {
  const limit = 8 * buffersPerChunk;
  const mesh = world.acquireGrass(capacity);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.setColorAt(0, new THREE.Color(0x778855));
  mesh.count = 1;
  const group = new THREE.Group();
  group.add(mesh);
  scene.add(group);
  world.release({group});
  const pool = world.grassPool.get(capacity);
  assert.equal(mesh.parent, null, 'retired chunks cannot retain pooled instances');
  assert.equal(pool.length, 1);
  const before = world.reusedGrassBuffers || 0;
  assert.equal(world.acquireGrass(capacity), mesh, 'matching buffers are reused');
  assert.equal(world.reusedGrassBuffers, before + 1);

  // Allocate concurrently so recycling cannot simply pop the most recent mesh.
  const batch = [mesh, ...Array.from({length: limit + 4}, () => world.acquireGrass(capacity))];
  assert.equal(new Set(batch).size, limit + 5);
  const disposed = [];
  for (const item of batch) {
    assert.equal(item.instanceMatrix.count, capacity);
    item.addEventListener('dispose', () => disposed.push(item));
    world.recycleGrass(item);
  }
  assert.equal(pool.length, limit, 'the reuse pool is bounded');
  assert.equal(disposed.length, 5, 'all five overflow buffers must be disposed');
  assert.equal(new Set(disposed).size, 5, 'each overflow buffer is disposed once');
  assert(pool.every(item => !disposed.includes(item)), 'live buffers must survive');
  const reused = Array.from({length: limit}, () => world.acquireGrass(capacity));
  assert.equal(pool.length, 0);
  assert.equal(new Set(reused).size, limit);
  assert(reused.every(item => batch.includes(item) && !disposed.includes(item)));
  for (const item of reused) world.recycleGrass(item);
  return {capacity, retained: pool.length, overflow: disposed.length};
}

const county = checkPool(COUNTY_PATCH_CAPACITY, 4);
const regular = checkPool(GRASS_CAPACITY, 1);
assert.equal(world.grassPool.size, 2);
for (const list of world.grassPool.values()) for (const item of list) item.dispose();
geometry.dispose();
material.dispose();

const p = new THREE.Vector3(0, 0, 0);
const forward = chunkWindow(p, {direction: -1}), reverse = chunkWindow(p, {direction: 1});
const index = (plan, z) => {
  const i = plan.wanted.findIndex(c => c.x === 0 && c.z === z);
  assert(i >= 0, 'both directions must be in the streaming window');
  return i;
};
assert(index(forward, -3) < index(forward, 3), 'forward travel prepares ahead first');
assert(index(reverse, 3) < index(reverse, -3), 'reverse travel prepares behind first');
console.log(JSON.stringify({passed: true, county, regular, directionalPriorities: true}));
