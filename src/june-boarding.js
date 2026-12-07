import {Vector3,Quaternion} from 'three';

const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
// Vehicle-local path stays outside the body until the authored entry clip.
export function boardingPath(start){
 const points=[start.clone()];
 if(start.x>-.95){
  const side=start.x<0?-1.7:1.7;
  if(start.z<-2.65)points.push(new Vector3(side,0,Math.min(-3.15,start.z)));
  points.push(new Vector3(side,0,Math.max(3.15,start.z)),new Vector3(-1.7,0,3.15));
 }else if(start.z<-.2&&start.x>-1.45)points.push(new Vector3(-1.65,0,start.z));
 points.push(new Vector3(-2.05,0,1.35),new Vector3(-2.05,0,.85),new Vector3(-1.35,0,.85));
 return points.filter((p,i)=>!i||p.distanceTo(points[i-1])>.05);
}

export function createJuneBoarding({root,cabin,door,groundHeightAt,play,sample,setWalkRate=()=>{},onComplete}){
 let state='waiting',time=0,path=[],segment=0,walkTime=0,done=null,exiting=false;
 const local=new Vector3(),world=new Vector3(),rotation=new Quaternion(),direction=new Vector3(),up=new Vector3(0,1,0);
 const home=root.position.clone();
 const stand=new Vector3(-1.35,0,.85),standRotation=new Quaternion().setFromAxisAngle(up,Math.PI/2);
 function placeAtDoor(){cabin.updateWorldMatrix(true,false);root.position.copy(cabin.localToWorld(world.copy(stand)));root.quaternion.copy(cabin.getWorldQuaternion(rotation)).multiply(standRotation);root.updateMatrixWorld(true);}
 function begin(callback){
  if(state!=='waiting'||!door)return false;
  cabin.updateWorldMatrix(true,false);local.copy(root.position);cabin.worldToLocal(local);local.y=0;
  if(Math.abs(local.x)<1.15&&Math.abs(local.z)<2.75)return false;
  path=boardingPath(local);
  done=callback;state='folding';time=0;play('June_Fold',.35,false);return true;
 }
 return {begin,
  exit(callback){if(state!=='seated')return false;done=callback;exiting=true;state='exiting';time=0;placeAtDoor();play('June_Board',.15,false);return true;},
  update(dt,enabled=true){
   if(!enabled||state==='waiting'||state==='departed')return;
   dt=Math.max(0,Math.min(.1,dt));time+=dt;
   if(state==='folding'&&time>=3.2){state='walking';time=0;segment=0;local.copy(path[0]);play('June_Walk',.35,true);}
   if(state==='walking'||state==='returning'){
    let remaining=local.distanceTo(path[segment+1]||local);
    for(let i=segment+1;i<path.length-1;i++)remaining+=path[i].distanceTo(path[i+1]);
    const rate=Math.max(.16,Math.min(smooth(time/.55),smooth(remaining/.7)));
    let travel=dt*.887*rate;walkTime+=dt*rate;setWalkRate(rate);
    while(travel>0&&segment<path.length-1){direction.subVectors(path[segment+1],local);const distance=direction.length();if(distance<=travel){local.copy(path[++segment]);travel-=distance;}else{local.addScaledVector(direction,travel/distance);travel=0;}}
    root.position.copy(cabin.localToWorld(world.copy(local)));root.position.y=groundHeightAt(root.position.x,root.position.z);
    if(direction.lengthSq()>.00001){direction.applyQuaternion(cabin.quaternion);const yaw=Math.atan2(direction.x,direction.z);root.quaternion.slerp(rotation.setFromAxisAngle(up,yaw),1-Math.exp(-dt*9));}
    if(segment===path.length-1){time=0;if(state==='returning'){state='unfolding';play('June_Fold',.3,false);}else{state='boarding';placeAtDoor();play('June_Board',.3,false);}}
   }else if(state==='boarding'||state==='exiting'){
    placeAtDoor();const t=exiting?8.3-time:time;sample('June_Board',Math.max(0,t));
    door.set(smooth((t-.7)/1.0)*(1-smooth((t-6.8)/1.1)));
    if(time>=8.3){door.set(0);if(exiting){
      cabin.updateWorldMatrix(true,false);path=boardingPath(cabin.worldToLocal(world.copy(home))).reverse();local.copy(path[0]);segment=0;state='returning';play('June_Walk',.3,true);
     }else{state='seated';placeAtDoor();play('June_Seated',.35,true);const callback=done;done=null;callback?.();onComplete?.(state);}}
   }else if(state==='unfolding'){
    sample('June_Fold',Math.max(0,3.2-time));
    if(time>=3.2){state='departed';play('June_Idle',.4,true);const callback=done;done=null;callback?.();onComplete?.(state);}
   }else if(state==='seated')placeAtDoor();
  },
  cancel(){if(state==='seated'||state==='waiting'||state==='departed')return false;door?.set(0);done=null;state='waiting';exiting=false;time=0;return true;},
  get busy(){return ['folding','walking','boarding','exiting','returning','unfolding'].includes(state);},
  get phase(){return state;},
  get state(){return {phase:state,time,walkTime,door:door?.openness??0};}
 };
}
