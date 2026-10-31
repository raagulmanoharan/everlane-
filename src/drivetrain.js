// A compact combustion powertrain. Rapier still owns tyre contact, suspension,
// braking and chassis motion; this module supplies axle torque, not vehicle yaw.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
export function createDrivetrain({mass=750,wheelRadius=.332}={}){
  const ratios=[0,3.45,2.12,1.43,1.05,.82],finalDrive=3.72,idle=850,redline=5500;
  const state={gear:1,displayGear:'D1',pendingGear:1,rpm:idle,throttle:0,clutch:1,load:0,shifting:false,shiftProgress:0,shiftId:0,directionBrake:false,wheelForce:0,engineBraking:0};
  let remaining=0,duration=.4,cooldown=0,fromGear=1;
  const ratio=g=>g<0?3.3:ratios[g];
  function shift(next,direction=false){fromGear=state.gear;state.pendingGear=next;duration=direction?.55:.38;remaining=duration;state.shifting=true;state.shiftProgress=0;state.shiftId++;cooldown=1.05;}
  function reset(){Object.assign(state,{gear:1,displayGear:'D1',pendingGear:1,rpm:idle,throttle:0,clutch:1,load:0,shifting:false,shiftProgress:0,shiftId:0,directionBrake:false,wheelForce:0,engineBraking:0});remaining=0;cooldown=0;fromGear=1;}
  function step(dt,forwardSpeed,controls){
    const brake=controls.has('brake'),handbrake=controls.has('handbrake');
    const gas=controls.has('gas')&&!brake&&!handbrake,reverse=controls.has('reverse')&&!gas&&!brake&&!handbrake;
    const request=reverse?-1:gas?1:0,speed=Math.abs(forwardSpeed);
    state.directionBrake=!!request&&request*forwardSpeed<-.25;
    const pedal=request&&!state.directionBrake?1:0;
    state.throttle=approach(state.throttle,pedal,pedal?6:14,dt);cooldown=Math.max(0,cooldown-dt);
    if(!state.shifting&&request&&Math.sign(state.gear)!==request&&speed<.25)shift(request,true);
    const wheelRpm=speed/wheelRadius*60/(2*Math.PI),coupled=wheelRpm*ratio(state.gear)*finalDrive;
    if(!state.shifting&&!state.directionBrake&&state.gear>0&&cooldown===0){
      if(coupled>(state.throttle>.65?4250:3200)&&state.gear<5)shift(state.gear+1);
      else if(state.gear>1&&(coupled<1350||(state.throttle>.85&&coupled<1900)))shift(state.gear-1);
    }
    if(state.shifting){
      remaining=Math.max(0,remaining-dt);state.shiftProgress=1-remaining/duration;
      if(state.shiftProgress>=.5)state.gear=state.pendingGear;
      state.clutch=state.shiftProgress<.5?0:clamp((state.shiftProgress-.5)*2,0,1);
      if(remaining===0){state.shifting=false;state.clutch=1;state.shiftProgress=1;}
    }else state.clutch=1;
    const engagedRpm=wheelRpm*ratio(state.gear)*finalDrive;
    const launchRpm=idle+state.throttle*850;
    const targetRpm=state.shifting&&state.shiftProgress<.5?Math.max(idle,state.rpm-1600*dt):Math.max(launchRpm,engagedRpm);
    state.rpm=clamp(approach(state.rpm,targetRpm,state.shifting?18:10,dt),idle,redline+100);
    // Broad torque curve for a modest vintage petrol engine, scaled to chassis mass.
    const curve=state.rpm<2800?72+(state.rpm-idle)*38/(2800-idle):110-(state.rpm-2800)*.012;
    const torque=Math.max(55,curve)*(mass/750),direction=state.gear<0?-1:1;
    const directionShift=state.shifting&&Math.sign(fromGear)!==Math.sign(state.pendingGear);
    // Hold the service brake through the direction-change neutral interval,
    // including on grades; gravity must not roll us through engagement.
    if(directionShift)state.directionBrake=true;
    const engaged=!state.directionBrake&&!directionShift&&(!request||request===direction);
    const limiter=1-clamp((state.rpm-5200)/300,0,1);
    // Scenic-road governor blends out gently; it never teleports velocity.
    const governor=1-clamp((speed-(direction<0?6:23))/(direction<0?1:2),0,1);
    state.load=engaged&&!brake&&!handbrake?state.throttle*state.clutch*limiter*governor:0;
    const drive=direction*torque*ratio(state.gear)*finalDrive*.84/wheelRadius*state.load;
    state.engineBraking=engaged&&speed>.4?(12+state.rpm*.003)*ratio(state.gear)*finalDrive/wheelRadius*(1-state.throttle)*state.clutch*clamp(speed/2,0,1):0;
    const resistance=(mass*9.81*.012+.5*1.225*.68*speed*speed)*clamp(speed/.5,0,1)+state.engineBraking;
    const drag=Math.min(resistance,mass*speed/Math.max(dt,.001)*.5);
    state.wheelForce=drive-Math.sign(forwardSpeed)*drag;
    state.displayGear=directionShift?'N':state.gear<0?'R':`D${state.gear}`;
    return state;
  }
  return{step,reset,state,ratios,finalDrive};
}
