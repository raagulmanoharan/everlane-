import {Vector3,Matrix3} from 'three';

// Rhubarb's eight phoneme groups, sampled from the final audio offline. Only
// five existing facial bones move; no audio analysis or neural model at runtime.
const shapes={X:[0,0],A:[0,0],B:[.12,.3],C:[.48,.35],D:[.85,.1],E:[.38,-.45],F:[.22,-.65],G:[.08,.05],H:[.3,.2]};
export function sampleMouth(cues,time){
 if(!cues?.length||!Number.isFinite(time)||time<0)return [0,0];
 const cue=cues.find(c=>time>=c.start&&time<c.end);if(!cue)return [0,0];
 const weight=Math.min(1,(time-cue.start)/.045,(cue.end-time)/.045);
 const v=shapes[cue.value]||shapes.X;return [v[0]*weight,v[1]*weight];
}
export function createJuneSpeechPose(root){
 const find=name=>root.getObjectByName('Bip01_'+name)||root.getObjectByName('Bip01 '+name);
 const entries=[['MJaw',.009,0],['LMouthBottom',.0035,0],['RMouthBottom',.0035,0],['LMouthCorner',.0008,.0014],['RMouthCorner',.0008,-.0014]]
  .map(([name,open,wide])=>({bone:find(name),open,wide,prior:new Vector3()})).filter(e=>e.bone);
 const left=find('LMouthCorner'),right=find('RMouthCorner'),head=find('Head'),jaw=find('MJaw');
 const across=new Vector3(),down=new Vector3(),delta=new Vector3(),point=new Vector3(),inverse=new Matrix3();
 let data=null,clock=null,active=false,applied=false,open=0,wide=0;
 const restore=()=>{if(applied)for(const e of entries)e.bone.position.copy(e.prior);applied=false;};
 return {
  setData(value){data=value;},
  start(id,time){clock=data?.[id]?{cues:data[id].mouthCues,time}:null;active=!!clock;},
  startEnvelope(envelope,time){clock={envelope,time};active=true;},
  stop(){clock=null;active=false;open=wide=0;restore();},
  restore,
  update(dt){
   restore();if(!clock||!left||!right||!head||!jaw)return;
   const time=clock.time(),target=clock.envelope?[clock.envelope.values[Math.floor(time*clock.envelope.hz)]||0,0]:sampleMouth(clock.cues,time),blend=1-Math.exp(-Math.min(.1,Math.max(0,dt))*32);
   open+=(target[0]-open)*blend;wide+=(target[1]-wide)*blend;
   if(!open&&!wide)return;
   root.updateMatrixWorld(true);
   across.subVectors(left.getWorldPosition(point),right.getWorldPosition(delta)).normalize();
   down.subVectors(jaw.getWorldPosition(point),head.getWorldPosition(delta)).normalize();
   for(const e of entries){e.prior.copy(e.bone.position);inverse.setFromMatrix4(e.bone.parent.matrixWorld).invert();delta.copy(down).multiplyScalar(open*e.open).addScaledVector(across,wide*e.wide).applyMatrix3(inverse);e.bone.position.add(delta);}
   applied=true;
  },
  get active(){return active;},get bones(){return entries.length;}
 };
}
