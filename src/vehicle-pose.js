import * as THREE from 'three';

// Carry ordinary render stalls through to Jolt at 60 Hz. Limit a long
// freeze to twelve steps so an old input cannot drive the car out of view.
export function driveSeconds(elapsed){
  return Number.isFinite(elapsed)?Math.min(.2,Math.max(0,elapsed)):0;
}

/** Fixed-step physics owns the car; rendering interpolates the last two states. */
export function createVehiclePose(physics){
  const frame=()=>({position:new THREE.Vector3(),rotation:new THREE.Quaternion(),wheels:[]});
  const previous=frame(),current=frame(),rendered=frame();
  const wheelFrom=new THREE.Quaternion(),wheelTo=new THREE.Quaternion();
  const lerp=THREE.MathUtils.lerp;
  const blendAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  function copyWheels(src,dst){
    dst.length=src.length;
    for(let i=0;i<src.length;i++){
      const w=src[i],v=dst[i]??(dst[i]={connection:{},axle:{},orientation:{}});
      v.radius=w.radius;v.rotation=w.rotation;v.steering=w.steering;v.suspensionLength=w.suspensionLength;v.contact=w.contact;
      Object.assign(v.connection,w.connection);v.native=!!(w.axle&&w.orientation&&(w.native??true));
      if(v.native){Object.assign(v.axle,w.axle);Object.assign(v.orientation,w.orientation);}
    }
  }
  function read(target){
    const p=physics.body.translation(),q=physics.body.rotation();
    target.position.set(p.x,p.y,p.z);target.rotation.set(q.x,q.y,q.z,q.w);
    copyWheels(physics.wheelState().wheels,target.wheels);
  }
  function copy(from,to){to.position.copy(from.position);to.rotation.copy(from.rotation);copyWheels(from.wheels,to.wheels);}
  function reset(){read(current);copy(current,previous);}
  function step(dt,controls,count=1){
    if(count===0)return;
    // Only the final pair can reach interpolation. Keep all contacts, audio
    // and recovery steps, but avoid four WASM wheel transforms per hidden pose.
    if(count===1)copy(current,previous);
    else{
      for(let i=1;i<count;i++)physics.step(dt,controls);
      read(previous);
    }
    const recoveries=physics.recovery?.count;
    physics.step(dt,controls);
    read(current);
    if(physics.recovery?.count!==recoveries)copy(current,previous);
  }
  function sample(alpha=1){
    const t=THREE.MathUtils.clamp(alpha,0,1);
    rendered.position.lerpVectors(previous.position,current.position,t);
    rendered.rotation.slerpQuaternions(previous.rotation,current.rotation,t);
    rendered.wheels.length=current.wheels.length;
    for(let i=0;i<current.wheels.length;i++){
      const w=current.wheels[i],p=previous.wheels[i]||w;
      const v=rendered.wheels[i]??(rendered.wheels[i]={_axle:{},_orientation:[0,0,0,1]});
      v.radius=w.radius;v.contact=w.contact;v.connection=w.connection;
      v.rotation=blendAngle(p.rotation,w.rotation,t);v.steering=lerp(p.steering,w.steering,t);v.suspensionLength=lerp(p.suspensionLength,w.suspensionLength,t);
      v.axle=v.orientation=null;
      if(w.native){
        const a=p.native?p:w;
        const o=v._axle;o.x=lerp(a.axle.x,w.axle.x,t);o.y=lerp(a.axle.y,w.axle.y,t);o.z=lerp(a.axle.z,w.axle.z,t);v.axle=o;
        v.orientation=wheelFrom.set(a.orientation.x,a.orientation.y,a.orientation.z,a.orientation.w)
          .slerp(wheelTo.set(w.orientation.x,w.orientation.y,w.orientation.z,w.orientation.w),t).toArray(v._orientation);
      }
    }
    return rendered;
  }
  reset();return{reset,step,sample};
}
