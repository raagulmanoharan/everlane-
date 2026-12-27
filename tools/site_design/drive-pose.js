// Review-only replay adapter for the Jolt body recordings in arrival-trace.mjs.
// Position, orientation and speed are the sampled simulation outputs. Wheel
// steering/spin and tyre contact for the shadow are visual estimates only.
import {MathUtils,Quaternion,Vector3} from 'three';
import {positionVehicleModel} from '../../src/vehicle-fit.js';

export function createTracePose({cameras,car,position,world,physics,cockpit}){
  const body=new Vector3(),prior=new Vector3(),delta=new Vector3(),spin=new Quaternion(),up=new Vector3();
  const wheels=structuredClone(physics.wheelState().wheels),contacts=wheels.map(()=>new Vector3());
  const wheelbase=Math.abs(wheels[0].connection.z-wheels[2].connection.z);
  const yaw=([x,y,z,w])=>Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));
  let recording,sample,cursor;

  function advance(n){
    const f=recording[n],p=recording[n-1]||f,dt=f.t-p.t;
    const turn=yaw(f.quaternion)-yaw(p.quaternion);
    const steer=Math.abs(f.speed)>1&&dt>0?MathUtils.clamp(
      Math.atan(wheelbase*Math.atan2(Math.sin(turn),Math.cos(turn))/(dt*f.speed)),-.6,.6):0;
    body.fromArray(f.position);spin.fromArray(f.quaternion).normalize();
    positionVehicleModel(position,body,spin,cockpit.bodyToModelY);
    car.position.copy(position);car.quaternion.copy(spin);
    delta.copy(body).sub(prior.fromArray(p.position)).multiplyScalar(dt?1/dt:0);
    up.set(0,1,0).applyQuaternion(spin);
    for(const [i,w] of wheels.entries()){
      w.axle=null;w.orientation=null;
      w.rotation-=dt*f.speed/w.radius;
      w.steering=i<2?steer:0;
      const local=w.connection;
      const point=contacts[i].set(local.x,cockpit.bodyToModelY,local.z).applyQuaternion(spin).add(body);
      const road=world.driveSurfaceAt(point.x,point.z,body.y+.35);
      const shift=(road?.surfaceY??world.groundHeightAt(point.x,point.z))-point.y;
      w.contact=Math.abs(shift)<.3;
      const correction=w.contact?shift/Math.max(up.y,.5):0;
      point.addScaledVector(up,correction);
      w.suspensionLength=local.y-cockpit.bodyToModelY-correction-w.radius;
    }
    cameras.update(dt,car,position,0,.025,-f.speed,steer,delta);
    sample=f;
  }
  function moveTo(n){
    if(!Number.isInteger(n)||!recording?.[n])throw RangeError('Missing replay pose '+n);
    if(n<cursor){
      cameras.reset();
      cursor=n-1;
    }
    while(cursor<n)advance(++cursor);
    return sample;
  }
  function load(frames,start=0){
    recording=frames;cursor=start-1;
    for(const w of wheels)w.rotation=0;
    cameras.reset();
    return moveTo(start);
  }
  return {
    active:true,load,moveTo,
    vehicle:{wheelIsInContact:i=>wheels[i].contact,wheelContactPoint:i=>contacts[i]},
    apply(){
      // Only the parking and departure recordings have negative speed.
      const drivetrain=sample.speed<-.05?{...physics.drivetrain,displayGear:'R'}:physics.drivetrain;
      return {speed:-sample.speed,wheels:{wheels,drivetrain}};
    }
  };
}
