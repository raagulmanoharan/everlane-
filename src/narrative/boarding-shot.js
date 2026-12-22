import {MathUtils,Vector3} from 'three';

const hold=new Set(['brake','handbrake']);
// Seconds on the encounter clock. The actor and camera share the exact
// cut boundaries, including when a slow frame straddles the empty seat.
export const riderCut=Object.freeze({dash:2.4,belt:5.2,settle:5.97,empty:1.35,return:3.1});
export function boardingControls(status,input){
  const shot=boardingShot(status);
  return shot==='pull-in'?status.pullIn:shot?hold:input;
}

// The approach has live steering and brakes. The door and seat cuts wait
// for the encounter to confirm a secure stop and a clear swept path.
export function boardingShot(status){
  if(status?.id!=='photographer'&&!(status?.v6&&status.id==='stranger'))return null;
  if(status.v6){
    // Cut away for his last steps to the door while both brakes hold.
    if(status.phase==='waiting'&&status.pullIn)return status.stopped>.42?'windscreen':'pull-in';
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
  let shot=null,previous=null,fov,inside,lean;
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
      inside=shot==='windscreen'||shot==='buckle'||shot==='window'||shot==='seat'||shot==='glass'||shot==='dashboard'||shot==='empty';
      cut(inside?'cockpit':'third-person');
    }
    if(!shot)return;
    const {phase,age,entry}=status;
    const stranger=status.id==='stranger';
    if(shot==='pull-in'){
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
      const turn=ease(status.stopped,.42,2);
      fov=46;
      gaze.yaw=.09+.21*turn;gaze.pitch=-.085-.035*turn;
      return gaze;
    }else if(shot==='glass'){
      // Look out through the actual nearside pane. Leave the shoulder
      // strap and the camera in frame as he bends under the roof rail.
      const settle=ease(age,stranger?.51:0,2.32);
      fov=stranger?49+2*settle:54-3*settle;
      gaze.yaw=1.788+.038*settle;gaze.pitch=-.126-.024*settle;
      return gaze;
    }else if(shot==='dashboard'){
      // Let the door and seat carry the offscreen move. Return to
      // the passenger for the real-time fastening of the belt.
      const glance=ease(age,riderCut.dash,4.55),up=ease(age,5.18,7.42);
      fov=47+3*up;
      gaze.yaw=.027-.065*glance+.065*up;gaze.pitch=-.33-.092*glance+.24*up;
      return gaze;
    }else if(shot==='buckle'){
      // Pick him up after the door latches, while the belt is in his
      // hand. Follow the strap down, then let his face settle into frame.
      const draw=ease(age,6.12,6.73),relax=ease(age,6.78,7.4);
      fov=71-5*relax;
      // Look down into the lap, behind the plane of the mirror. A
      // forward lean here would bring a second, cropped face into shot.
      lean=.033-.028*relax;
      gaze.yaw=1.58+.01*relax;
      gaze.pitch=-.477-.121*draw+.358*relax;
      return gaze;
    }else if(shot==='parked'){
      const hold=ease(age,0,riderCut.empty);
      eye.set((stranger?-.89:.83)-.075*hold,1.28,5.08-.16*hold);target.set(-.13,.97,.02);
      fov=43;
    }else if(shot==='empty'){
      const settle=ease(age,riderCut.empty,riderCut.return);
      // His second absence draws the driver's eye past the empty seat
      // to the mirror. No apparition and no extra effect pass.
      fov=65-2*settle;
      gaze.yaw=1.58-(stranger?.24:.022)*settle;
      gaze.pitch=-.241+(stranger?.102:-.083)*settle;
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
    if(shot==='buckle')camera.position.add(eye.set(0,.022,-lean).applyQuaternion(car.quaternion));
    if(!inside){
      camera.position.copy(eye).applyQuaternion(car.quaternion).add(car.position);
      camera.lookAt(aim.copy(target).applyQuaternion(car.quaternion).add(car.position));
    }
    camera.fov=fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  return {update,frame,get shot(){return shot;}};
}
