import assert from 'node:assert/strict';
import {sadHillWoodlandWeight,buildSadHillWoodlandWeight,SAD_HILL_WOODLAND_LIMITS} from '../src/sad-hill-woodland.js';
const plan={id:'sad_hill',x:-2524,z:-29862,angle:.37},world={seed:73,county:{},authored:()=>({plan:()=>plan})};
for(const tier of ['near','far']){
 const step=tier==='near'?32:56,selected=[];
 for(let z=Math.floor((plan.z-1100)/step);z<=Math.ceil((plan.z+1100)/step);z++)for(let x=Math.floor((plan.x-1100)/step);x<=Math.ceil((plan.x+1100)/step);x++){
  const value=sadHillWoodlandWeight(world,x,z,tier,step);
  if(value){const r=Math.hypot((x+.5)*step-plan.x,(z+.5)*step-plan.z);assert(r>250&&r<1000);selected.push([x,z,value]);}
 }
 assert(selected.length>0&&selected.length<=SAD_HILL_WOODLAND_LIMITS[tier]);
 for(const [x,z,value]of selected)assert.equal(sadHillWoodlandWeight(world,x,z,tier,step),value);
 assert.equal(sadHillWoodlandWeight(world,Math.round(plan.x/step),Math.round(plan.z/step),tier,step),0,'grave field is untouched');
 assert.equal(sadHillWoodlandWeight(world,0,0,tier,step),0,'outside site is untouched');
 const fresh={...world},[x,z]=selected[0],job=buildSadHillWoodlandWeight(fresh,x,z,tier,step);let next,yields=0;
 do{next=job.next();if(!next.done)yields++;}while(!next.done);
 assert(yields>20,'initial selection must yield during bounded candidate packets');
 assert.equal(next.value,selected[0][2]);
 const repeat=buildSadHillWoodlandWeight(fresh,x,z,tier,step);assert(repeat.next().done,'cached lookup must not repeat selection work');
}
console.log('Sad Hill woodland: fixed stand caps, cooperative cached selection, untouched grave field and outside-site domain passed.');
