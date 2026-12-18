import assert from 'node:assert/strict';
import {Object3D,PerspectiveCamera} from 'three';
import {CUTS,DIALOGUE,openingCue,wantsPatrol,settleOnRoad} from '../src/patrol-opening.js';
import {crosstownIntro} from '../src/drive-starts.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';

const p=s=>new URLSearchParams(s);
const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const county=readAtlas();
const intro=crosstownIntro(county,p(''),storage);
assert.ok(wantsPatrol(p(''),intro));
assert.equal(store.size,0,'Loading the menu must not consume the film');
for(const k of ['destination','mood','route','encounter','seed','qa']){
  assert.equal(wantsPatrol(p(k+'=1'),intro),false);
}
intro.play();
assert.equal(wantsPatrol(p(''),crosstownIntro(county,p(''),storage)),false);
assert.ok(wantsPatrol(p('opening=replay'),null));
assert.equal(wantsPatrol(p('opening=1&route=keeper'),null),false);

assert.equal(CUTS.length,13);
assert.equal(CUTS.at(-1),30);
const samples=Array(12).fill(0);
for(let i=0;i<720;i++){
  const {shot,plate,u,cabin}=openingCue(i/24);
  assert.ok(u>=0&&u<1);
  assert.equal(plate,[1,2,3,4,5,6,7,11].includes(shot));
  assert.equal(cabin,shot===9||shot===10);
  samples[shot-1]++;
}
assert.deepEqual(samples,[48,36,36,48,72,48,48,72,48,72,120,72]);
assert.equal(openingCue(7-1/24).shot,4);
assert.equal(openingCue(7).shot,5);
assert.equal(openingCue(7).u,0);
assert.equal(openingCue(26.9).line,undefined);
for(const line of DIALOGUE){
  assert.equal(openingCue(line[0]).line,line);
  assert.equal(openingCue(line[1]).line,undefined);
}
const car=new Object3D(),rig=new PerspectiveCamera(58,16/9,.28,48000);
car.rotation.y=2.7;
rig.position.set(5000,110,-19320);rig.rotation.set(-.15,2.71,.04);
const camera=rig.clone();
settleOnRoad(camera,car,1);
assert.ok(rig.position.equals(camera.position));
assert.ok(rig.quaternion.equals(camera.quaternion));
assert.equal(camera.fov,rig.fov);
const end=rig.clone();
settleOnRoad(end,car,1-1/72);
assert.ok(end.position.distanceTo(rig.position)<.001);
assert.ok(end.quaternion.angleTo(rig.quaternion)<.0001);
console.log('First visit, replay, 720 frame cues, dialogue and camera handoff OK');
