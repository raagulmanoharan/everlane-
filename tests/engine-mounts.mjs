import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMountTransform,engineMotion} from '../src/engine-mounts.js';
import {readyAt,startRPM,createIgnition} from '../src/ignition.js';
import {roadSedanConfig,handlingFor} from '../src/vehicle-handling.js';
const config=roadSedanConfig({});
assert.equal(config.drivingTune,'touring');
assert.equal(handlingFor(config).torquePer1100kg,280);
assert.equal(handlingFor({...config,drivingTune:'crest-test'}).torquePer1100kg,620);
const zero={x:0,y:0,pitch:0,roll:0};
let now=0;
const ignition=createIgnition(()=>now);
assert.equal(ignition.elapsed(),-1);
ignition.begin();
now=.6;
ignition.begin();
assert.equal(ignition.elapsed(),.6);
ignition.finish();
assert.ok(ignition.elapsed()>=readyAt);
const chassis=new THREE.Group(),wheels=[];
const mount=createMountTransform(THREE);
for(const x of [-.8,.8])for(const z of [-1.5,1.4]){
 const w=new THREE.Group();
 w.position.set(x,.33,z);w.rotation.set(1.2,.3,0);
 chassis.add(w);wheels.push(w);
}
chassis.position.set(1200,100,900);
chassis.rotation.set(.12,.7,.09);
chassis.updateMatrixWorld(true);
const before=wheels.map(w=>w.matrixWorld.clone());
let peak=0,idle=0;
for(let i=0;i<600;i++){
 const t=i/60,m=engineMotion({},t,startRPM(t,850),0,1/60);
 const mm=1000*Math.hypot(m.x,m.y);
 if(t>2)idle=Math.max(idle,mm);
 peak=Math.max(peak,mm);
 assert.ok(Math.abs(m.roll)<.005);
 if(t<.16)assert.deepEqual(m,zero);
}
assert.ok(idle>.1&&idle<.6&&peak>1&&peak<4);
assert.deepEqual(engineMotion({},1,850,3,1/60),zero);
assert.deepEqual(engineMotion({},2,0,0,1/60),zero);
mount(chassis,wheels,engineMotion({},.99,850,0,1/60));
chassis.updateMatrixWorld(true);
for(const [i,w] of wheels.entries())w.matrixWorld.elements.forEach((v,j)=>assert.ok(Math.abs(v-before[i].elements[j])<1e-9));
console.log({peakMm:peak,idleMm:idle});

// Slow networks, missing audio and menu resumes must never play a late crank.
let starts=0,stops=0;
const context={state:'running',decodeAudioData:async b=>b,
 createBufferSource:()=>({connect(){},start(){starts++},stop(){stops++}})};
const response={ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
const first=createIgnition(()=>now,async()=>response);
await first.begin(context,{});now+=.6;
await first.begin(context,{});
assert.equal(starts,1);
first.finish();assert.equal(stops,1);
const slow=createIgnition(()=>now,async()=>{now+=2;slow.elapsed();return response});
await slow.begin(context,{});
assert.equal(starts,1);now+=1;
assert.ok(slow.elapsed()>readyAt);
const muted=createIgnition(()=>now,async()=>{throw Error('offline')});
await muted.begin(context,{});now+=2;
assert.ok(muted.elapsed()>readyAt);
