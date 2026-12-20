import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
const {vehicleConfig}=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url),'utf8'));
const physics=(terrain,x,z)=>createPhysics(terrain,x,z,vehicleConfig);
const world=Object.create(World.prototype);let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);world.seed=seed|0;
// Acceleration must wake a previously stationary chassis, and the brake must
// stop it without reversing. Run enough straight-road distance to replace the
// streamed collision mesh repeatedly.
// This is the asphalt stop test. After 50 seconds at full throttle with no
// steering, the chassis can drift past the default 8.1 m road half-width
// and brake on grass. Use the same flat pad as the steering check below.
const flat={heightAt:()=>0,roadCenter:()=>0,roadHalfWidth:()=>100};
const straight=await physics(flat,-1.8,0);
for(let i=0;i<600;i++)straight.step(1/60,new Set());assert.equal(straight.speed(),0,'idle speed must ignore suspension motion');
const coldEmergencies=straight.collisionStreaming.emergencyBuilds;
for(let i=0;i<3000;i++)straight.step(1/60,new Set(['gas']));
assert(straight.body.translation().z<-1000,'accelerator must move the chassis through multiple collision tiles');
assert(Math.abs(straight.speed())<36.2,'maximum speed must be bounded');
assert.equal(straight.recovery.count,0,'higher highway speed must not rely on recovery between collision tiles');
assert.equal(straight.collisionStreaming.emergencyBuilds,coldEmergencies,'collision streaming must stay ahead of the faster car after startup');
const contactAtSpeed=straight.audioState().wheels;
assert.equal(contactAtSpeed.length,4);
assert(contactAtSpeed.every(w=>w.contact&&w.surface==='asphalt'),'braking run must start on the paved pad');
for(let i=0;i<360;i++)straight.step(1/60,new Set(['brake']));
assert.equal(straight.speed(),0,'brake must stop without selecting reverse');straight.dispose();
const turns=[];for(const turn of ['left','right']){const p=await physics({heightAt:()=>0,roadCenter:()=>0,roadHalfWidth:()=>100},0,0);for(let i=0;i<120;i++)p.step(1/60,new Set());for(let i=0;i<120;i++)p.step(1/60,new Set(['gas']));for(let i=0;i<60;i++)p.step(1/60,new Set(['gas',turn]));turns.push(p.body.translation().x);assert(Math.abs(p.body.rotation().z)<.1,'steering must stay upright');p.dispose();}
assert(turns[0]<-2&&turns[1]>2,'left and right controls must steer in the correct directions');assert(Math.abs(turns[0]+turns[1])<.05,'left and right must be symmetric');
const p=await physics(world,world.roadCenter(0)-1.8,0);let maxLaneError=0,maxTilt=0,maxSpeed=0,minClearance=Infinity,steps=0;
for(let i=0;i<120;i++)p.step(1/60,new Set());
for(steps=0;steps<120*60;steps++){
  const pos=p.body.translation(),q=p.body.rotation(),v=Math.abs(p.speed()),lookAhead=14+v*.45;
  const targetZ=pos.z-lookAhead,targetX=world.roadCenter(targetZ)-1.8;
  const yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),wanted=Math.atan2(-(targetX-pos.x),-(targetZ-pos.z));
  const error=Math.atan2(Math.sin(wanted-yaw),Math.cos(wanted-yaw));const keys=new Set();if(v<18)keys.add('gas');if(error>.017)keys.add('left');if(error<-.017)keys.add('right');p.step(1/60,keys);
  maxLaneError=Math.max(maxLaneError,Math.abs(pos.x-(world.roadCenter(pos.z)-1.8)));maxTilt=Math.max(maxTilt,Math.hypot(q.x,q.z));maxSpeed=Math.max(maxSpeed,v);minClearance=Math.min(minClearance,pos.y-world.heightAt(pos.x,pos.z));
  if(pos.z<-1200)break;
}
const position=p.body.translation();assert(position.z<-1200,'car must drive >1.2km');assert(maxLaneError<3,'must remain inside carriageway');assert(maxTilt<.18,'must stay upright');assert(minClearance>.8,'must not fall through streaming collider');
for(let i=0;i<300;i++)p.step(1/60,new Set(['brake']));assert(Math.abs(p.speed())<.05,'brake must stop the vehicle');
const result={distance:-position.z,simulationSeconds:steps/60,maxLaneError,maxTilt,maxSpeedKmh:maxSpeed*3.6,minGroundClearance:minClearance,brakingFinalKmh:p.speed()*3.6};const resetZ=-40,resetX=world.roadCenter(resetZ)-1.8;p.body.setTranslation({x:resetX,y:world.heightAt(resetX,resetZ)+1.2,z:resetZ},true);p.body.setRotation({x:0,y:0,z:0,w:1},true);p.body.setLinvel({x:0,y:0,z:0},true);p.body.setAngvel({x:0,y:0,z:0},true);for(let i=0;i<120;i++)p.step(1/60,new Set());assert.equal(p.speed(),0,'reset must settle after moving between collision tiles');assert(p.body.translation().y-world.heightAt(resetX,resetZ)>.8,'reset must rebuild collision terrain');
console.log(JSON.stringify({passed:['stationary accelerator','speed limit','brake without reverse','left/right steering','1.2km procedural route','collision streaming','reset across tiles'],...result},null,2));p.dispose();
