import {HANDLING} from '../../src/vehicle-handling.js';

// Test driver: only throttle, brake and steering after the initial spawn.
// It never writes a moving body's pose, supplies velocity or invokes recovery.
export function createRouteDriver(car,config,points,targetSpeed=20){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 let length=0,index=1,progress=0,steps=0,farthest=0,lastAdvance=0;
 const path=points.map((p,i)=>({...p,s:i?(length+=Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z)):0}));
 const state={completed:false,targetSpeed,steps:0,length,progress:0,maxError:0,maxSpeed:0,recoveries:0};
 return {state,step(){
  const p=car.body.translation();
  while(index<path.length-1&&path[index].s<progress-10)index++;
  let near=null;
  for(let i=index;i<path.length&&path[i-1].s<progress+45;i++){
   const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
   const d=Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
   if(!near||d<near.d)near={d,s:a.s+(b.s-a.s)*t};
  }
  if(!near)throw Error('Test driver lost its route');
  progress=near.s;state.progress=progress;state.steps=steps++;state.maxError=Math.max(state.maxError,near.d);
  state.recoveries=car.recovery.count;
  if(car.recovery.pending||car.recovery.count)throw Error('Recovery during continuous drive: '+car.recovery.reason);
  if(near.d>5)throw Error('Test driver left the lane corridor at '+progress+' m: '+near.d+' m');
  if(progress>farthest+.25){farthest=progress;lastAdvance=steps;}
  if(steps-lastAdvance>1200)throw Error('Test driver stalled at '+progress+' m');
  if(progress>length-4){state.completed=true;return;}
  const speed=Math.abs(car.speed()),look=5.5+speed*.4,targetS=progress+look;
  state.maxSpeed=Math.max(state.maxSpeed,speed);
  let j=index;while(j<path.length-1&&path[j].s<targetS)j++;
  const a=path[j-1],b=path[j],t=clamp((targetS-a.s)/(b.s-a.s||1),0,1),aim={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
  const q=car.body.rotation(),actual=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x)),desired=Math.atan2(-(aim.x-p.x),-(aim.z-p.z));
  const turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual)),wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z);
  const steerAngle=Math.min(HANDLING.maxSteer,Math.atan(wheelbase*8.6/Math.max(1,speed*speed)));
  car.step(1/60,{gas:clamp((targetSpeed-speed)*.8+.15,0,1),brake:clamp((speed-targetSpeed-.2)*.4,0,1),reverse:0,handbrake:0,
   steering:clamp(-Math.atan(2*wheelbase*Math.sin(turn)/look)/steerAngle,-1,1)});
 }};
}
