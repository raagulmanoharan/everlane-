import {MathUtils,Vector3} from 'three';

const hold=new Set(['brake','handbrake']);
// Seconds on the encounter clock. The actor and camera share the exact
// cut boundaries, including when a slow frame straddles the empty seat.
export const riderCut=Object.freeze({dash:2.4,belt:5.2,empty:1.35,return:3.1});
export function boardingControls(status,input){
  return boardingShot(status)?hold:input;
}

// Only createEncounter can open a camera interval, after a secure stop.
export function boardingShot(status){
  if(status?.id!=='photographer'&&!(status?.v6&&status.id==='stranger'))return null;
  if(status.v6){
    if(status.phase==='entry')return status.age<riderCut.dash?'glass':'dashboard';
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
  let shot=null,previous=null,fov,inside;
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
      inside=shot==='window'||shot==='seat'||shot==='glass'||shot==='dashboard'||shot==='empty';
      cut(inside?'cockpit':'third-person');
    }
    if(!shot)return;
    const {phase,age,entry}=status;
    if(shot==='glass'){
      // Look out through the actual nearside pane. Leave the shoulder
      // strap and the camera in frame as he bends under the roof rail.
      fov=52;
      gaze.yaw=1.83;gaze.pitch=-.158;
      return gaze;
    }else if(shot==='dashboard'){
      // Hold the wheel and wet road while the door, seat and belt are
      // heard just out of frame. No orbit or visible accelerated motion.
      fov=49;
      gaze.yaw=-.038;gaze.pitch=-.394;
      return gaze;
    }else if(shot==='parked'){
      eye.set(.83,1.28,5.08);target.set(-.13,.97,.02);
      fov=43;
    }else if(shot==='empty'){
      fov=68;
      gaze.yaw=1.535;gaze.pitch=-.324;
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
    if(!inside){
      camera.position.copy(eye).applyQuaternion(car.quaternion).add(car.position);
      camera.lookAt(aim.copy(target).applyQuaternion(car.quaternion).add(car.position));
    }
    camera.fov=fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  return {update,frame,get shot(){return shot;}};
}
