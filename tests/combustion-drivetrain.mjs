import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPhysics} from '../src/physics.js';
const config=JSON.parse(fs.readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).vehicleConfig;
const p=await createPhysics({heightAt:()=>0,roadCenter:()=>0},0,0,config);
const tick=(n,keys=[])=>{for(let i=0;i<n;i++)p.step(1/60,new Set(keys));};
try{
 tick(120);assert.equal(p.drivetrain.backend,'Jolt Physics');assert.equal(p.speed(),0);
 const trace=[],gears=new Set();let disengaged=false;
 for(let i=0;i<1500;i++){p.step(1/60,new Set(['gas']));gears.add(p.drivetrain.gear);disengaged||=p.drivetrain.clutch<.5;if(i%30===0)trace.push({seconds:i/60,speed:-p.speed()*3.6,...p.drivetrain});}
 assert(gears.has(2)&&gears.has(3),'native automatic transmission must shift through forward gears');assert(disengaged,'native clutch must disengage during shifting');
 const cruise=-p.speed();assert(cruise>28&&cruise<36.2);tick(120);const coast=-p.speed();assert(coast<cruise-.5,'coasting must dissipate energy');
 tick(300,['brake']);assert.equal(p.speed(),0);assert(p.drivetrain.gear>=0,'service braking must not select reverse');
 tick(180,['gas']);assert(p.speed()<-1);let interlock=false,peakReverse=0;
 for(let i=0;i<300;i++){
   p.step(1/60,new Set(['reverse']));
   interlock||=p.drivetrain.directionBrake;
   if(p.speed()<-.3)assert(p.drivetrain.gear>=0,'reverse must wait until forward motion stops');
   peakReverse=Math.max(peakReverse,p.speed());
 }
 assert(interlock);assert.equal(p.drivetrain.displayGear,'R');assert(p.speed()>1);
 assert(peakReverse<7.2,'reverse speed must stay below the limit throughout the shift');
 tick(180,['brake']);tick(90,['left','brake']);const left=p.wheelState().wheels.map(w=>w.steering);assert(left[0]>.5&&left[1]>.5);assert.deepEqual(left.slice(2),[0,0]);tick(120,['right','brake']);assert(p.wheelState().wheels[0].steering<-.5);
 // Drop the chassis without custom stabilizing forces: suspension must recover.
 const pos=p.body.translation();p.body.setTranslation({...pos,y:pos.y+.5});p.body.setLinvel({x:0,y:0,z:0});let min=1,max=0;
 for(let i=0;i<240;i++){p.step(1/60,new Set(['brake']));for(const w of p.wheelState().wheels){min=Math.min(min,w.suspensionLength);max=Math.max(max,w.suspensionLength);}}
 assert(max-min>.10,'suspension must compress and rebound');assert(p.wheelState().wheels.every(w=>w.contact));assert(Math.abs(p.body.linvel().y)<.05);
 fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/combustion-drivetrain.json',JSON.stringify({passed:true,gears:[...gears],cruise,coast,left,trace,suspension:{min,max}},null,2));console.log(JSON.stringify({passed:true,gears:[...gears],cruise,coast,suspension:{min,max}}));
}finally{p.dispose();}
