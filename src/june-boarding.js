import {Vector3,Quaternion} from 'three';

const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export const JUNE_DISSOLVE=Object.freeze({out:.65,hold:.32,in:.85});

/** Relocation and pose changes happen only behind an opaque curtain. The same
 * clock as the encounter drives the fade, so pause cannot reveal half a move. */
export function createJuneBoarding({root,cabin,door,groundHeightAt,play,onOpacity=()=>{},onComplete}){
 let phase='waiting',time=0,opacity=0,done=null,exiting=false,swapped=false;
 const world=new Vector3(),rotation=new Quaternion(),up=new Vector3(0,1,0);
 const home=root.position.clone(),homeRotation=root.quaternion.clone();
 const stand=new Vector3(-1.35,0,.85),seatRotation=new Quaternion().setFromAxisAngle(up,Math.PI/2);
 const busy=()=>phase==='fade-out'||phase==='black'||phase==='fade-in';
 function fade(value){opacity=value;onOpacity(value);}
 function placeSeated(){cabin.updateWorldMatrix(true,false);root.position.copy(cabin.localToWorld(world.copy(stand)));root.quaternion.copy(cabin.getWorldQuaternion(rotation)).multiply(seatRotation);root.updateMatrixWorld(true);}
 function placeOutside(){
  cabin.updateWorldMatrix(true,false);root.position.copy(cabin.localToWorld(world.set(-2.2,0,.9)));
  root.position.y=groundHeightAt(root.position.x,root.position.z);
  root.quaternion.copy(cabin.getWorldQuaternion(rotation));root.updateMatrixWorld(true);
 }
 function start(callback,exit){done=callback;exiting=exit;swapped=false;time=0;phase='fade-out';fade(0);return true;}
 return {
  begin(callback){return phase==='waiting'&&!!cabin&&!!door?start(callback,false):false;},
  exit(callback){return phase==='seated'?start(callback,true):false;},
  update(dt,enabled=true){
   if(!enabled)return;
   if(phase==='seated'){placeSeated();return;}
   if(!busy())return;
   time+=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
   if(phase==='fade-out'){
    if(exiting)placeSeated();fade(smooth(time/JUNE_DISSOLVE.out));
    if(time>=JUNE_DISSOLVE.out){phase='black';time=0;fade(1);}
   }else if(phase==='black'){
    // Wait a rendered frame at full black before changing the rig's position.
    if(!swapped){swapped=true;door.set(0);if(exiting){placeOutside();play('June_Idle',0,true);}else{placeSeated();play('June_Seated',0,true);}}
    if(time>=JUNE_DISSOLVE.hold){phase='fade-in';time=0;}
   }else{
    if(!exiting)placeSeated();fade(1-smooth(time/JUNE_DISSOLVE.in));
    if(time>=JUNE_DISSOLVE.in){phase=exiting?'departed':'seated';fade(0);const callback=done;done=null;callback?.();onComplete?.(phase);}
   }
  },
  cancel(){
   if(!busy())return false;
   door.set(0);done=null;phase=exiting?'seated':'waiting';time=0;
   if(exiting){placeSeated();play('June_Seated',0,true);}else{root.position.copy(home);root.quaternion.copy(homeRotation);play('June_Idle',0,true);}
   fade(0);return true;
  },
  dispose(){done=null;fade(0);},
  get busy(){return busy();},get phase(){return phase;},
  get state(){return {phase,time,opacity,swapped,exiting,door:door?.openness??0};}
 };
}
