import {dress} from './v7/wardrobe.js';
import {Group,MathUtils,Vector3} from 'three';
import {brakingDistance} from './turnouts.js';
import {pullInControls} from './pull-in.js';
import {frontDoor} from '../homecoming-door.js';
import {createPerformance} from '../passenger-performance.js';
import {ENTRY_SECONDS} from '../homecoming.js';
import {BUCKLE_TIME,breathMark,bucklePose,footContacts,passengerSight,seatbelt,shadeSeatContact,restingPalmShade} from './passenger-cabin.js';
import {riderCut,strangerCut} from './boarding-shot.js';

const {clamp,damp,lerp}=MathUtils;
const v=(...a)=>new Vector3(...a),up=v(0,1,0);
const ease=(a,b,t)=>MathUtils.smoothstep(t,a,b);
const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
// The photographer closes his eyes more readily. The Stranger can go
// several seconds without looking away, then blink twice while listening.
const photographerBlinks=[1.43,4.78,10.25,13.9],strangerBlinks=[2.91,10.71,11.21,18.8];
function seatedBlink(photo,age){
  const beat=(age+.45*Math.sin(age*.43))%(photo?16.2:21.7);
  for(const at of photo?photographerBlinks:strangerBlinks){
    const since=beat-at;
    if(since>=0&&since<.31)return photo?pulse(0,.09,.127,.31,since):pulse(0,.081,.11,.224,since);
  }
  return 0;
}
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
  const hour=!!flags?.v7;
  if(hour)status.hour=true;
  const photograph=id==='photographer';
  const v6=!!flags?.v6&&(photograph||id==='stranger');
  const ask=hour||photograph||v6?4.3:1.76;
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
  let routeTime=0,liftAge=0,entry=0,door=null,belt=null,trace=null;
  let load=0,elapsed=0,smile=0,lowerEyes=0,eyeContact=0,gesture=0,talk=0,lookHold=0;
  let watch=0,askingForStop=false,heading=0,offscreen=0,waitAt=null,traceAmount=0;
  let returning=null,reboard=false,failed=false,released=false;
  let blend=null,listen=0,seatedTime=0,shaded=false,palmShade;
  let shoulders=0,unfold=0,page=-1,eyeYaw=0,eyePitch=0,lookTime=0,release=0;
  let focus='window',focusAge=1,shutter=-1,pressure=0;
  const targetEye=v(),driverEye=cockpit.driverEye||v(.4,1.278,-.154);
  let intent=0,fixation=0,shoulderTurn=0;
  const performance=createPerformance(man,{
    warmHands:false,askUntil:ask-.15,windowOffset,hailDuration,
    carryCase:(v6&&photograph)||(hour&&(id==='teacher'||id==='fisherman')),
    pose(p,{phase:motion,t,internal,ask:bend,hail,signalTime}){
      fixation=intent=0;
      if(v6){
        // Keep the recorded envelope. The Stranger speaks much more
        // quietly through the lips, without an exaggerated jaw drop.
        p.voice=Math.max(0,p.voice-(photograph?.055:.11))*(photograph?.87:.62);
      }
      windowLean=bend;
      applyWindowPose(p,bend);
      if((v6||hour)&&bend&&motion==='approach'){
        // A glance into the empty seat, then back to the driver. The
        // Stranger studies the cabin longer. Feet and grips remain planted.
        const glance=pulse(.04,.46,photograph?.63:.98,1.47,age)*bend;
        const nod=pulse(1.31,1.67,1.69,2.29,age)*bend;
        p.yaw+=.109*glance;
        p.pitch-=.076*glance+.045*nod;
        p.stoop+=.021*nod;
        fixation=bend*ease(photograph?.59:.92,photograph?.97:1.4,age);
        intent=bend*pulse(.43,.91,1.59,2.39,age);
      }
      signalDriver(p,hail);
      character.pose(p,{phase:motion,t,id,ask:bend});
      if(v6&&!photograph&&hail){
        // A single held palm, not the photographer's repeated appeal.
        // Let his elbow settle before his fingers drop.
        const reach=ease(.74,1.72,signalTime);
        p.right.wrist.lerp(point.set(.41,1.53-.08*reach,-.23),.87*hail);
        p.right.reach.lerp(point.set(.27,1,-.36),.8*hail);
        p.right.elbow.lerp(point.set(.94,-1,.18),hail);
        p.right.curl+=.12*reach*hail;
        p.right.drop+=.021*reach*hail;
      }
      if(photograph){
        const walking=motion==='approach'?1-ease(routeTime-1.4,routeTime-.5,t):0;
        // Apply after prop fitting so the seated clavicles can still lift.
        // The IK goals for the bag, camera and buckle stay where fitted.
        feelingCold(p,motion,t,clock,hail,signalTime,walking);
      }
      // Start the belt draw from the actual grip. The far hand stays
      // planted from the moment it lets go of the door.
      if(hour&&id!=='reluctant'&&(motion==='entry'||motion==='riding'))
        costume.grip(p,internal,motion==='riding',t,liftAge);
      if(motion!=='riding')return;
      bucklePose(p,t,internal,v6||hour);
      if(hour){
        p.voice=Math.max(0,p.voice-.075)*(id==='teacher'?.76:.64);
        const rest=ease(2.06,3.27,t);
        p.lean+=.062*rest;
        p.pitch-=.031*rest;
        if(id!=='reluctant'&&t<BUCKLE_TIME){
          // Lift clear of the rim before reaching across. After the click,
          // lead with the elbow and uncurl above the parcel on the way back.
          const tin=id==='teacher',lift=tin?pulse(0,.092,.092,.36,t):0;
          const letGo=ease(1.78,BUCKLE_TIME,t),arc=4*letGo*(1-letGo);
          const hand=p.right;
          hand.wrist.x+=.022*(lift+arc);
          hand.wrist.y+=.038*lift+(tin?.065:.086)*arc;
          hand.elbow.x+=.5*arc;hand.elbow.y+=.5*arc;
          hand.reach.z-=.21*arc;hand.reach.y+=(tin?.055:.23)*arc;
          hand.curl-=(tin?.035:.09)*arc;
        }
      }
      if(v6){
        // Take the belt's weight through the shoulder and look down at
        // the latch. The planted hand on the camera stays in its IK fit.
        const check=pulse(.45,1.26,1.72,2.54,t);
        // As the conversation ends he sits forward to watch the road.
        // Bring the crown back inside the calibrated mirror envelope
        // before an unseen exit can qualify (2.15 seconds).
        const rest=1-ease(.18,1.77,watch);
        const relax=ease(1.59,3.95,t)*rest;
        // A little more travel in the lumbar joints takes the spare
        // centimetre out of the jacket-to-backrest gap. Keep the pelvis
        // and both shoes on their original measured contacts.
        const cushion=ease(2.12,photograph?5.15:4.08,t)*rest;
        p.pitch-=.16*check+.019*relax+.037*cushion;
        p.yaw-=.15*check;
        p.lean+=.056*relax+.079*cushion;
        p.stoop+=.009*relax;
        // He braces first, then exhales. A quiet change of posture in the
        // Stranger replaces one fixed, forward-facing pose on both rides.
        if(!photograph){
          const settle=pulse(2.04,3.3,3.86,5.9,t);
          p.roll-=.051*settle;
          p.left.drop+=.014*settle;
          p.pitch-=.095*settle;
          p.yaw-=.133*settle;
          // One change of weight during the long silence. Let the ear
          // lead a turn towards the sound of paper, then release the hand.
          const folded=phase==='riding'?pulse(9.3,11.8,14.7,16.8,age):0;
          p.roll-=.018*listen+.044*folded+.031*pulse(.15,.39,.64,1.28,page);
          p.pitch+=.076*listen-.135*folded;
          p.right.drop+=.015*listen;
          p.stoop+=.013*folded-.009*listen;
          p.twist-=.047*listen;
          // The Stranger draws one shoulder in and lets his fingers
          // curve over his knees. Keep his wrists on the fitted lap.
          const drape=ease(1.91,2.85,t);
          p.right.drop+=.012*drape;
          p.right.elbow.x-=.23*drape;
          p.right.elbow.z+=.13*drape;
          p.left.reach.y-=.018*drape;
          p.right.reach.y-=.021*drape;
          p.right.wrist.y+=.001*drape;
          p.right.curl-=.021*folded;
          // The turn starts at the eyes. A shorter movement through the
          // ribs follows it. Ease out before the final sight-line check.
          const follow=shoulders*drape*rest;
          p.twist+=.117*follow;
          p.yaw-=.057*follow;
          p.roll+=.042*follow;
          p.left.drop+=.006*follow+.008*drape+.008*release;
          p.right.drop-=.011*follow;
          p.right.elbow.z-=.14*follow;
          p.lean-=.038*Math.abs(follow);
          // As the far shoulder turns back, lean just clear of the
          // bolster. Let the chin compensate to keep eye contact.
          const across=eyeContact*drape*rest;
          p.lean-=.071*across;
          p.pitch+=.037*across;
          // One hand draws back on the questions. The other slips down
          // the knee a beat after the paper, fingers following the cloth.
          const fingers=drape*unfold;
          p.left.reach.y+=.024*fingers;
          p.left.reach.x+=.04*fingers;
          p.left.curl-=.009*fingers;
          p.left.wrist.z+=.012*fingers;
          p.left.wrist.y-=.0075*fingers+.0016*follow+.001*across+.0015*drape;
          p.left.elbow.y+=.19*fingers;
          p.left.drop-=.011*fingers;
          // Draw the far thumb in while he listens. The near thumb and
          // little finger answer a beat later as his grip slackens.
          p.left.drape+=.12*fingers;
          const slide=drape*pulse(.29,1.15,2.45,4.24,page);
          p.right.drape-=.18*slide;
          p.right.wrist.z-=.026*slide;
          p.right.wrist.y+=.009*slide+.0016*follow-.0055*across;
          p.right.reach.y-=.081*slide;
          p.right.curl+=.030*slide;
          p.right.elbow.x-=.18*slide+.18*release;
        }else if(lowerEyes){
          // His shoulders fold a beat behind his eyes, towards the SLR.
          p.pitch-=.173*lowerEyes;
          p.lean-=.056*lowerEyes;
          p.roll-=.048*lowerEyes;
          p.stoop+=.016*lowerEyes;
          // Ease the supporting fingers across the corner of the SLR.
          p.left.wrist.y+=.006*lowerEyes;
          p.left.curl-=.054*lowerEyes;
          p.left.drape-=.083*lowerEyes;
        }
      }
      p.pitch-=lowerEyes*.305;
      faceDriver(p,eyeContact);
      if(hour&&phase==='riding'){
        p.blink=seatedBlink(id==='teacher',age+(id==='reluctant'?1.6:0));
        eyeYaw=-.067*eyeContact+.015*Math.sin(clock*.92);eyePitch=-.116*lowerEyes;
      }
      if(v6&&phase==='riding'){
        // Transfer part of the head turn into the shoulders while
        // preserving the sightline, pelvis, and arm contact targets.
        p.twist-=shoulderTurn;
        p.yaw+=shoulderTurn;
        p.lean-=(photograph?.90:.55)*shoulderTurn;
        p.right.drop-=.065*shoulderTurn;
        fixation=eyeContact*ease(.15,.51,focusAge);
        intent=photograph?Math.max(.44*smile,eyeContact*(1-.64*ease(.87,1.7,focusAge))):
          Math.max(.56*unfold,.93*listen,.8*eyeContact);
        const blink=seatedBlink(photograph,age)*ease(.48,.72,focusAge);
        // A blink follows the exposure, never obscuring his first look.
        p.blink=photograph?Math.max(blink*(1-pulse(-.05,0,.62,.79,shutter)),pulse(.23,.325,.361,.53,shutter),
          focus==='down'?pulse(.57,.66,.72,.89,focusAge):0):blink;
      }
      if(v6&&!photograph){
        // Hold the first fixation through the sound, then blink once as
        // his head catches up. Let his eyelids soften on the last line.
        const lid=.17+.09*eyeContact+.08*listen;
        const blink=Math.max(p.blink*(1-pulse(-.08,.03,.89,1.1,page)),
          pulse(.83,.93,.954,1.09,page),pulse(.39,.48,.51,.64,lookTime));
        p.blink=lerp(lid,1,blink);
      }
      // The small movement at the advance lever is confined to the thumb.
      // Keep wrists and camera planted throughout the recollection.
      if(photograph)p.right.drape+=.12*lowerEyes+.19*pulse(.34,.57,.62,.94,shutter);
      // One quiet palm toward the verge. During normal conversation only
      // a small turn of the wrist, never a lifted camera.
      const lift=gesture||(!photograph&&!v6&&!hour?talk*.29:0);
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
  const costume=hour?dress(platform,man,id):null;
  platform.add(man);scene.add(platform);

  function change(next){
    if(v6&&next==='entry')void sound?.prepareBoarding?.(photograph?'photographer':'stranger');
    status.phase=phase=next;status.age=age=still=0;
    sight.interrupt();
  }
  function weight(value){
    if(load!==value){load=value;physics.vehicle.setPassengerLoad(value);}
    status.load=value;
  }
  function latch(){
    door?.dispose();door=null;status.angle=0;
    if(v6)sound?.releaseBoarding?.();
  }
  function unclip(){
    belt?.dispose();belt=null;
  }
  function removeActor(){
    if(released)return;
    released=true;status.visible=false;latch();unclip();
    platform.removeFromParent();feet.dispose();costume?.dispose();character.dispose();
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
    return safeDoorPath(world,{x:frame.position.x,y:frame.position.y,z:frame.position.z,heading:frame.heading},target,hour?12:8.4);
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
    // In the locked verge shot the Stranger stays a few metres from the
    // lens even with the sedan far away. Keep the jacket and hair stable.
    const close=v6&&!photograph&&motion==='waiting'&&status.pullIn;
    if(fixation)cabin.localToWorld(targetEye.copy(driverEye));
    character.update(dt,{phase:motion,t,distance:close?4:distance,smile,ask:windowLean,atGlass:v6&&motion==='approach',
      eyeYaw,eyePitch,release,pressure,intent,fixation,targetEye});
    costume?.show(ride,frame.presence??1,motion,t,distance);
    if((v6||hour)&&ride&&!shaded){
      shadeSeatContact(man,cabin,!photograph);
      shaded=true;
    }
    if(v6&&!photograph&&ride){
      if(t>=3.1)palmShade??=restingPalmShade(man,cabin);
      palmShade?.(ease(3.1,3.65,t));
    }
    feet.update(distance<36&&!ride&&(motion!=='entry'||t<3.85));
    return angle;
  }
  function sway(frame,dt){
    if(hour)liftAge=frame.liftAge??0;
    const stranger=v6&&!photograph;
    page=stranger?frame.pageAge??-1:-1;
    listen=pulse(.17,.59,1.35,3.4,page);
    const turn=frame.look==='driver'||stranger&&frame.passengerLine==='stranger19';
    if(stranger){
      // The breath comes out after the head turns. Relax the far hand
      // and let the near fingers take the weight as the paper settles.
      release=pulse(.46,1.41,2.83,4.62,page);
      const across=turn||frame.look==='across';
      const question=frame.passengerLine==='stranger07'||frame.passengerLine==='stranger11'||
        frame.passengerLine==='stranger14'||frame.passengerLine==='stranger16';
      const glance=pulse(17,18.9,21.7,23.5,age);
      shoulders=damp(shoulders,across?-1:.15-.83*glance-.94*listen,2.65,dt);
      unfold=damp(unfold,question?1:Math.max(.72*glance,.34*listen),question?3.7:2.1,dt);
      // The eyes find the sound before the slower neck and shoulders.
      // Let the gaze settle again as the face comes round to the driver.
      lookTime=turn?lookTime+dt:0;
      eyeYaw=-.209*pulse(.035,.143,.23,.83,page)-.04*listen+.079*pulse(1.72,1.96,2.24,3.19,page)
        -.147*pulse(0,.095,.19,.57,lookTime);
      eyePitch=.064*pulse(.055,.19,.33,.91,page)-.025*listen;
    }
    // A glance at the camera when remembering his wife. Keep the slight
    // smile in view and lift his chin on the breath after the line. Save
    // the sustained bow for the later admission about the photographs.
    const fond=v6&&photograph&&frame.smile>0;
    if(v6&&photograph)lookHold=turn||frame.exit||fond?0:frame.look==='down'?2.7:Math.max(0,lookHold-dt);
    const down=frame.look==='down'||lookHold>0;
    if(v6){
      const target=turn?'driver':down?'down':frame.look||'window';
      focusAge=target===focus?focusAge+dt:dt;
      focus=target;
      shoulderTurn=damp(shoulderTurn,turn?(photograph?.117:.047):0,photograph?3.2:2.4,dt);
      const lead=pulse(0,.086,.147,.52,focusAge);
      if(photograph){
        shutter=frame.shutterAge??-1;
        pressure=pulse(0,.048,.13,.318,shutter);
        // Find the horizon, then the driver, then the camera in his lap.
        // The head follows on the slower, existing seated turn.
        eyeYaw=(turn?-.185:down?-.081:focus==='light'?.18:.112)*lead;
        eyePitch=(down?-.164:focus==='light'?.108:.036)*lead
          -.061*pulse(.14,.23,.29,.63,shutter);
      }else{
        if(focus==='across')eyeYaw-=.158*lead;
        if(down)eyePitch-=.144*lead;
      }
    }
    const glance=fond?.29+.24*pulse(0,.31,.59,1.36,focusAge):1;
    lowerEyes=damp(lowerEyes,down?glance:0,3.6,dt);
    eyeContact=damp(eyeContact,turn?1:0,7,dt);
    smile=damp(smile,clamp(frame.smile||0,0,1),frame.smile?3.4:1.45,dt);
    talk=damp(talk,frame.speaking?1:0,4,dt);
    if(gesture)return -.62*gesture;
    if(frame.exit)return .06;
    if(turn)return driverLook;
    if((v6||hour)&&frame.look==='across')return -.61;
    if(v6&&frame.look==='light')return .96;
    if(down)return lookHold>0?-.23:-.031;
    if(stranger){
      // First look far out of the window, then across to the driver
      // once. No repeated glance cycle while waiting for the first line.
      const quiet=.18+.7*pulse(2.6,4.15,8.6,10.1,age)-.84*pulse(17,18.9,21.7,23.5,age);
      return lerp(quiet+.046*Math.sin(age*.68),-.84,listen);
    }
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
    if(strapping)belt??=seatbelt(cabin,v6||hour);
    belt?.update(entry-ENTRY_SECONDS);
    door?.set(angle);status.angle=angle;status.entry=entry;
    if(v6)sound?.passengerDoor?.(angle);
    if(trace){
      trace.update(traceAmount*ease(5.41,seatedAt,entry));
      if(entry<5.41){trace.dispose();trace=null;}
    }
  }
  function resume(){
    attach();change('riding');entry=seatedAt;
    status.visible=true;status.entry=entry;
    act(0,'riding',BUCKLE_TIME,{});weight(kg);
    belt=seatbelt(cabin,v6||hour);belt.update(BUCKLE_TIME);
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
    change(v6||hour?'entry':'approach');
    // Rebase before this same render. Carrying the old world translation
    // into a frame below the car would move the person by an entire county.
    act(0,'approach',v6||hour?routeTime+.66:0,frame);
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
    // Leave time to work the leading foot over the sill while the other
    // heel bears weight. Arthur approaches the step sooner and lingers.
    // The door, luggage, cushion load and Foley all follow this same time.
    // Leave the first latch, the belt and every interview timestamp intact.
    const step=hour&&id==='fisherman'?.25:hour&&id==='teacher'?.13:0;
    const move=step*(ease(.8,2.08,t)-2*ease(2.08,3.68,t)+ease(3.68,5.6,t));
    moveDoor(dt,frame,t+move);
    if(entry>=seatedAt){latch();change('riding');}
  }
  function leaveCut(frame,dt,moved){
    const exitCut=photograph?riderCut:strangerCut;
    if(!released){
      if(moved){change('riding');return;}
      if(age<exitCut.empty){
        if(!photograph){
          eyeYaw=-.164*pulse(0,.09,.19,.61,age);
          // Keep the fixation acquired during the last line. Starting
          // another ramp at zero made his eyes slide past the driver.
          eyeContact=damp(eyeContact,1,4.6,dt);
        }
        act(dt,'riding',seatedTime+age,frame,0,photograph?0:lerp(.06,driverLook,ease(.085,.24,age)));
        return;
      }
      removeActor();status.exitStyle='cut';
    }
    // The first frame of the empty seat is also the first frame without
    // the belt. No exit effect, shutter, unbuckle or door sound.
    weight(kg*(1-ease(exitCut.empty,exitCut.empty+.85,age)));
    if(moved||age>=exitCut.return){weight(0);change('departed');}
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
    const beside=distance<=(hour?12:7.7)&&local.x< -1.34&&Math.abs(local.y)<1.18&&
      Math.cos(frame.heading-site.heading)>.83;
    const candidate=beside&&!frame.hazard&&!frame.unsafe&&frame.grounded!==false&&speed<3/3.6;
    if(v6||hour)stopped(frame,dt,candidate&&stationary&&!origin.retreat);
    else still=candidate?still+dt:0;
    status.stopped=still;
    if(still>=2-1e-7&&stationary&&!origin.retreat){
      status.pullIn=null;
      if(safe(frame,site))board(frame);
      else still=v6||hour?0:1.42;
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
    seatedTime=age+BUCKLE_TIME;
    act(dt,'riding',seatedTime,frame,0,sway(frame,dt));
    if(photograph&&!v6&&age>4){
      trace??=breathMark(cabin);
      traceAmount=ease(4,21,age);
      trace?.update(traceAmount);
    }
    if(hour){
      const alpha=frame.presence??1;
      weight(kg*alpha);belt?.fade(alpha);return;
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
    const advance=hour&&phase==='entry'?frame.seconds:cut&&dt>0&&frame.elapsed>0&&frame.elapsed<=1?Math.min(frame.elapsed,.5):dt;
    clock+=advance;age+=advance;status.age=age;
    if(phase==='loading'||phase==='waiting')return waiting(frame,dt,speed,stationary);
    if(phase==='riding')return riding(frame,dt,stationary);
    const displaced=Math.hypot(parked.x-frame.position.x,parked.z-frame.position.z)>.12||
      Math.abs(wrap(frame.heading-heading))>.06;
    const moved=displaced||!stationary;
    if(hour&&phase==='entry'&&moved){latch();unclip();resume();return;}
    if((v6||hour)&&phase==='entry')return boardCut(frame,dt,moved);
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
