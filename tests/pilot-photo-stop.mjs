import assert from 'node:assert/strict';
import {createPilotDriver} from '../tools/webgpu/pilot-journey.js';
// Deliberately hold a stationary fixture at the end of a photo spur. This tests
// the QA admission barrier, not real car handling or a completed native drive.
const point=(z,s)=>({x:0,y:0,z,s,width:9,edge:'photo',targetSpeed:2});
const course={siteId:'barrier-fixture',direction:1,scope:'complete location journey',length:20,phases:[
 {name:'photo',photoStop:true,points:[point(0,0),point(-10,10)]},
 {name:'exit',points:[point(-10,0),point(-20,10)]},
]};
const position={x:0,y:1,z:-10};let speed=0;
const physics={body:{translation:()=>position,rotation:()=>({x:0,y:0,z:0,w:1})},speed:()=>speed,recovery:{count:0,pending:false}};
const driver=createPilotDriver(course,physics,{wheels:[{z:-1},{z:-1},{z:1}]},{requirePhoto:true});
assert.throws(()=>driver.completePhotoStop({saved:true,width:1920,height:1080}),/photograph/);
driver.start();for(let i=0;i<100;i++)driver.sample(1/60);
assert(driver.state.awaitingPhoto);assert.equal(driver.state.phase,0);assert(!driver.state.finished);
for(let i=0;i<120;i++)assert.equal(driver.sample(1/60).gas,0);
assert.equal(driver.state.phase,0,'waiting must not advance the route');
for(const receipt of [{},{saved:false,width:1920,height:1080},{saved:true,width:Infinity,height:1080},{saved:true,width:0,height:1080}])assert.throws(()=>driver.completePhotoStop(receipt),/photograph/);
const receipt={saved:true,width:1920,height:1080};
speed=1;assert.throws(()=>driver.completePhotoStop(receipt),/stationary/);speed=0;
position.x=10;assert.throws(()=>driver.completePhotoStop(receipt),/stopping place/);position.x=0;
physics.recovery.count=1;assert.throws(()=>driver.completePhotoStop(receipt),/Recovery/);physics.recovery.count=0;
driver.completePhotoStop(receipt);assert.equal(driver.state.phase,1);assert(!driver.state.awaitingPhoto);assert.equal(driver.state.photographs.length,1);
assert.throws(()=>driver.completePhotoStop(receipt),/photograph/);
assert.throws(()=>driver.start(),/restart/);
console.log('pilot photo gate: no course advance without saved stationary photograph; invalid dimensions, recovery, movement and duplicate acknowledgement refused');
