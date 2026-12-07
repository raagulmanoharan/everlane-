import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {createJuneBoarding} from '../src/june-boarding.js';
for(const yaw of [0,Math.PI,.7])for(const side of [-1,1]){
 const cabin=new Group();cabin.position.set(110,3,-80);cabin.rotation.y=yaw;cabin.updateMatrixWorld(true);
 const root=new Group();root.position.copy(cabin.localToWorld(new Vector3(side*4.4,0,-1.2)));const home=root.position.clone();
 let alpha=0,boarded=0,exited=0;const clips=[],door={openness:0,set(n){this.openness=n;}};
 const m=createJuneBoarding({root,cabin,door,groundHeightAt:()=>3,play:n=>{if(n==='June_Seated')assert.equal(alpha,1,'seat pose changes only under black');clips.push(n);},onOpacity:a=>alpha=a});
 assert(m.begin(()=>boarded++));assert(!m.begin());
 for(let i=0;i<7;i++)m.update(.05);const frozen={...m.state};for(let i=0;i<20;i++)m.update(.1,false);assert.deepEqual(m.state,frozen);assert(root.position.equals(home));
 while(m.busy){const previous=root.position.clone();m.update(.05);if(!root.position.equals(previous))assert.equal(alpha,1,'no exposed relocation');}
 assert.equal(m.phase,'seated');assert.equal(alpha,0);assert.equal(boarded,1);assert.equal(door.openness,0);assert.deepEqual(clips,['June_Seated']);
 const prior=root.position.clone();cabin.position.x+=100;m.update(.05);assert(Math.abs(root.position.x-prior.x-100)<1e-6);
 assert(m.exit(()=>exited++));while(m.busy){const previous=root.position.clone();m.update(.05);if(!root.position.equals(previous))assert.equal(alpha,1);}
 assert.equal(m.phase,'departed');assert.equal(exited,1);assert.equal(alpha,0);assert(root.position.distanceTo(cabin.position)<4,'exit stays beside current vehicle');
 m.dispose();assert.equal(alpha,0);
}
for(const seconds of [.2,.8,1.3]){
 const root=new Group();root.position.set(-3,0,1);const home=root.position.clone();let alpha=0,done=0;
 const m=createJuneBoarding({root,cabin:new Group(),door:{set(){}},groundHeightAt:()=>0,play(){},onOpacity:a=>alpha=a});
 m.begin(()=>done++);for(let t=0;t<seconds;t+=.05)m.update(.05);assert(m.cancel());assert.equal(m.phase,'waiting');assert(root.position.equals(home));assert.equal(alpha,0);assert.equal(done,0);
}
console.log('PASS: fade coverage, no visible relocation, six approach/headings, pause, following vehicle, local exit and cancellation before/after hidden pose change');
