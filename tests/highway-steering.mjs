import assert from 'node:assert/strict';
import {createHandlingInput} from '../src/vehicle-handling.js';
function steer(speed,steering,steps=60,dt=1/60,slip=0){
 const input=createHandlingInput(2.8);
 const controls={steering,gas:0,reverse:0,brake:0,handbrake:0};
 let state;
 for(let i=0;i<steps;i++)state=input.update(dt,controls,speed,slip);
 return state.steering;
}
for(const speed of [0,12,21,26,34]){
 assert.equal(steer(speed,.27),-steer(speed,-.27));
 assert(Math.abs(steer(speed,.66,120,1/120)-steer(speed,.66))<1e-10);
 assert(steer(speed,.5)<steer(speed,1));
}
assert.equal(steer(12,.5),steer(12,1)*.5);
assert(steer(34,.5)<steer(34,1)*.43,'finer corrections at highway speeds');
assert(steer(34,1,2)<steer(21,1,2));
assert.equal(steer(22,0,60,1/60,.25),0,'no automatic steering');
assert.equal(steer(22,1,60,1/60,-.3),steer(22,1),'no extra lock into the slide');
assert(steer(22,1,60,1/60,.3)>steer(22,1),'countersteer to catch the slide');
console.log('Highway steering rate, analogue response, symmetry and frame independence passed.');
