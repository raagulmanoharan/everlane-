// Body motion relative to the suspension. Dimensions in metres and radians.
// Never feed this pose into the wheels, camera rig, physics or sound.
const clamp = x => Math.min(1, Math.max(0, x));
const fade = x => {const u=clamp(x);return u*u*(3-2*u);};
const tau=2*Math.PI;
export function engineMotion(out,t,rpm,pace,dt) {
  out.x=out.y=out.roll=out.pitch=0;
  if(t<.16 || rpm<=0 || Math.abs(pace)>=2.2)return out;
  const stopped=1-fade((Math.abs(pace)-.15)/2.05);
  const crank=fade((t-.16)/.12)*(1-fade((t-.87)/.15));
  const turn=t-.94;
  const fire=turn>0?Math.exp(-turn*5.9):0;
  // Small counter-rock at first combustion, then damp out on the mounts.
  const kick=fire*Math.sin(tau*4.8*turn);
  const starter=crank*Math.sin(tau*6.8*t);
  // Suppress undersampled vibration on slow frames. Use a low mount
  // resonance and a quieter crank-speed component with a drifting phase.
  const idle=fade((t-1.15)/.5)*(1-fade((rpm-890)/440));
  const soft=idle*(1-fade((dt-.035)/.033));
  const fast=idle*(1-fade((dt-.018)/.015));
  const tremor=soft*Math.sin(tau*6.35*t+.38*Math.sin(2.7*t))*(.78+.22*Math.sin(3.5*t))
    +.36*fast*Math.sin(tau*850/60*t+.52*Math.sin(1.7*t));
  out.x=stopped*(.0007*starter+.0026*kick+.00023*tremor);
  out.y=stopped*(.0008*starter+.0028*kick+.00032*tremor);
  out.roll=stopped*(.0012*starter+.0046*kick+.00032*tremor);
  out.pitch=stopped*(.00042*starter-.00125*kick+.000086*soft*Math.sin(tau*7.1*t));
  return out;
}

// Call after setting the rigid chassis and the four wheel poses each frame.
// Undo only the local mount transform on the wheel roots.
export function createMountTransform(THREE){
  const shift=new THREE.Vector3(),axis=new THREE.Euler(),inverse=new THREE.Quaternion();
  return function apply(body,wheels,motion){
    if(!motion||!(motion.x||motion.y||motion.roll||motion.pitch))return;
    inverse.setFromEuler(axis.set(motion.pitch,0,motion.roll));
    body.position.add(shift.set(motion.x,motion.y,0).applyQuaternion(body.quaternion));
    body.quaternion.multiply(inverse);
    inverse.invert();shift.set(motion.x,motion.y,0);
    for(const wheel of wheels){
      wheel.position.sub(shift).applyQuaternion(inverse);
      wheel.quaternion.premultiply(inverse);
    }
  };
}
