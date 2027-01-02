import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {createPhysics} from '../src/physics.js';
import {runHandlingCourse} from '../tools/handling-course.mjs';
import {roadSedanConfig} from '../src/vehicle-handling.js';

// Native Jolt trajectories and recovery integration, not a rendering/FPS test.
const output='artifacts/handling/regression-course.json';
const report=await runHandlingCourse({destination:output,quiet:true}),cases=Object.fromEntries(report.results.map(r=>[r.name,r]));
assert(cases.acceleration.timeTo50>3&&cases.acceleration.timeTo50<8,'progressive acceleration must reach 50 km/h without an instant launch');
assert(cases.acceleration.speed*3.6>136&&cases.acceleration.speed*3.6<145,'Touring must settle near 140 km/h after 24 s at full pedal');
const dryRun=cases['stop-dry'],wetRun=cases['stop-wet'];
for(const run of [dryRun,wetRun]){
 assert(Math.abs(run.brakeStart.speed*3.6-80)<.3);
 assert(run.stop.distance>19&&run.stop.distance<44&&Math.abs(run.speed)<.03);
}
assert(dryRun.brakeStart.t<=wetRun.brakeStart.t,'standing water cannot improve the 0-80 launch');
assert(wetRun.stop.distance>dryRun.stop.distance*1.18,'water must extend the stopping distance');
const coasting=cases['coast-brake'].trace;
assert(coasting.find(p=>p.t===14.8).speed<coasting.find(p=>p.t===10).speed,'released throttle must coast down');
assert(Math.abs(cases['coast-brake'].speed)<.03,'service braking must stop without reversing');
for(const name of ['gravel','grass','dirt'])assert(cases['grip-'+name].speed<cases['grip-asphalt'].speed-1,'loose surfaces must change the actual driven trajectory: '+name);
for(const side of [-1,1]){
 const r=cases['slide-'+side],turn=cases['turn-'+side];
 assert.equal(r.manoeuvreStart,turn.manoeuvreStart,'compare the same car at the same 72 km/h entry speed');
 // Compare against an actual ordinary turn rather than a degree target
 // calibrated for the old 750 kg fixture. Keep the sustained >8-degree slide,
 // spinout, countersteer recovery, symmetry and contact gates below.
 assert(r.maxSlipDegrees>turn.maxSlipDegrees*2&&r.maxSlipDegrees<55,'handbrake must more than double slip relative to ordinary steering, without a spinout');
 assert.equal(turn.slidingSeconds,0,'the control turn must not already be a sustained slide');
 assert(r.slidingSeconds>.4,'slide must persist beyond a single contact glitch');
 assert(Math.abs(r.finalSlipDegrees)<2&&r.contacts===4&&r.minUp>.95,'countersteering must recover the car without a pose override');
}
// Compare relative to the actual heading when steering starts. A small native
// straight-line yaw must not count twice as asymmetry in world X.
assert(Math.abs(cases['slide--1'].turnLateral+cases['slide-1'].turnLateral)<.3,'left/right slides must be symmetric in the entry frame');
const bump=cases.bump,jump=cases.jump;
assert(bump.suspension.max-bump.suspension.min>.15&&bump.contacts===4,'bump must compress and release suspension');
assert(jump.maxFlight>.3&&jump.maxFlight<2&&jump.maxY>2,'ramp must launch the car under native forces');
assert(jump.contacts===4&&jump.minUp>.8&&Math.abs(jump.finalSlipDegrees)<2,'jump must land and regain traction');
for(const r of report.results)assert(r.handling.surfaceQueries<(r.seconds+2)*100,'wheel surface classification must remain bounded');

const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
let wetness=0,snow=0,queries=0;
const v=await createJoltVehicle(config,0,1.2,0,{surfaceAt:()=>{queries++;return 'asphalt';},wetness:()=>wetness,snow:()=>snow});
const idle={gas:0,reverse:0,brake:0,handbrake:0,steering:0};
const settle=()=>{for(let i=0;i<120;i++){v.input(1/60,0,idle);v.sim.step();}return [...v.drivetrain.state.handling.grip];};
let climate;
try{
 v.sim.createCollider(ColliderDesc.cuboid(100,1,100).setTranslation(0,-1,0).setMaterial('terrain'));
 const dry=settle();wetness=1;const wet=settle();snow=1;const covered=settle();
 assert(wet.every((g,i)=>g<dry[i]-.1)&&covered.every((g,i)=>g<wet[i]-.3),'live weather uniforms must change native contact grip');
 assert(queries<600,'two friction directions and solver substeps must share the per-wheel classification cache');
 climate={dry,wet,snow:covered,queries};
}finally{v.sim.free();}

const p=await createPhysics({heightAt:()=>0,roadCenter:()=>0},0,0,config,{deferRecovery:true});
let recovery;
try{
 // Initial inverted falling fixture, then ordinary unmodified integration.
 // This is separate from the uninterrupted ramp and route drives.
 p.body.setTranslation({x:0,y:16,z:0});p.body.setRotation({x:0,y:0,z:1,w:0});
 for(let i=0;i<60;i++)p.step(1/60,new Set());
 assert(p.body.translation().y>5&&!p.recovery.pending,'an airborne roll must not trigger recovery');
 for(let i=0;i<300&&!p.recovery.pending;i++)p.step(1/60,new Set());
 assert(p.recovery.pending&&p.recovery.reason==='rollover','a grounded overturned car must still recover');
 assert.equal(p.recovery.count,0,'deferred recovery must wait for the cinematic curtain');
 p.completeRecovery();
 for(let i=0;i<120;i++)p.step(1/60,new Set());
 assert.equal(p.recovery.count,1);assert(!p.recovery.pending&&p.vehicle.hasGroundContact());
 assert.equal(p.drivetrain.handling.airborneSeconds,0);
 recovery={reason:p.recovery.reason,count:p.recovery.count,grounded:p.vehicle.hasGroundContact()};
}finally{p.dispose();}
mkdirSync('artifacts/handling',{recursive:true});
writeFileSync('artifacts/handling/regression.json',JSON.stringify({passed:true,course:output,climate,recovery},null,2));
console.log('PASS native acceleration, coasting, surface grip, slides, countersteering, bump, jump, weather, bounded queries, airborne/grounded recovery');
