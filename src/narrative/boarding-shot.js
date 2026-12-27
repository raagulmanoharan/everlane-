import {MathUtils,Vector3} from 'three';

const hold=new Set(['brake','handbrake']);
// Seconds on the encounter clock. The actor and camera share the exact
// cut boundaries, including when a slow frame straddles the empty seat.
export const riderCut=Object.freeze({dash:2.4,belt:5.2,settle:5.97,empty:1.35,return:3.1});
export const strangerCut=Object.freeze({...riderCut,settle:6.34,away:1.1,empty:2.14,return:3.82});
export function boardingControls(status,input){
  const shot=boardingShot(status);
  return shot==='pull-in'?status.pullIn:shot?hold:input;
}

// The approach has live steering and brakes. The door and seat cuts wait
// for the encounter to confirm a secure stop and a clear swept path.
export function boardingShot(status){
  if(status?.hour&&status.phase==='entry')return status.age<riderCut.dash?'glass':status.age<riderCut.settle?'dashboard':'buckle';
  if(status?.id!=='photographer'&&!(status?.v6&&status.id==='stranger'))return null;
  if(status.v6){
    // Cut away for his last steps to the door while both brakes hold.
    if(status.phase==='waiting'&&status.pullIn)return status.stopped>.42?'windscreen':'pull-in';
    if(status.id==='stranger'){
      if(status.phase==='entry')return status.age<strangerCut.dash?'glass':status.age<strangerCut.settle?'lamp':'profile';
      if(status.phase==='exiting')return status.age<strangerCut.away?'profile':status.age<strangerCut.empty?'road':'vacant';
    }
    if(status.phase==='entry')return status.age<riderCut.dash?'glass':status.age<riderCut.settle?'dashboard':'buckle';
    if(status.phase==='exiting')return status.age<riderCut.empty?'parked':'empty';
    return null;
  }
  switch(status.phase){
    case 'approach':return status.age<status.walkTime-1.08?'verge':'window';
    case 'asking':return 'window';
    case 'entry':return status.entry>=5.44?'seat':'door';
    default:return null;
  }
}

const ease=(t,a,b)=>MathUtils.smoothstep(t,a,b);
export function createBoardingCamera({camera,cut,begin,restore}){
  const eye=new Vector3(),target=new Vector3();
  let shot=null,previous=null,fov,inside,lean,tripod=false;
  const aim=new Vector3(),gaze={yaw:0,pitch:0};
  function update(status){
    const next=boardingShot(status);
    if(shot!==next){
      if(!next){
        shot=null;
        restore(previous);previous=null;
        return;
      }
      if(!shot)previous=begin();
      shot=next;
      inside=shot==='windscreen'||shot==='buckle'||shot==='window'||shot==='seat'||shot==='glass'||
        shot==='dashboard'||shot==='empty'||shot==='profile'||shot==='road'||shot==='vacant';
      cut(inside?'cockpit':'third-person');
    }
    if(!shot)return;
    const {phase,age,entry}=status;
    lean=0;
    const stranger=status.id==='stranger';
    tripod=stranger&&shot==='pull-in';
    if(tripod){
      // Outside the car for once. The Stranger watches the headlights
      // approach. Keep the lens still, planted just inside the verge
      // beyond the surveyed stop, looking back along the lane.
      const {x,y,z,heading}=status.site,c=Math.cos(heading),s=Math.sin(heading);
      eye.set(x+1.67*c-3.82*s,y+1.17,z-1.67*s-3.82*c);
      target.set(x+1.96*c,y+1.07,z-1.96*s);
      fov=40;
    }else if(shot==='pull-in'){
      // Stay just off the nearside rear wing, inside the swept width of
      // the surveyed bay. Follow the actual mark around the bend so
      // a slow or off-centre approach cannot crop his face.
      const stop=ease(status.stopped||0,0,1.9);
      const u=ease(status.pullIn.age,0,4.6);
      eye.set(-1.18-.28*u,1.48-.22*u,4.62-.59*u);
      const x=status.approachX??-3.8,z=status.approachZ??-6;
      const near=1-ease(-z,1,18);
      target.set(x*(.72-.13*near)-.42,1.09+.11*u,Math.min(.5,z*.78)-.55);
      fov=43-2*u-2*stop;
    }else if(shot==='windscreen'){
      if(stranger){
        // Hold the now empty road as the body stops pitching.
        fov=35;
        gaze.yaw=.013;gaze.pitch=-.027;
        return gaze;
      }
      const turn=ease(status.stopped,.42,2);
      fov=46;
      gaze.yaw=.09+.21*turn;gaze.pitch=-.085-.035*turn;
      return gaze;
    }else if(shot==='glass'){
      // Look out through the actual nearside pane. Leave the shoulder
      // strap and the camera in frame as he bends under the roof rail.
      const settle=ease(age,0,2.32);
      if(status.hour){lean=.114;fov=53;gaze.yaw=1.735;gaze.pitch=.036;return gaze;}
      fov=stranger?40:54-3*settle;
      gaze.yaw=stranger?1.782:1.788+.038*settle;
      gaze.pitch=stranger?-.065:-.126-.024*settle;
      return gaze;
    }else if(shot==='lamp'){
      // Stay with the headlamps while the door opens on the far side.
      const move=ease(age,strangerCut.dash,strangerCut.settle);
      eye.set(.72-.38*move,1.18,-4.25);
      target.set(-.08,1.045,-.55);
      fov=31;
    }else if(shot==='profile'||shot==='vacant'){
      // Repeat one exact locked composition three times. A passenger
      // facing the road, his last look, then just the hillside beyond.
      const narrow=camera.aspect<1;
      fov=narrow?48:40;
      gaze.yaw=narrow?1.885:1.725;gaze.pitch=-.205;
      return gaze;
    }else if(shot==='road'){
      fov=35;
      gaze.yaw=.013;gaze.pitch=-.027;
      return gaze;
    }else if(shot==='dashboard'){
      // Follow his case past the hinge to the footwell as the seat
      // takes weight. Then pick up his hand on the shoulder belt.
      // Pan with the case under the pillar. Widen to include his feet
      // and the sill, then let him lean into frame before following the
      // handle down. The buckle stays a separate, tighter shot.
      const cross=ease(age,2.53,3.88),settle=ease(age,3.69,4.55),up=ease(age,4.9,5.97);
      const step=ease(age,2.86,3.51)*(1-ease(age,3.65,4.02));
      const narrow=camera.aspect<1?step:0;
      fov=49-6*cross-3*settle+8*step+5*narrow;
      gaze.yaw=1.738-.503*cross-.138*settle+.24*up+.174*narrow;
      gaze.pitch=-.28+.088*cross-.294*settle+.115*up-.203*step;
      return gaze;
    }else if(shot==='buckle'){
      // An insert on the real belt. Follow the hand down the jacket
      // and hold on the latch as he releases it beside the camera.
      const draw=ease(age,6.08,6.91);
      fov=camera.aspect<1?54:43;
      lean=.033+.039*draw;
      gaze.yaw=1.73+.225*draw;
      gaze.pitch=-.373-.561*draw;
      return gaze;
    }else if(shot==='parked'){
      const hold=ease(age,0,riderCut.empty);
      eye.set(.83-.075*hold,1.28,5.08-.16*hold);target.set(-.13,.97,.02);
      fov=43;
    }else if(shot==='empty'){
      const settle=ease(age,riderCut.empty,riderCut.return);
      fov=65-2*settle;
      gaze.yaw=1.58-.022*settle;
      gaze.pitch=-.241-.083*settle;
      return gaze;
    }else if(shot==='verge'){
      // Stay on the carriageway. Look past the end of the car opposite the
      // waiting man so parking slightly ahead of him doesn't hide his face.
      const follow=ease(age,0,status.walkTime);
      const end=status.startZ<-.6?1:-1;
      eye.set(-1.43-.42*follow,1.44-.09*follow,end*(3.78-.34*follow));
      target.set(MathUtils.lerp(status.startX,-1.38,follow),1.14,status.startZ*(1-follow));
      fov=43;
    }else if(shot==='door'){
      const swing=ease(entry,.1,4.85);
      eye.set(-2.65-.32*swing,1.32-.19*swing,-3.65+.17*swing);
      target.set(-1.10+.32*swing,1.00-.15*swing,-.08);
      fov=42;
    }else if(shot==='window'){
      const lean=phase==='asking'?ease(age,0,1.35):0;
      fov=72-6*lean;
      gaze.yaw=1.40+.028*lean;gaze.pitch=.028-.077*lean;
      return gaze;
    }else{
      const buckle=ease(entry,5.44,7.8);
      fov=69;
      gaze.yaw=1.49+.075*buckle;gaze.pitch=-.113-.064*buckle;
      return gaze;
    }
  }
  function frame(car){
    if(!shot)return;
    if(shot==='glass'&&lean)camera.position.y-=lean;
    if(shot==='buckle')camera.position.add(eye.set(0,.022,-lean).applyQuaternion(car.quaternion));
    if(tripod){
      camera.position.copy(eye);
      camera.lookAt(target);
    }else if(!inside){
      camera.position.copy(eye).applyQuaternion(car.quaternion).add(car.position);
      camera.lookAt(aim.copy(target).applyQuaternion(car.quaternion).add(car.position));
    }
    camera.fov=fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  return {update,frame,get shot(){return shot;}};
}
