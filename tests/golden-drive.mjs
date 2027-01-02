import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Environment} from '../src/environment.js';
import {createDrivingCameras} from '../src/cameras.js';
import {pipeFiles} from '../src/exhaust.js';

const scene=new THREE.Scene(),environment=new Environment(scene);
function at(time,weatherAmount=.2){
  environment.setState({solarElapsed:1800*time,weatherAmount,snowBlend:0});
  return environment.state.goldenHour;
}
assert.equal(at(.5),0);
assert.equal(at(.94),0);
assert.equal(at(.302,.98),0);
const early=at(.279),full=at(.302);
assert(early>0&&early<full&&full>.8);
assert(Math.abs(at(.698)-full)<.0001);
assert(environment.sun.color.r>environment.sun.color.b*3);
for(let i=0,last=at(.23);i<960;i++){
  const value=at(.23+i/1800);
  assert(Math.abs(last-value)<.05,'solar transition must remain continuous');
  last=value;
}
environment.dispose();
const car=new THREE.Group(),origin=new THREE.Vector3();
for(const matches of [true,false]){
  const camera=new THREE.PerspectiveCamera(58,1.5,.05,2000);
  const rig=createDrivingCameras(camera,{heightAt:()=>-1,buildingLotsNear:()=>[]},{},{matches});
  rig.setMode('third-person',{immediate:true});
  rig.update(0,car,origin,0,0,0);
  assert.equal(camera.fov,58);
  for(let i=0;i<180;i++)rig.update(1/60,car,origin,0,0,42);
  assert(Math.abs(camera.fov-(matches?59.25:64))<.02);
}
const dir='public/assets/v8/';
const receipt=JSON.parse(readFileSync(dir+'exhaust.json'));
assert.equal(receipt.takes.length,pipeFiles.length);
for(const [i,take] of receipt.takes.entries()){
  for(const file of [pipeFiles[i],pipeFiles[i].replace('.ogg','.mp3')]){
    assert.equal(createHash('sha256').update(readFileSync(dir+file)).digest('hex'),take.outputs[file]);
  }
}
console.log({early,full,files:pipeFiles.length*2});
