import {Group,MathUtils,Vector3} from 'three';
import {brakingDistance} from './turnouts.js';
import {pullInControls} from './pull-in.js';
import {frontDoor} from '../homecoming-door.js';
import {createPerformance} from '../passenger-performance.js';
import {ENTRY_SECONDS} from '../homecoming.js';
import {BUCKLE_TIME,breathMark,bucklePose,footContacts,passengerSight,seatbelt} from './passenger-cabin.js';
import {riderCut} from './boarding-shot.js';

const {clamp,damp,lerp}=MathUtils;
const v=(...a)=>new Vector3(...a),up=v(0,1,0);
const ease=(a,b,t)=>MathUtils.smoothstep(t,a,b);
const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const seconds=frame=>clamp(frame.dt||0,0,.1);
const seatedAt=ENTRY_SECONDS+BUCKLE_TIME;
const mass={photographer:71,fisherman:79,teacher:64,reluctant:73,hitchhiker:76,stranger:76};
const weightAt=3.47; // pelvis over the front-left cushion, foot still swinging in
const requestStop=45;
const entrySounds=[
  [.43,'hinge'],[1.05,'step'],[1.56,'step'],[1.74,'fabric'],[2.05,'step'],
  [3.26,'fabric'],[3.56,'seat'],[4.55,'step'],[5.27,'door'],
  [ENTRY_SECONDS+.33,'fabric'],[ENTRY_SECONDS+1.71,'buckle']
];
const exitSounds=[
  [ENTRY_SECONDS+1.71,'unbuckle'],[ENTRY_SECONDS+.52,'fabric'],[5.24,'hinge'],
  [3.66,'seat'],[3.31,'step'],[2.27,'fabric'],[1.60,'step'],[.52,'door']
];

// The Blender rehearsal uses these contacts too. Meet the driver's eye
// below the roof rail by folding through the spine and raising the chin.
export const windowOffset=v(.113,0,-.126);
export function applyWindowPose(p,bend){
  if(!bend)return;
  p.lean-=.214*bend;p.stoop+=.058*bend;
  p.pitch+=.249*bend;p.twist+=.064*bend;p.yaw+=.009*bend;
}
// The driving eye moves slightly forward on a leftward glance. Turn the
// shoulders a few degrees, letting the eyes meet that nearer position.
export const driverLook=-1.14;
export function faceDriver(p,amount){
  p.pitch+=.193*amount;p.twist-=.05*amount;
  p.blink*=1-amount;
}
export function signalDriver(p,hail){
  if(!hail)return;
  // Open the palm outside the silhouette of the head. Keep the small
  // natural change of wrist direction from the unmodified performance.
  const hand=p.right;
  hand.wrist.addScaledVector(v(.146,.083,.09),hail);
  hand.reach.lerp(v(.084,1,-.13),.68*hail);
  hand.curl=lerp(hand.curl,.057,hail);
}

// The wet coat bunches up at the shoulders. A held breath, a few short
// contractions and a slower release. No noise on the root, feet or fingers
// holding the camera. Never overwrite the fitted door and belt contacts.
export function feelingCold(p,phase,t,clock,hail,signalTime,walking=0){
  const seated=phase==='riding',waiting=phase==='waiting';
  const outside=waiting?1:phase==='approach'?1-ease(0,.54,t)*(1-walking*.62):0;
  // An involuntary shrug just after the door closes, visible before the
  // handoff. The free shoulder takes it while his other hand draws the belt.
  if(seated&&t<.96){
    const flinch=pulse(.055,.21,.51,.94,t);
    const shake=flinch*Math.sin(31*t+.37*Math.sin(9*t));
    p.left.drop-=.027*flinch+.012*shake;
    p.stoop+=.033*flinch+.009*shake;
    p.pitch-=.042*flinch+.018*shake;
    p.roll+=.014*shake;
  }
  const warm=seated?ease(BUCKLE_TIME-.42,BUCKLE_TIME+.36,t)*(1-ease(19,59,t)):0;
  if(!outside&&!warm)return;
  const time=seated?t-BUCKLE_TIME:clock;
  const cycle=(time+12.8)%12.8;
  const breath=pulse(.08,.58,1.11,2.26,cycle)+.72*pulse(5.4,6.4,7.6,8.67,cycle);
  const burst=pulse(.4,.62,1.17,1.63,cycle)+.69*pulse(6.54,6.73,7.02,7.5,cycle)
    +.54*pulse(7.58,7.75,7.83,8.12,cycle);
  const strength=(outside+warm*.86)*(1-.63*hail);
  const shiver=strength*burst*Math.sin(29*time+.69*Math.sin(time*6.3));
  const hunch=strength*(.24+.76*breath);
  p.left.drop-=.038*hunch+.009*shiver;
  p.right.drop-=.032*hunch+.012*shiver;
  p.stoop+=.038*hunch+.011*shiver;
  p.pitch-=.055*hunch+.017*shiver;
  p.roll+=.012*shiver+.019*strength*Math.sin(2.13*time);
  p.lean-=.027*hunch+.008*shiver;
  p.twist+=.012*shiver+.031*strength*Math.sin(1.64*time+.74);
  p.yaw+=strength*(.136*pulse(3.2,3.83,4.29,4.93,cycle)-.094*pulse(9.2,9.8,10.3,11.6,cycle));
  if(hail){
    // Two unequal sweeps, with the elbow leading and the open hand lagging.
    const arc=signalTime*7.1+.36*Math.sin(signalTime*4.3);
    p.right.wrist.x+=hail*(.081+.117*Math.sin(arc));
    p.right.wrist.y+=hail*(.116+.04*Math.cos(arc));
    p.right.reach.x+=hail*.41*Math.sin(arc-.52);
    p.right.elbow.x+=hail*.17*Math.sin(arc+.39);
    p.right.drop-=hail*.033;
    p.lean-=hail*.053;
    p.twist+=hail*.072;
    p.pitch+=hail*.065;
  }
}

// A passenger's feet stay on the original verge even if the driver pulls
// out mid-step. No code in this module owns a vehicle transform or control.
export function createEncounter({
  world,scene,cockpit,camera,mirrors=cockpit.mirrors,physics,sound,character,offer,status,safeDoorPath,flags
}){
  const {id,site}=offer,{man}=character,{cabin}=cockpit;
  const photograph=id==='photographer';
  const v6=!!flags?.v6&&(photograph||id==='stranger');
  const ask=photograph||v6?4.3:1.76;
  // The first 3.6-second gesture used to end with the car still 30 m
  // away. Hold the palm across the braking interval before lowering it.
  const hailDuration=v6?(photograph?8.15:7.25):3.64;
  if(v6){
    status.v6=true;
    // Both body LODs share the field coat. Lift its dark canvas against
    // the shaded verge without adding light or changing facial albedo.
    man.getObjectByName('Mesh')?.material.color.setRGB(1.6,1.55,1.46);
  }
  const sight=passengerSight(cabin,camera,mirrors);
  const platform=new Group();
  platform.name='Rider contact frame';platform.visible=false;
  const fx=(cue,level=1)=>sound?.fx(cue,level);
  const local=v(),point=v(),corner=v(),parked=v(),from=v();
  const mark=v(site.x,site.y+.021,site.z);
  const origin={point:mark.clone(),heading:site.heading-Math.PI+.51};
  const refuge=site.retreat&&v(site.retreat.x,site.retreat.y+.021,site.retreat.z);
  const kg=mass[id];
  let phase='loading',age=0,still=0,wave=0,clock=0,hold=0,windowLean=0;
  let hailStart=0,hailDistance=0;
  let routeTime=0,entry=0,door=null,belt=null,trace=null;
  let load=0,elapsed=0,smile=0,lowerEyes=0,eyeContact=0,gesture=0,talk=0;
  let watch=0,askingForStop=false,heading=0,offscreen=0,waitAt=null,traceAmount=0;
  let returning=null,reboard=false,failed=false,released=false;
  let blend=null;
  const performance=createPerformance(man,{
    warmHands:false,askUntil:ask-.15,windowOffset,hailDuration,
    pose(p,{phase:motion,t,internal,ask:bend,hail,signalTime}){
      windowLean=bend;
      applyWindowPose(p,bend);
      if(v6&&bend&&motion==='approach'){
        // A glance into the empty seat, then back to the driver. The
        // Stranger studies the cabin longer. Feet and grips remain planted.
        const glance=pulse(.04,.46,photograph?.63:.98,1.47,age)*bend;
        const nod=pulse(1.31,1.67,1.69,2.29,age)*bend;
        p.yaw+=.109*glance;
        p.pitch-=.076*glance+.045*nod;
        p.stoop+=.021*nod;
      }
      signalDriver(p,hail);
      character.pose(p,{phase:motion,t,id,ask:bend});
      if(photograph){
        const walking=motion==='approach'?1-ease(routeTime-1.4,routeTime-.5,t):0;
        // Apply after prop fitting so the seated clavicles can still lift.
        // The IK goals for the bag, camera and buckle stay where fitted.
        feelingCold(p,motion,t,clock,hail,signalTime,walking);
      }
      if(motion!=='riding')return;
      bucklePose(p,t,internal,v6);
      if(v6){
        // Take the belt's weight through the shoulder and look down at
        // the latch. The planted hand on the camera stays in its IK fit.
        const check=pulse(.45,1.26,1.72,2.54,t);
        const relax=ease(1.59,3.95,t);
        p.pitch-=.16*check+.019*relax;
        p.yaw-=.15*check;
        p.lean+=.056*relax;
        p.stoop+=.009*relax;
        // He braces first, then exhales. A quiet change of posture in the
        // Stranger replaces one fixed, forward-facing pose on both rides.
        if(!photograph){
          const settle=pulse(2.04,3.3,3.86,5.9,t);
          p.roll-=.051*settle;
          p.left.drop+=.014*settle;
          p.pitch-=.095*settle;
          p.yaw-=.133*settle;
        }
      }
      p.pitch-=lowerEyes*.305;
      faceDriver(p,eyeContact);
      // The small movement at the advance lever is confined to the thumb.
      // Keep wrists and camera planted throughout the recollection.
      if(photograph)p.right.drape+=.12*lowerEyes;
      // One quiet palm toward the verge. During normal conversation only
      // a small turn of the wrist, never a lifted camera.
      const lift=gesture||(!photograph?talk*.29:0);
      if(!lift)return;
      const hand=p.left;
      hand.wrist.lerp(internal(point.set(-.596,.948,-.228)),lift);
      hand.reach.lerp(point.set(-.35,.76,-.53),lift);
      hand.edge.lerp(point.set(.92,.2,-.25),lift);
      hand.elbow.lerp(point.set(-.83,-1,.28),lift);
      hand.curl=lerp(hand.curl,.128,lift);
      hand.drape*=1-lift;
    }
  });
  const feet=footContacts(scene,world,performance.rig);
  platform.add(man);scene.add(platform);

  function change(next){
    status.phase=phase=next;status.age=age=still=0;
    sight.interrupt();
  }
  function weight(value){
    if(load!==value){load=value;physics.vehicle.setPassengerLoad(value);}
    status.load=value;
  }
  function latch(){
    door?.dispose();door=null;status.angle=0;
  }
  function unclip(){
    belt?.dispose();belt=null;
  }
  function removeActor(){
    if(released)return;
    released=true;status.visible=false;latch();unclip();
    platform.removeFromParent();feet.dispose();character.dispose();
  }
  function interrupt(){
    sight.interrupt();still=0;
  }
  function anchor(){
    // Apply the last safe cabin pose *once* to a stationary walking frame.
    // Frame is a scene child until the sitter has actually taken the seat.
    scene.add(platform);
    cabin.getWorldPosition(platform.position);
    cabin.getWorldQuaternion(platform.quaternion);
    platform.updateMatrixWorld(true);
    parked.copy(platform.position);
    heading=Math.atan2(platform.matrixWorld.elements[8],platform.matrixWorld.elements[10]);
  }
  function attach(){
    cabin.add(platform);platform.position.set(0,0,0);platform.quaternion.identity();
    platform.visible=true;platform.updateMatrixWorld(true);
  }
  function surface(x,z){
    const m=platform.matrixWorld;
    point.set(x,0,z).applyMatrix4(m);
    return (world.groundHeightAt(point.x,point.z)+.021-point.y)/m.elements[5];
  }
  function safe(frame,target){
    return safeDoorPath(world,{x:frame.position.x,y:frame.position.y,z:frame.position.z,heading:frame.heading},target);
  }
  function stopped(frame,dt,eligible){
    // Don't turn two seconds of creeping, a collision or a camera switch
    // into an invitation. Check displacement as well as drivetrain speed.
    if(!eligible||frame.transitioning){still=0;return;}
    if(!still||Math.hypot(parked.x-frame.position.x,parked.z-frame.position.z)>.08||
        Math.abs(wrap(frame.heading-heading))>.03){
      parked.copy(frame.position);heading=frame.heading;still=0;
    }
    still+=dt;
  }
  function stepSound(before,now){
    if(now>.69&&now<routeTime-.5&&Math.floor((now-.72)/.458)>Math.floor((before-.72)/.458))
      fx('step',.84);
  }
  // An interrupted reach can be quite different from the first stride
  // back. Blend the starting joints to avoid snapping upright at the glass.
  function capture(){
    const nodes=[man,...Object.values(performance.rig.bones).map(b=>b.node)];
    blend={time:0,pose:nodes.map(node=>({node,p:node.position.clone(),q:node.quaternion.clone()}))};
  }
  function act(dt,motion,t,frame,distance=0,look=0){
    const ride=motion==='riding',handling=physics.drivetrain?.handling;
    const speaking=frame.speaking&&(phase==='asking'||phase==='riding'||v6&&motion==='approach')&&!frame.hazard;
    const voice=speaking?(sound?.speechLevel??(.51+.25*Math.sin(clock*23)+.2*Math.sin(clock*16.3))):0;
    const angle=performance.update(dt,motion,t,{
      origin,wave,voice,look,steer:handling?.steer||0,braking:handling?.forwardG||0
    });
    if(blend){
      const f=ease(0,.45,blend.time+=dt);
      for(const {node,p,q} of blend.pose){
        node.position.lerp(p,1-f);node.quaternion.slerp(q,1-f);
      }
      if(f>=1)blend=null;
    }
    character.update(dt,{phase:motion,t,distance,smile,ask:windowLean,atGlass:v6&&motion==='approach'});
    feet.update(distance<36&&!ride&&(motion!=='entry'||t<3.85));
    return angle;
  }
  function sway(frame,dt){
    const turn=frame.look==='driver',down=frame.look==='down';
    lowerEyes=damp(lowerEyes,down?1:0,3.6,dt);
    eyeContact=damp(eyeContact,turn?1:0,7,dt);
    smile=damp(smile,clamp(frame.smile||0,0,1),frame.smile?3.4:1.45,dt);
    talk=damp(talk,frame.speaking?1:0,4,dt);
    if(gesture)return -.62*gesture;
    if(frame.exit)return .06;
    if(turn)return driverLook;
    if(v6&&frame.look==='across')return -.61;
    if(v6&&frame.look==='light')return .96;
    if(down)return -.031;
    return (.34+.18*Math.cos(age*.32)+.07*Math.sin(age*.86));
  }
  function beginEntry(){
    door=frontDoor(cabin,mirrors?.left);
    entry=0;change('entry');
  }
  function moveDoor(dt,frame,t){
    const previous=entry;
    entry=clamp(t,0,seatedAt);
    const forward=entry>previous;
    for(const [at,cue] of forward?entrySounds:exitSounds){
      if(v6&&(cue==='step'||cue==='fabric'))continue;
      if(forward?previous<at&&entry>=at:previous>at&&entry<=at)fx(cue);
    }
    if(entry>=weightAt&&phase==='entry'&&platform.parent!==cabin)attach();
    weight(kg*ease(3.39,3.82,entry));
    const strapping=entry>=ENTRY_SECONDS;
    const angle=act(dt,strapping?'riding':'entry',strapping?entry-ENTRY_SECONDS:entry,frame);
    if(strapping)belt??=seatbelt(cabin,v6);
    belt?.update(entry-ENTRY_SECONDS);
    door?.set(angle);status.angle=angle;status.entry=entry;
    if(trace){
      trace.update(traceAmount*ease(5.41,seatedAt,entry));
      if(entry<5.41){trace.dispose();trace=null;}
    }
  }
  function resume(){
    attach();change('riding');entry=seatedAt;
    status.visible=true;status.entry=entry;
    act(0,'riding',BUCKLE_TIME,{});weight(kg);
    belt=seatbelt(cabin,v6);belt.update(BUCKLE_TIME);
  }
  function walkAway(target){
    capture();
    waitAt=target;
    const destination=platform.worldToLocal(target.clone());
    from.copy(man.position);from.y=surface(from.x,from.z);
    origin.point.copy(destination);origin.heading=-2.22;origin.retreat=null;
    routeTime=performance.plan(from,man.rotation.y,surface,origin);
    returning={age:0,leaving:true};wave=0;
  }
  function abort(){
    // The car can leave immediately. Reverse only the part of the reach
    // already played, then turn around and walk back in world space.
    const partial=phase==='entry'&&entry>0;
    change('missed');failed=true;weight(0);
    if(partial)returning={age:0,angle:status.angle};
    else{latch();walkAway(mark);}
  }
  function returnStep(frame,dt){
    const before=returning.age;
    returning.age+=dt;
    const distance=Math.hypot(parked.x-frame.position.x,parked.z-frame.position.z);
    if(!returning.leaving){
      entry=Math.max(0,entry-dt*(entry>2.04?3.7:1.9));
      act(dt,'entry',entry,frame,distance);
      const close=ease(0,.48,returning.age);
      door?.set(returning.angle*(1-close));
      if(close===1&&door){if(returning.angle>.08)fx('door',.77);latch();}
      if(!entry){latch();walkAway(mark);}
      return;
    }
    act(dt,'approach',returning.age,frame,distance);
    stepSound(before,returning.age);
    if(returning.age>=routeTime){
      returning=null;
      if(!failed){status.exitStyle='walk';change('departed');}
    }
  }
  function board(frame){
    anchor();hold=0;wave=0;
    from.copy(origin.point);platform.worldToLocal(from);
    routeTime=performance.plan(from,wrap(origin.heading-heading),surface);
    status.startX=from.x;status.startZ=from.z;status.walkTime=routeTime;status.entry=0;
    change(v6?'entry':'approach');
    // Rebase before this same render. Carrying the old world translation
    // into a frame below the car would move the person by an entire county.
    act(0,'approach',v6?routeTime+.66:0,frame);
  }
  function boardCut(frame,dt,moved){
    if(moved){
      // An external shove always gives the camera back immediately. Keep
      // a seated rider seated, otherwise recover at the original verge.
      if(entry<weightAt)abort();
      else{latch();unclip();resume();}
      return;
    }
    if(age<riderCut.dash){
      act(dt,'approach',routeTime+.66+age,frame);
      return;
    }
    // Only elide time off camera. Keep the existing door clearance,
    // cushion contact, passenger mass and real-time belt action.
    door??=frontDoor(cabin,mirrors?.left);
    const t=age<riderCut.belt?ENTRY_SECONDS*(age-riderCut.dash)/(riderCut.belt-riderCut.dash):
      ENTRY_SECONDS+age-riderCut.belt;
    moveDoor(dt,frame,t);
    if(entry>=seatedAt){latch();change('riding');}
  }
  function leaveCut(frame,dt,moved){
    if(!released){
      if(moved){change('riding');return;}
      if(age<riderCut.empty){
        act(dt,'riding',age+BUCKLE_TIME,frame);
        return;
      }
      removeActor();status.exitStyle='cut';
    }
    // The first frame of the empty seat is also the first frame without
    // the belt. No exit effect, shutter, unbuckle or door sound.
    weight(kg*(1-ease(riderCut.empty,riderCut.empty+.85,age)));
    if(moved||age>=riderCut.return){weight(0);change('departed');}
  }
  function retire(frame){
    const dt=seconds(frame);
    if(released){
      elapsed+=dt;
      if(load)weight(kg*(1-ease(0,1.2,elapsed)));
      if(trace){trace.update(traceAmount*(1-ease(3,37,elapsed)));return elapsed>=37;}
      return load===0;
    }
    clock+=dt;
    if(returning){returnStep(frame,dt);return false;}
    const target=waitAt||mark;
    const distance=Math.hypot(target.x-frame.position.x,target.z-frame.position.z);
    if(frame.transitioning||distance<10||sight.roadside(target,frame.mode))offscreen=0;
    else offscreen+=dt;
    if(offscreen>1.4)return true;
    hold+=dt;
    if(distance<40||hold>.135){
      act(hold,'waiting',clock,frame,distance);hold=0;
    }
    return false;
  }
  let attempted=false;
  function waiting(frame,dt,speed,stationary){
    if(v6&&frame.expired){
      status.pullIn=null;
      if(phase==='loading')removeActor();
      change('missed');return;
    }
    const dx=site.x-frame.position.x,dz=site.z-frame.position.z;
    const distance=Math.hypot(dx,dz);
    const ahead=-Math.sin(site.heading)*dx-Math.cos(site.heading)*dz;
    if(phase==='loading'){
      // If a slow transfer consumed the braking distance, leave this
      // opportunity behind. QA may start at the surveyed parking spot.
      if(!offer.force&&(distance<brakingDistance(speed)||ahead<0)){
        change('missed');removeActor();return;
      }
      change('waiting');status.visible=platform.visible=true;
    }
    if(distance>525||ahead< -18&&distance>21){status.pullIn=null;change('missed');return;}
    if(v6&&(!attempted||status.pullIn)){
      status.pullIn=pullInControls(world.county,site,frame,distance,status.pullIn);
      if(status.pullIn)attempted=true;
    }
    local.copy(mark);cabin.worldToLocal(local);
    if(status.pullIn){
      status.approachX=local.x;
      status.approachZ=local.z;
    }
    // Stay off the running surface. A car heading for the waiting point
    // prompts a pair of quick steps toward its surveyed outer refuge.
    if(refuge){
      const danger=Math.abs(local.x)<1.75&&Math.abs(local.z)<Math.min(34,speed*1.48+3.4);
      if(danger||origin.retreat){
        const step=origin.retreat??={progress:0,delta:refuge.clone().sub(mark).applyAxisAngle(up,-origin.heading)};
        step.progress=clamp(step.progress+(danger?1:-1)*dt/.87,0,1);
        origin.point.lerpVectors(mark,refuge,step.progress);
        if(!step.progress)origin.retreat=null;
      }
    }
    const reaction=speed*2.9+speed*speed/9;
    // The initial signal is often distant. Keep the photographer's
    // second appeal visible for the first seconds of the tracking shot.
    if(v6&&photograph&&status.pullIn&&wave===1&&distance<29&&distance>6&&
       clock-hailStart>hailDuration*.86&&!origin.retreat)wave=2;
    if(!wave&&distance<Math.max(photograph?56:39,reaction)&&ahead> -3){
      wave=1;hailStart=clock;hailDistance=distance;
    }
    // A second appeal only to a driver who has actually drawn closer.
    // No looping at a parked car, and never call after a passing driver.
    if(photograph&&wave===1&&clock-hailStart>hailDuration+.48&&distance<hailDistance-14&&
        distance<32&&distance>9&&ahead>7&&speed>.65&&!origin.retreat)wave=2;
    hold+=dt;
    if(distance<45||hold>(distance>120?.18:.067)||!age){
      const look=clamp(wrap(Math.atan2(dx,dz)-origin.heading),-.73,.73);
      act(hold,'waiting',age,frame,distance,look);hold=0;
    }
    const beside=distance<=7.7&&local.x< -1.34&&Math.abs(local.y)<1.18&&
      Math.cos(frame.heading-site.heading)>.83;
    const candidate=beside&&!frame.hazard&&!frame.unsafe&&frame.grounded!==false&&speed<3/3.6;
    if(v6)stopped(frame,dt,candidate&&stationary&&!origin.retreat);
    else still=candidate?still+dt:0;
    status.stopped=still;
    if(still>=2&&stationary&&!origin.retreat){
      status.pullIn=null;
      if(safe(frame,site))board(frame);
      else still=v6?0:1.42;
    }
  }
  function leaveAt(frame,step){
    cabin.localToWorld(corner.set(-step,0,.86));
    corner.y=world.groundHeightAt(corner.x,corner.z)+.021;
    if(!safe(frame,corner))return false;
    if(!v6){
      waitAt=corner.clone();door=frontDoor(cabin,mirrors?.left);
      const target=platform.worldToLocal(waitAt.clone());
      // Re-survey the new roadside. Entry data from another bay is stale.
      performance.plan(target,-2.22,surface);
      entry=seatedAt;reboard=false;
      parked.copy(cabin.position);heading=frame.heading;
    }
    change('exiting');
    return true;
  }
  function settleExit(frame){
    still=0;
    if(leaveAt(frame,3.1)||leaveAt(frame,2.44)||!v6)return;
    // Two fixed steps can straddle the gravel strip between the edge of
    // the driving surface (+.60) and the stone wall clearance (+.84).
    // Aim at the strip, then check the full swept path just as before.
    cabin.localToWorld(corner.set(0,0,.86));
    const q=world.county?.nearest(corner.x,corner.z,{radius:12});
    if(!q)return;
    const along=Math.abs(q.tx*Math.sin(frame.heading)+q.tz*Math.cos(frame.heading));
    const step=(q.width*.5+.72-q.distance)/along;
    if(step>=2.08&&step<3.1)leaveAt(frame,step);
  }
  function riding(frame,dt,stationary){
    const quiet=frame.exit&&!frame.speaking&&!frame.hazard&&!frame.unsafe&&!frame.collision;
    if(quiet)watch+=dt;
    else sight.interrupt();
    if(!v6&&watch>requestStop)askingForStop=true;
    gesture=askingForStop?pulse(0,.74,1.54,2.27,watch-requestStop):0;
    status.requestingStop=askingForStop;
    act(dt,'riding',age+BUCKLE_TIME,frame,0,sway(frame,dt));
    if(photograph&&!v6&&age>4){
      trace??=breathMark(cabin);
      traceAmount=ease(4,21,age);
      trace?.update(traceAmount);
    }
    const moving=Math.abs(frame.speed)>.55;
    if(v6&&!moving)sight.interrupt();
    if(quiet&&!askingForStop&&(!v6||moving)&&sight.seated(frame,dt)){
      status.exitStyle='unseen';change('departed');
      if(photograph&&!v6)fx('shutter');
      removeActor();return;
    }
    status.unseen=sight.hidden;
    if(v6){
      stopped(frame,dt,stationary&&quiet);
      if(still>=2)settleExit(frame);
      return;
    }
    if(!askingForStop)return;
    still=stationary&&quiet?still+dt:0;
    if(still>=2&&watch>=requestStop+2.5)settleExit(frame);
  }
  function update(frame){
    const dt=seconds(frame),speed=Math.abs(frame.speed||0);
    if(frame.active===false||frame.paused){interrupt();return;}
    const stationary=!frame.unsafe&&!frame.collision&&!frame.driving&&frame.grounded!==false&&speed<.13;
    // Keep cuts aligned with the dialogue when rendering falls behind
    // simulation. A missed frame can't count towards either secure stop
    // or a period out of sight. Discard hidden-tab and long-stall time.
    const cut=v6&&stationary&&(phase==='entry'||phase==='exiting');
    const advance=cut&&dt>0&&frame.elapsed>0&&frame.elapsed<=1?Math.min(frame.elapsed,.5):dt;
    clock+=advance;age+=advance;status.age=age;
    if(phase==='loading'||phase==='waiting')return waiting(frame,dt,speed,stationary);
    if(phase==='riding')return riding(frame,dt,stationary);
    const displaced=Math.hypot(parked.x-frame.position.x,parked.z-frame.position.z)>.12||
      Math.abs(wrap(frame.heading-heading))>.06;
    const moved=displaced||!stationary;
    if(v6&&phase==='entry')return boardCut(frame,dt,moved);
    if(v6&&phase==='exiting')return leaveCut(frame,dt,moved);
    if(phase==='exiting'){
      if(returning){returnStep(frame,dt);return;}
      if(moved&&entry>2.43)reboard=true;
      moveDoor(dt,frame,entry+dt*(reboard?1.7:-1));
      if(!reboard&&entry<=2.43&&platform.parent===cabin)anchor();
      if(reboard&&entry>=seatedAt){
        latch();change('riding');watch=requestStop+2.5;
      }else if(!entry){latch();unclip();walkAway(waitAt);}
      return;
    }
    if(moved&&(phase!=='entry'||entry<weightAt)){abort();return;}
    if(phase==='approach'){
      stepSound(age-dt,age);
      act(dt,'approach',age,frame);
      if(age>=routeTime)change('asking');
    }else if(phase==='asking'){
      // A resumed question may outlast the original stop. Keep him at the
      // glass until it finishes. Movement above still aborts immediately.
      act(dt,'approach',routeTime+Math.min(age,ask),frame);
      if(age>=ask&&!frame.requestPending){
        if(!safe(frame,site))abort();
        else beginEntry();
      }
    }else if(phase==='entry'){
      moveDoor(dt,frame,entry+dt*(moved&&entry<5.28?1.57:1));
      if(entry>=seatedAt){latch();change('riding');}
    }
  }
  return {update,interrupt,resume,retire,
    get retired(){return phase==='missed'||phase==='departed';},
    dispose(){removeActor();trace?.dispose();trace=null;weight(0);}};
}
