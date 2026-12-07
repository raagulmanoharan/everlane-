import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {AnimationMixer,Quaternion,Vector3,LoopOnce,LoopRepeat} from 'three';
import {createJuneBoarding} from './june-boarding.js';
import {createJuneSpeechPose} from './june-speech-pose.js';
import {createJuneBehaviour} from './june-behaviour.js';
import {localizeSkin} from './local-skin.js';
import {configureLocalView} from './render/local-view.js';

// One sealed rigged character. Seven baked clips, nearby animation.
export function createSecondBellFigure(scene,world,anchors,{cabin=null,door=null}={}){
 let root=null,pending=null,disposed=false,error=null,mixer=null,head=null,action=null,poseTime=0,poseUpdates=0,clips={},triangles=0,boarding=null,speechPose=null,speechData=null;
 const behaviour=createJuneBehaviour(anchors),headRest=new Quaternion(),headTurn=new Quaternion(),parentRotation=new Quaternion(),gaze=new Quaternion(),up=new Vector3(0,1,0);
 const release=asset=>{const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();asset.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});asset.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());skeletons.forEach(s=>s.dispose());};
 function play(name,fade=.35,loop=true){
  const next=clips[name];if(!next)return;
  next.reset();next.timeScale=1;next.paused=false;next.setLoop(loop?LoopRepeat:LoopOnce,loop?Infinity:1);next.clampWhenFinished=true;next.play();
  if(action&&action!==next)next.crossFadeFrom(action,fade,false);action=next;
 }
 function sample(name,time){const next=clips[name];if(next!==action)play(name,.1,false);action.paused=true;action.time=time;mixer.update(0);}
 function prepare(){
  if(pending||disposed)return;
  pending=new GLTFLoader().loadAsync('/assets/june/model.glb?v=5.0.0').then(asset=>{
   if(disposed){release(asset.scene);return;}
   root=asset.scene;speechPose=createJuneSpeechPose(root);speechPose.setData(speechData);root.name='June — Return Crossing';
   const p=anchors.figure;root.position.set(p.x,world.groundHeightAt(p.x,p.z),p.z);
   root.rotation.y=behaviour.yaw;
   root.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;if(o.isSkinnedMesh){o.computeBoundingSphere();o.boundingSphere.radius+=1.25;}}if(o.name==='Bip01_Head'||o.name==='Bip01 Head')head=o;});
   mixer=new AnimationMixer(root);for(const clip of asset.animations)clips[clip.name]=mixer.clipAction(clip);
   play('June_Idle',0,true);mixer.update(0);
   if(head)headRest.copy(head.quaternion);
   if(cabin&&door)boarding=createJuneBoarding({root,cabin,door,groundHeightAt:(x,z)=>world.groundHeightAt(x,z),play,sample,setWalkRate:rate=>{if(action)action.timeScale=rate;}});
   root.updateMatrixWorld(true);localizeSkin(root,root);configureLocalView(root);root.visible=false;scene.add(root);
  }).catch(e=>{error=e.message;});
 }
 return {setSpeechData(data){speechData=data;speechPose?.setData(data);},
 speak(id,clock){speechPose?.start(id,clock);},stopSpeech(){speechPose?.stop();},get busy(){return !!boarding?.busy;},
 beginBoarding(callback){return boarding?.begin(callback)??false;},
 beginExit(callback){return boarding?.exit(callback)??false;},
 cancelBoarding(){if(root&&boarding?.cancel()){const p=anchors.figure;root.position.set(p.x,world.groundHeightAt(p.x,p.z),p.z);root.rotation.set(0,behaviour.yaw,0);play('June_Idle');}},
 update(position,story,dt=0,{enabled=true,speed=0}={}){
  const distance=Math.hypot(position.x-anchors.bay.x,position.z-anchors.bay.z);
  if(distance<650&&!story.riding&&!story.quiet)prepare();
  const passenger=story.riding||boarding?.busy;
  if(root)root.visible=passenger||distance<360&&(!story.quiet||boarding?.phase==='departed');
  if(boarding&&(passenger||boarding.phase==='seated')){
   if(enabled)speechPose?.restore();boarding.update(dt,enabled);if(enabled){mixer.update(Math.max(0,Math.min(.1,dt)));poseUpdates++;speechPose?.update(dt);}return;
  }
  if(!root||!enabled||!root.visible||distance>180)return;
  behaviour.update(dt,position,{enabled,speed,riding:story.riding,quiet:story.quiet});
  poseTime+=Math.max(0,Math.min(.1,dt));const period=distance<60?1/24:1/10;if(poseTime<period&&action)return;
  const next=clips[behaviour.pose==='hail'?'June_Hail':behaviour.pose==='acknowledge'?'June_Acknowledge':'June_Idle'];
  if(next&&next!==action){play(next.getClip().name,.8,true);}
  speechPose?.restore();if(head)head.quaternion.copy(headRest);mixer?.update(poseTime);
  // Preserve clip nod/lean; a restrained additive gaze follows the arriving car.
  if(head){root.updateMatrixWorld(true);head.parent.getWorldQuaternion(parentRotation).invert();head.getWorldQuaternion(gaze).premultiply(headTurn.setFromAxisAngle(up,behaviour.headYaw));head.quaternion.copy(parentRotation).multiply(gaze);}
  speechPose?.update(poseTime);poseTime=0;poseUpdates++;
 },get state(){return {ready:!!root,visible:!!root?.visible,position:root?.position.toArray()??null,triangles,rigged:true,clips:Object.keys(clips),behaviour:behaviour.state,boarding:boarding?.state??null,poseUpdates,speech:!!speechPose?.active,facialBones:speechPose?.bones??0,error};},
 dispose(){disposed=true;speechPose?.stop();mixer?.stopAllAction();if(root){mixer?.uncacheRoot(root);release(root);}mixer=null;root=null;clips={};}};
}
