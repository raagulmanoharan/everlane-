import {MathUtils} from 'three';
import {sampleCountyRoad} from '../county-interchanges.js';

const {clamp,lerp,smoothstep}=MathUtils;

// One transient set of analogue inputs for the arrival shot. Jolt still
// integrates the car, including tyre grip, grade and brake pressure.
class PullIn {
  constructor(speed,remaining,left){
    this.age=0;
    this.deceleration=clamp(speed*speed/(2*remaining),.6,4);
    this.offset=clamp(left+remaining*.08,2.25,3.37);
    this.gas=this.reverse=this.brake=this.handbrake=this.steering=0;
  }
  has(name){
    if(name==='left')return this.steering<0;
    if(name==='right')return this.steering>0;
    return this[name]>0;
  }
  get size(){return 1;}
}

export function pullInControls(county,site,frame,distance,previous){
  const {position,heading,speed,dt}=frame;
  if(!(dt>0)||frame.paused||frame.active===false)return previous??null;
  if(!frame.engineOn||frame.hazard||frame.collision||frame.unsafe||frame.grounded===false||
    frame.transitioning||frame.reversing||speed<-.25)return null;
  // Allow a gentler stop at low speed. Never start a shot for a driver
  // already parked, behind the rider or too late for wet-road braking.
  const start=Math.max(speed*2.05+2,speed*speed/7.2+speed*.37);
  if(!previous&&(frame.parking||speed<1||distance>start+8))return null;
  const {direction,road}=site,station=site.stop?.s;
  if(!Number.isFinite(station)||Math.abs(direction)!==1)return null;
  const q=county.nearest(position.x,position.z,{radius:10});
  if(!q||q.edge!==road||q.structure!=='ground'||Math.abs(q.surfaceY-position.y)>1.8)return null;
  const c=Math.cos(heading),s=Math.sin(heading);
  const left=q.lateral*direction,remaining=(station-q.s)*direction;
  if(left<.1||left>q.width*.5+.7||(-q.tx*s-q.tz*c)*direction<.95||remaining< -3)return null;
  if(!previous){
    // Do not catch a driver already turning out of this lane.
    const projected=left+direction*(q.tx*c-q.tz*s)*speed*.5;
    if(projected<0||projected>q.width*.5+.6||remaining>start||remaining<speed*speed/10+.1*speed)return null;
  }
  const input=previous??new PullIn(speed,remaining,left);
  // A blocked or displaced car must always return control to the driver.
  input.age+=dt;
  if(input.age>15)return null;
  if(remaining<.6||speed<.2){
    input.gas=input.steering=0;
    input.brake=1;
    input.handbrake=speed<.2?1:0;
    return input;
  }
  // Pure pursuit along the actual bend. Ease towards a surveyed clear
  // door position on the near side over the final stretch of the bay.
  const look=clamp(speed*.92+3.8,6,24);
  const aim=sampleCountyRoad(county,q.road,q.s+direction*look);
  const offset=lerp(input.offset,1.8,smoothstep(remaining-look,2,30))*direction;
  const dx=aim.x+aim.tz*offset-position.x,dz=aim.z-aim.tx*offset-position.z;
  const curvature=2*(dx*c-dz*s)/Math.max(1,dx*dx+dz*dz);
  const scale=Math.max(50,speed*speed)/9;
  // Leave headroom below the host's sharp-turn guard even at parking
  // speeds, where the production steering rack allows more lock.
  const limit=Math.min(.8,scale*.022);
  input.steering=clamp(curvature*scale,-limit,limit);
  // Track the braking curve against measured speed, easing in pressure
  // and allowing light throttle only if a rising road slows us early.
  // Leave half a metre for the last wheel rotations as pressure rises.
  const target=Math.sqrt(2*input.deceleration*(remaining-.5));
  const pressure=.079*input.deceleration+.22*(speed-target);
  input.brake=clamp(pressure,0,.85)*smoothstep(input.age,0,.38);
  input.gas=clamp(-pressure*1.4,0,.3);
  return input;
}
