import assert from 'node:assert/strict';
import {PerspectiveCamera,Group,Vector3} from 'three';
import {boardingShot,createBoardingCamera} from '../src/narrative/boarding-shot.js';
import {feelingCold} from '../src/narrative/passenger-encounter.js';
import {BUCKLE_TIME} from '../src/narrative/passenger-cabin.js';

for(const id of ['teacher','reluctant','hitchhiker','fisherman']){
  for(const phase of ['approach','asking','entry'])assert.equal(boardingShot({id,phase}),null);
}
const car=new Group(),camera=new PerspectiveCamera(76,16/9,.06,48000);
car.position.set(-31769,15,-9010);car.rotation.y=1.65;
for(const mode of ['third-person','cockpit']){
  const original={mode,yaw:.472,pitch:-.184},cuts=[];
  let ownership=0,restored;
  const host=createBoardingCamera({camera,cut:m=>cuts.push(m),
    begin(){assert.equal(ownership++,0);return original;},
    restore(view){assert.equal(--ownership,0);restored=view;}});
  function sample(phase,age=0,entry=0){
    const gaze=host.update({id:'photographer',phase,age,entry,walkTime:4.26,startX:-2.9,startZ:-1.8});
    host.frame(car);
    assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
    return gaze;
  }
  for(const phase of ['loading','waiting','missed'])sample(phase);
  assert.equal(cuts.length,0);
  sample('approach',.1);assert.equal(host.shot,'verge');
  const eye=camera.position.clone();
  sample('approach',.1);assert.ok(eye.distanceTo(camera.position)<.0001);
  assert.equal(ownership,1);
  assert.ok(sample('approach',3.35).yaw>1.3);
  for(let t=0;t<8;t+=.1)assert.ok(sample('asking',t).yaw>1.3);
  sample('entry',0,.1);
  assert.equal(host.shot,'door');
  assert.ok(car.worldToLocal(camera.position.clone()).x< -2.5);
  assert.ok(sample('entry',6,6).yaw>1.42);
  sample('riding');sample('riding');sample('exiting');
  assert.equal(host.shot,null);assert.equal(restored,original);
  assert.deepEqual(cuts,['third-person','cockpit','third-person','cockpit']);
  sample('approach',.7);sample('missed');assert.equal(ownership,0);
  sample('asking');host.update(null);assert.equal(ownership,0);
}

function pose(phase,t){
  const p={roll:0,yaw:0,pitch:0,stoop:0,lean:0,twist:0,left:{drop:0},right:{drop:0,wrist:new Vector3()}};
  feelingCold(p,phase,t,t,0,0);
  assert.equal(p.right.wrist.length(),0);
  return p;
}
for(const phase of ['entry','approach','riding']){
  assert.equal(pose(phase,1).pitch,0,'preserve hand contacts');
}
const flinch=pose('riding',.27);
assert.ok(flinch.left.drop<-.01);
assert.equal(flinch.right.drop,0);
const burst=Array.from({length:60},(_,i)=>pose('riding',BUCKLE_TIME+i/60).roll);
assert.ok(Math.max(...burst)-Math.min(...burst)>.015);
assert.equal(pose('riding',65).roll,0);
console.log('Photographer only, pass, repeat question, cuts, return, abort, belt and shiver envelope passed.');
