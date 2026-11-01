import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';

const events=[],disposed=name=>({dispose(){events.push(name);}});
const scene=new THREE.Scene(),grassGeometry=new THREE.PlaneGeometry(),grassMaterial=new THREE.MeshBasicMaterial();
let grassGeometryDisposals=0,grassMaterialDisposals=0;
grassGeometry.addEventListener('dispose',()=>grassGeometryDisposals++);
grassMaterial.addEventListener('dispose',()=>grassMaterialDisposals++);
const world=Object.assign(Object.create(World.prototype),{
  scene,grass:{geometry:grassGeometry,material:grassMaterial},
  chunks:new Map(),treeCache:new Map([['tree',{}]]),buildingCache:new Map([['lot',{}]]),
  undergrowth:{release(){events.push('release');},dispose(){events.push('undergrowth');}},
  surfaceDetails:disposed('surface'),pavements:disposed('pavements'),buildingKit:disposed('kit'),
  liminalKit:disposed('liminal'),discoveryRenderer:disposed('discovery'),
  authoredRenderer:disposed('authored'),authoredWayfinding:disposed('wayfinding'),
  roadSignRenderer:disposed('signs'),vegetation:disposed('vegetation'),
  forestImpostors:disposed('impostors'),backdrop:disposed('backdrop'),
});

function chunk(name,withGrass=false){
  const group=new THREE.Group(),geometry=new THREE.BoxGeometry();
  let count=0;geometry.addEventListener('dispose',()=>count++);
  group.userData.ownedGeometries=[geometry,geometry];
  if(withGrass){const grass=world.acquireGrass(4);grass.count=2;group.add(grass);}
  group.name=name;scene.add(group);
  return {group,geometry,disposals:()=>count};
}
const resident=chunk('resident',true),staged=chunk('staged'),far=chunk('far'),campus=chunk('campus');
world.authoredSiteInstances=new Map([['campus',campus]]);
world.chunks.set('0,0',resident);world.farTerrain=far.group;
world.chunkJob={task:(function*(){yield;assert(!events.includes('kit'),'staged geometry needs its shared kit');return staged;})()};
world.farRequest={key:'obsolete'};

// Repeated references in a model must release their shared GPU resources once.
const benchGeometry=new THREE.BoxGeometry(),texture=new THREE.Texture(),material=new THREE.MeshBasicMaterial({map:texture});
const benchCounts={geometry:0,material:0,texture:0};
benchGeometry.addEventListener('dispose',()=>benchCounts.geometry++);
material.addEventListener('dispose',()=>benchCounts.material++);
texture.addEventListener('dispose',()=>benchCounts.texture++);
world.benchModel=new THREE.Group();world.benchModel.add(new THREE.Mesh(benchGeometry,material),new THREE.Mesh(benchGeometry,material));

world.dispose();
assert.equal(world.chunkJob,null);assert.equal(world.farRequest,null);
assert.equal(world.chunks.size,0);assert.equal(world.treeCache.size,0);assert.equal(world.buildingCache.size,0);
assert.equal(world.authoredSiteInstances.size,0,'independent campus instances are retired');
for(const item of [resident,staged,far,campus]){
  assert.equal(item.group.parent,null,`${item.group.name} is detached`);
  assert.equal(item.disposals(),1,`${item.group.name} geometry is disposed once`);
}
assert.equal(world.grassPool.size,0,'pooled instance buffers are released');
assert.equal(grassGeometryDisposals,1);assert.equal(grassMaterialDisposals,1);
assert.deepEqual(benchCounts,{geometry:1,material:1,texture:1});
assert.equal(events.filter(event=>event==='release').length,4);
assert(events.indexOf('release')<events.indexOf('kit'),'staged and resident chunks are released before shared kits');
console.log('World lifecycle passed: staged, resident, pooled and shared resources are released.');
