import * as THREE from 'three';

/** Fixed-step physics owns the car; rendering interpolates the last two states. */
export function createVehiclePose(physics){
  const previous={position:new THREE.Vector3(),rotation:new THREE.Quaternion(),wheels:[]};
  const current={position:new THREE.Vector3(),rotation:new THREE.Quaternion(),wheels:[]};
  const rendered={position:new THREE.Vector3(),rotation:new THREE.Quaternion(),wheels:[]};
  function read(target){const p=physics.body.translation(),q=physics.body.rotation();target.position.set(p.x,p.y,p.z);target.rotation.set(q.x,q.y,q.z,q.w);target.wheels=physics.wheelState().wheels.map(w=>({...w,connection:{...w.connection}}));}
  function copy(from,to){to.position.copy(from.position);to.rotation.copy(from.rotation);to.wheels=from.wheels.map(w=>({...w}));}
  function reset(){read(current);copy(current,previous);}
  function step(dt,controls){const count=physics.recovery?.count;copy(current,previous);physics.step(dt,controls);read(current);if(physics.recovery?.count!==count)copy(current,previous);}
  function sample(alpha=1){const t=THREE.MathUtils.clamp(alpha,0,1);rendered.position.lerpVectors(previous.position,current.position,t);rendered.rotation.slerpQuaternions(previous.rotation,current.rotation,t);rendered.wheels=current.wheels.map((w,i)=>{const p=previous.wheels[i]||w;return{...w,rotation:THREE.MathUtils.lerp(p.rotation,w.rotation,t),steering:THREE.MathUtils.lerp(p.steering,w.steering,t),suspensionLength:THREE.MathUtils.lerp(p.suspensionLength,w.suspensionLength,t)};});return rendered;}
  reset();return{reset,step,sample};
}
