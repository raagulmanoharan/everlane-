import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {boardingPath,createJuneBoarding} from '../src/june-boarding.js';
// Validate the whole approach sweep from all legal sides, not only endpoints.
for(let a=0;a<Math.PI*2;a+=Math.PI/24){
 const start=new Vector3(Math.cos(a)*5,0,Math.sin(a)*5),path=boardingPath(start);
 for(let i=1;i<path.length;i++)for(let j=0;j<=100;j++){
  const p=path[i-1].clone().lerp(path[i],j/100);assert(!(Math.abs(p.x)<1.16&&Math.abs(p.z)<2.7),`Walking path cuts through sedan at ${p.toArray()}`);
 }
}
for(const yaw of [0,Math.PI]){
 const cabin=new Group();cabin.position.set(110,3,-80);cabin.rotation.y=yaw;cabin.updateMatrixWorld(true);
 const root=new Group();root.position.copy(cabin.localToWorld(new Vector3(4.4,0,-1.2)));const home=root.position.clone();
 const clips=[],samples=[],door={openness:0,set(n){this.openness=n;}},groundHeightAt=()=>3;
 let boarded=0,exited=0;const machine=createJuneBoarding({root,cabin,door,groundHeightAt,play:n=>clips.push(n),sample:(n,t)=>samples.push([n,t])});
 assert(machine.begin(()=>boarded++));assert(!machine.begin(()=>boarded++),'double activation rejected');
 for(let i=0;i<40;i++)machine.update(.05);const frozen={...machine.state},position=root.position.clone();for(let i=0;i<60;i++)machine.update(.05,false);
 assert.deepEqual(machine.state,frozen);assert(root.position.equals(position));assert.equal(boarded,0);
 let sawDoor=false;for(let i=0;i<1000&&machine.busy;i++){machine.update(.05);sawDoor||=door.openness>.9;}
 assert.equal(machine.state.phase,'seated');assert.equal(boarded,1);assert(sawDoor);assert.equal(door.openness,0);assert(clips.includes('June_Fold')&&clips.includes('June_Walk')&&clips.includes('June_Board')&&clips.includes('June_Seated'));
 const prior=root.position.clone();cabin.position.x+=10;machine.update(.05);assert(Math.abs(root.position.x-prior.x-10)<1e-6,'passenger follows car without teleporting to turnout');
 cabin.position.x-=10;assert(machine.exit(()=>exited++));for(let i=0;i<1000&&machine.busy;i++)machine.update(.05);
 assert.equal(machine.state.phase,'departed');assert.equal(exited,1);assert.equal(door.openness,0);assert(root.position.distanceTo(home)<1e-6,'returns to waiting position');
}
const cabin=new Group(),root=new Group();root.position.set(-3,0,1);const door={set(n){this.openness=n;},openness:0};let complete=false;
const m=createJuneBoarding({root,cabin,door,groundHeightAt:()=>0,play:()=>{},sample:()=>{}});m.begin(()=>complete=true);m.update(.1);assert(m.cancel());assert(!m.busy&&!complete&&door.openness===0);
console.log('PASS: 48 approaches clear sedan, both headings, complete board/exit, pause, passenger attachment, cancellation');
