import assert from 'node:assert/strict';import fs from 'node:fs';import{createPhysics}from '../src/physics.js';
const config=JSON.parse(fs.readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).vehicleConfig;
const ground={heightAt:()=>0,roadCenter:()=>0},p=await createPhysics(ground,0,0,config);
const tick=(n,keys)=>{for(let i=0;i<n;i++)p.step(1/60,new Set(keys));};tick(120,[]);
assert.equal(p.drivetrain.rpm,850);assert.equal(p.speed(),0);
const trace=[],shifts=[];let oldGear=1,preShiftRpm=0,minimumShiftForce=Infinity;
for(let i=0;i<1500;i++){
 p.step(1/60,new Set(['gas']));const d=p.drivetrain;
 if(d.shifting){minimumShiftForce=Math.min(minimumShiftForce,Math.abs(d.wheelForce));if(!preShiftRpm)preShiftRpm=d.rpm;}
 if(!d.shifting&&d.gear!==oldGear){shifts.push({from:oldGear,to:d.gear,before:preShiftRpm,after:d.rpm,speed:-p.speed()*3.6});assert(d.rpm<preShiftRpm-300,'upshift must produce a genuine RPM drop');oldGear=d.gear;preShiftRpm=0;}
 if(i%30===0)trace.push({seconds:i/60,speed:-p.speed()*3.6,...d});
}
assert(shifts.length>=2,'multiple forward gears must be used');assert(minimumShiftForce<500,'open clutch must interrupt drive torque');assert(p.speed()<-20&&p.speed()>-25,'cruising speed remains bounded without teleporting velocity');
const cruise=-p.speed();tick(120,[]);const coast=-p.speed();assert(coast<cruise-.5,'closed-throttle engine braking slows the car');assert(p.drivetrain.engineBraking>0);
tick(240,['brake']);assert(Math.abs(p.speed())<.1,'service brake stops from cruise within four seconds');assert(p.drivetrain.gear>0,'brake does not select reverse');
tick(180,['gas']);assert(p.speed()<-1);const reversing=[];
for(let i=0;i<240;i++){p.step(1/60,new Set(['reverse']));const d=p.drivetrain;reversing.push({speed:p.speed(),gear:d.displayGear,force:d.wheelForce,interlock:d.directionBrake});if(p.speed()<-.3)assert.notEqual(d.displayGear,'R','reverse must not engage while rolling forward');}
assert(reversing.some(x=>x.interlock));assert(reversing.some(x=>x.gear==='N'),'direction change passes through disengaged neutral');assert.equal(p.drivetrain.displayGear,'R');assert(p.speed()>1&&p.speed()<7.2,'reverse ratio gives bounded backward propulsion');
tick(120,['brake']);tick(90,['left','brake']);const left=p.wheelState().wheels.map(w=>w.steering);assert(left[0]>.55&&left[1]>.4,'front tyres have visible parking articulation');assert.deepEqual(left.slice(2),[0,0]);tick(120,['right','brake']);const right=p.wheelState().wheels.map(w=>w.steering);assert(right[1]<right[0]&&right[0]<-.4,'right inner tyre follows tighter arc');
p.dispose();fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/combustion-drivetrain.json',JSON.stringify({passed:true,shifts,cruise,coast,left,right,trace,reversing},null,2));console.log(JSON.stringify({passed:true,shifts,cruiseKmh:cruise*3.6,coastKmh:coast*3.6,left,right}));

const hill=await createPhysics({heightAt:(x,z)=>z*.06,roadCenter:()=>0},0,0,config);
for(let i=0;i<150;i++)hill.step(1/60,new Set(['brake']));
for(let i=0;i<28;i++){hill.step(1/60,new Set(['reverse']));assert(Math.abs(hill.speed())<.2,'direction-change brake hold prevents rolling on a grade');}
assert.equal(hill.drivetrain.displayGear,'N');hill.dispose();console.log('Direction-change brake hold passes on a 6% grade.');
