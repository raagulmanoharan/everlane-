import {MathUtils,Vector3} from 'three';

const hold=new Set(['brake','handbrake']);
export function boardingControls(status,input){
  return boardingShot(status)?hold:input;
}

// The voluntary two-second stop and door clearance live in createEncounter.
// Only these three phases borrow the camera. A miss or aborted approach
// takes exactly the same exit as a successful buckle.
export function boardingShot(status){
  if(status?.id!=='photographer')return null;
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
      inside=shot==='window'||shot==='seat';
      cut(inside?'cockpit':'third-person');
    }
    if(!shot)return;
    const {phase,age,entry}=status;
    if(shot==='verge'){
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
