import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {localizeSkin} from './local-skin.js';

/** A fitted, licensed character. The face stays visible from outside and in mirrors. */
export const loadDriverAsset=(mobile=false)=>new GLTFLoader().loadAsync(mobile ? '/assets/phone/driver.glb' : '/assets/anonymous-driver/model.glb?v=2.0.0');
export async function createDriver({cabin,camera,steering,asset}){
  const {scene:root}=asset||await loadDriverAsset();
  root.name='Crosstown driver';cabin.add(root);
  const meshes=[],bones=new Map();let triangles=0,external=false;
  root.traverse(o=>{
    if(o.isBone)bones.set(o.name.replaceAll(' ','_'),o);
    if(o.name.startsWith('Driver_Head'))o.traverse(part=>part.layers.set(1));
    if(o.isMesh){
      meshes.push(o);triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;o.frustumCulled=false;o.receiveShadow=true;
    }
  });
  cabin.updateMatrixWorld(true);
  // Keep a fixed eye point in cabin space as the visible head turns.
  const head=bones.get('Bip01_Head');
  if(!head)throw Error('Driver head rig is incomplete');
  const eye=new THREE.Vector3();
  const pivot=new THREE.Vector3().fromArray(steering.pivot),axis=new THREE.Vector3().fromArray(steering.axis).normalize();
  const turn=new THREE.Quaternion(),cabinRotation=new THREE.Quaternion(),parentRotation=new THREE.Quaternion(),rotation=new THREE.Quaternion(),delta=new THREE.Quaternion();
  const headPosition=new THREE.Vector3(),eyePosition=new THREE.Vector3();
  const shoulder=new THREE.Vector3(),elbow=new THREE.Vector3(),wrist=new THREE.Vector3(),target=new THREE.Vector3(),pole=new THREE.Vector3(),direction=new THREE.Vector3(),bend=new THREE.Vector3(),goalElbow=new THREE.Vector3(),from=new THREE.Vector3(),to=new THREE.Vector3();
  // Seat contact comes before hand/foot IK. The old bind put the pelvis
  // inside the cushion and compensated reach with 44-degree clavicle turns.
  const pelvis=bones.get('Bip01_Pelvis');
  pelvis.getWorldPosition(target);cabin.worldToLocal(target);target.y+=.065;target.z-=.045;
  cabin.localToWorld(target);pelvis.parent.worldToLocal(target);pelvis.position.copy(target);pelvis.updateMatrixWorld(true);
  delta.setFromAxisAngle(new THREE.Vector3(1,0,0).transformDirection(cabin.matrixWorld),-.08);rotateBone(bones.get('Bip01_Spine'),delta);
  for(const [side,sign] of [['L',-1],['R',1]]){
    delta.setFromAxisAngle(new THREE.Vector3(0,1,0).transformDirection(cabin.matrixWorld),sign*.26);rotateBone(bones.get(`Bip01_${side}_Clavicle`),delta);
    delta.setFromAxisAngle(new THREE.Vector3(0,0,1).transformDirection(cabin.matrixWorld),-sign*.035);rotateBone(bones.get(`Bip01_${side}_Clavicle`),delta);
  }
  eye.copy(cabin.worldToLocal(head.getWorldPosition(headPosition))).add(new THREE.Vector3(0,.053,-.005));
  const arms=['L','R'].map(side=>{
    const upper=bones.get(`Bip01_${side}_UpperArm`),lower=bones.get(`Bip01_${side}_Forearm`),hand=bones.get(`Bip01_${side}_Hand`);
    if(!upper||!lower||!hand)throw Error('Driver arm rig is incomplete');
    upper.getWorldPosition(shoulder);lower.getWorldPosition(elbow);hand.getWorldPosition(wrist);
    return {upper,lower,hand,upperRest:upper.quaternion.clone(),lowerRest:lower.quaternion.clone(),handRest:hand.quaternion.clone(),
      wristLocal:cabin.worldToLocal(wrist.clone()),poleLocal:cabin.worldToLocal(elbow.clone()),handRotation:hand.getWorldQuaternion(new THREE.Quaternion()),
      a:shoulder.distanceTo(elbow),b:elbow.distanceTo(wrist),error:0};
  });
  function rotateBone(bone,change){
    bone.getWorldQuaternion(rotation).premultiply(change);
    bone.parent.getWorldQuaternion(parentRotation).invert();
    bone.quaternion.copy(parentRotation).multiply(rotation);bone.updateMatrixWorld(true);
  }
  function solveLimb(upper,lower,end,a,b){
    upper.getWorldPosition(shoulder);lower.getWorldPosition(elbow);end.getWorldPosition(wrist);
    direction.subVectors(target,shoulder);const distance=THREE.MathUtils.clamp(direction.length(),Math.abs(a-b)+.0001,a+b-.0001);direction.normalize();
    const along=(a*a-b*b+distance*distance)/(2*distance);
    bend.subVectors(pole,shoulder).addScaledVector(direction,-bend.dot(direction)).normalize();
    goalElbow.copy(shoulder).addScaledVector(direction,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    from.subVectors(elbow,shoulder).normalize();to.subVectors(goalElbow,shoulder).normalize();delta.setFromUnitVectors(from,to);rotateBone(upper,delta);
    lower.getWorldPosition(elbow);end.getWorldPosition(wrist);
    from.subVectors(wrist,elbow).normalize();to.subVectors(target,elbow).normalize();delta.setFromUnitVectors(from,to);rotateBone(lower,delta);
  }
  // Calibrate the palm frame and each finger against the authored 18.1 cm
  // rim, rather than treating a wrist near the wheel as a completed grip.
  const wheelUp=new THREE.Vector3().crossVectors(axis,new THREE.Vector3(1,0,0)).normalize();
  const sourceBasis=new THREE.Matrix4(),gripBasis=new THREE.Matrix4(),long=new THREE.Vector3(),across=new THREE.Vector3(),normal=new THREE.Vector3(),radial=new THREE.Vector3(),rimCenter=new THREE.Vector3();
  for(const [index,arm] of arms.entries()){
    const side=index===0?'L':'R',sign=index===0?-1:1,{upper,lower,hand,a,b}=arm;
    target.copy(pivot).add(new THREE.Vector3(sign*.201,0,0)).addScaledVector(wheelUp,.02).addScaledVector(axis,.075);cabin.localToWorld(target);
    pole.set(.4+sign*.25,.80,-.17);cabin.localToWorld(pole);solveLimb(upper,lower,hand,a,b);
    hand.getWorldPosition(wrist);bones.get(`Bip01_${side}_Finger2`).getWorldPosition(elbow);long.subVectors(elbow,wrist).normalize();
    bones.get(`Bip01_${side}_Finger1`).getWorldPosition(from);bones.get(`Bip01_${side}_Finger4`).getWorldPosition(to);
    across.subVectors(from,to).addScaledVector(long,-across.dot(long)).normalize();normal.crossVectors(across,long).normalize();
    sourceBasis.makeBasis(across,long,normal);
    from.copy(wheelUp).transformDirection(cabin.matrixWorld);to.copy(axis).negate().transformDirection(cabin.matrixWorld);normal.crossVectors(from,to).normalize();
    gripBasis.makeBasis(from,to,normal);delta.setFromRotationMatrix(gripBasis.multiply(sourceBasis.invert()));rotateBone(hand,delta);
    for(let finger=0;finger<5;finger++){
      const base=bones.get(`Bip01_${side}_Finger${finger}`),middle=bones.get(`Bip01_${side}_Finger${finger}1`),tip=bones.get(`Bip01_${side}_Finger${finger}2`);
      base.getWorldPosition(shoulder);middle.getWorldPosition(elbow);tip.getWorldPosition(wrist);
      const proximal=shoulder.distanceTo(elbow),intermediate=elbow.distanceTo(wrist);
      cabin.worldToLocal(shoulder);radial.subVectors(shoulder,pivot).addScaledVector(axis,-radial.dot(axis)).normalize();
      rimCenter.copy(pivot).addScaledVector(radial,.181);
      target.copy(rimCenter).addScaledVector(radial,-.016).addScaledVector(axis,.018);
      pole.copy(rimCenter).addScaledVector(radial,finger===0?-.038:-.025).addScaledVector(axis,finger===0?.035:-.025);
      cabin.localToWorld(target);cabin.localToWorld(pole);solveLimb(base,middle,tip,proximal,intermediate);
      // Rocketbox finger bones run along local X. Curl the terminal phalanx
      // back around the tube; the thumb opposes the other four fingers.
      tip.getWorldQuaternion(rotation);from.set(1,0,0).applyQuaternion(rotation);
      to.copy(radial).multiplyScalar(finger===0?.8:1).addScaledVector(axis,finger===0?-.6:.2).transformDirection(cabin.matrixWorld);
      delta.setFromUnitVectors(from,to);rotateBone(tip,delta);
    }
    arm.wristLocal=cabin.worldToLocal(hand.getWorldPosition(new THREE.Vector3()));
    arm.poleLocal.set(.4+sign*.25,.80,-.17);
    // Move the already curled fingers as a single grip around the circular
    // rim. This raises the wrists without stretching fingers away from it.
    turn.setFromAxisAngle(axis,sign*.39);
    arm.wristLocal.sub(pivot).applyQuaternion(turn).add(pivot);
    arm.handRotation.copy(hand.getWorldQuaternion(rotation)).premultiply(turn);
    if(index===0){
      // Centre the grip between the opposing thumb and middle fingertip
      // on the fitted hand. This is the neutral wheel pose in cabin space.
      bones.get('Bip01_L_Finger02').getWorldPosition(from);
      bones.get('Bip01_L_Finger22').getWorldPosition(to);
      const grip=cabin.worldToLocal(from.lerp(to,.5)).sub(pivot).applyQuaternion(turn).add(pivot);
      arm.keyOffset=arm.wristLocal.clone().sub(grip);
      arm.keyOffset.z+=.028; // centre of the rubber grip in barrel space
    }
  }
  // Fit once to the original clutch/accelerator faces (y .40, z -.884).
  // The exported sitting pose had its ankles below the actual cabin floor.
  ['L','R'].forEach((side,index)=>{
    const upper=bones.get(`Bip01_${side}_Thigh`),lower=bones.get(`Bip01_${side}_Calf`),foot=bones.get(`Bip01_${side}_Foot`),toe=bones.get(`Bip01_${side}_Toe0`);
    if(!upper||!lower||!foot||!toe)throw Error('Driver leg rig is incomplete');
    upper.getWorldPosition(shoulder);lower.getWorldPosition(elbow);foot.getWorldPosition(wrist);
    const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist),x=index===0?.352:.600;
    target.set(x,.44,-.70);cabin.localToWorld(target);
    pole.set(x,.58,-.37);cabin.localToWorld(pole);solveLimb(upper,lower,foot,a,b);
    foot.getWorldPosition(wrist);toe.getWorldPosition(elbow);from.subVectors(elbow,wrist).normalize();
    to.set(0,.18,-1).normalize().transformDirection(cabin.matrixWorld);delta.setFromUnitVectors(from,to);rotateBone(foot,delta);
    // A solved knee can roll the inherited ankle. Keep the boot's lateral
    // frame level with the pedal box instead of twisting the sole sideways.
    across.setFromMatrixColumn(foot.matrixWorld,2).normalize();across.addScaledVector(to,-across.dot(to)).normalize();
    normal.set(1,0,0).transformDirection(cabin.matrixWorld);normal.addScaledVector(to,-normal.dot(to)).normalize();
    const roll=Math.atan2(to.dot(from.crossVectors(across,normal)),across.dot(normal));
    delta.setFromAxisAngle(to,roll);rotateBone(foot,delta);
  });
  // Turn the gaze into the bend and let the head respond to real tyre loads.
  // Convert cabin-space yaw/pitch into the authored neck frame once. No roll
  // or engine vibration is applied to the actual first-person camera here.
  const rest=head.quaternion.clone(),parentFrame=new THREE.Quaternion();
  head.parent.getWorldQuaternion(parentFrame);
  cabin.getWorldQuaternion(cabinRotation).invert();parentFrame.premultiply(cabinRotation);
  const inverseFrame=parentFrame.clone().invert(),angles=new THREE.Euler(0,0,0,'YXZ');
  const lids=['L','R'].map(side=>{
    const upper=bones.get('Bip01_'+side+'EyeBlinkTop'),lower=bones.get('Bip01_'+side+'EyeBlinkBottom');
    return {upper,lower,a:upper.position.clone(),b:lower.position.clone()};
  });
  let clock=0,lastGlance=0;
  const glancePose=angles.clone();
  function moveHead(dt,wheelAngle,loads,glance){
    if(!(dt>0)&&glance===lastGlance)return;
    lastGlance=glance;
    const {clamp,damp}=THREE.MathUtils;
    clock=(clock+dt)%11;
    const phase=Math.min(Math.abs(clock-2.94),Math.abs(clock-7.27));
    const close=1-THREE.MathUtils.smoothstep(phase,.012,.085);
    for(const {upper,lower,a,b} of lids){
      upper.position.lerpVectors(a,b,close*.78);lower.position.lerpVectors(b,a,close*.22);
    }
    angles.y=damp(angles.y,clamp(wheelAngle*.31,-.29,.29),5,dt);
    angles.x=damp(angles.x,clamp(loads?.forwardG||0,-1,1)*.075+Math.sin(clock*1.714)*.006,7,dt);
    angles.z=damp(angles.z,clamp(loads?.rightG||0,-1,1)*.064,7,dt);
    // During a stopped pickup the driver follows the door, then the
    // descending passenger. Keep this out of the steering/head filter.
    glancePose.copy(angles);
    glancePose.y+=glance*.62;
    glancePose.x-=glance*.09;
    head.quaternion.copy(inverseFrame).multiply(rotation.setFromEuler(glancePose)).multiply(parentFrame).multiply(rest);
    head.updateMatrixWorld(true);
  }
  // The head is on a separate branch, so steering still keys the arm cache.
  // A rigid cabin move changes world matrices, not the solved local arm pose.
  let cachedAngle=NaN,poseReady=false;
  const close=(value,target=0)=>Math.abs(value-target)<1e-10;
  function rigidCabin(){
    const e=cabin.matrixWorld.elements;
    return close(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],1)&&close(e[4]*e[4]+e[5]*e[5]+e[6]*e[6],1)&&close(e[8]*e[8]+e[9]*e[9]+e[10]*e[10],1)&&
      close(e[0]*e[4]+e[1]*e[5]+e[2]*e[6])&&close(e[0]*e[8]+e[1]*e[9]+e[2]*e[10])&&close(e[4]*e[8]+e[5]*e[9]+e[6]*e[10])&&
      e[0]*(e[5]*e[10]-e[6]*e[9])-e[4]*(e[1]*e[10]-e[2]*e[9])+e[8]*(e[1]*e[6]-e[2]*e[5])>0;
  }
  const reach=new THREE.Vector3(),twist=new THREE.Quaternion();
  function update(wheelAngle,dt=0,loads,barrel=null,weight=0,glance=0){
    moveHead(dt,wheelAngle,loads,glance);
    // Keep the grip on the circular rim without crossing forearms at full lock.
    // The wheel itself retains the full steering rotation; exact input remains
    // the cache key, including tiny changes. This is not hand-over-hand motion.
    turn.setFromAxisAngle(axis,THREE.MathUtils.clamp(wheelAngle,-1.1,1.1));cabin.getWorldQuaternion(cabinRotation);
    const rigid=rigidCabin();
    const reaching=!!barrel&&weight>0;
    if(!reaching&&poseReady&&rigid&&Object.is(cachedAngle,wheelAngle)){
      // Standalone callers may move the cabin without a preceding scene walk.
      // Keep every bone current and measure the real grip error at this pose.
      root.updateWorldMatrix(true,true);
      for(const arm of arms){
        target.copy(arm.wristLocal).sub(pivot).applyQuaternion(turn).add(pivot).applyMatrix4(cabin.matrixWorld);
        wrist.setFromMatrixPosition(arm.hand.matrixWorld);arm.error=wrist.distanceTo(target);
      }
    }else{
      for(const arm of arms){
        const {upper,lower,hand,a,b}=arm;
        upper.quaternion.copy(arm.upperRest);lower.quaternion.copy(arm.lowerRest);hand.quaternion.copy(arm.handRest);upper.updateMatrixWorld(true);
        target.copy(arm.wristLocal).sub(pivot).applyQuaternion(turn).add(pivot);
        pole.copy(arm.poleLocal);
        const key=reaching&&arm===arms[0];
        if(key){
          // Pull back clear of the steering rim on the way to the lock.
          reach.copy(arm.keyOffset).applyQuaternion(barrel.quaternion).add(barrel.position);
          target.lerp(reach,weight);
          target.z+=.054*Math.sin(Math.PI*weight);
          target.x-=.033*Math.sin(Math.PI*weight);
          pole.x-=.092*weight;
          twist.copy(turn).slerp(barrel.quaternion,weight);
        }
        cabin.localToWorld(target);cabin.localToWorld(pole);
        solveLimb(upper,lower,hand,a,b);
        rotation.copy(cabinRotation).multiply(key?twist:turn).multiply(arm.handRotation);hand.parent.getWorldQuaternion(parentRotation).invert();hand.quaternion.copy(parentRotation).multiply(rotation);hand.updateMatrixWorld(true);
        hand.getWorldPosition(wrist);arm.error=wrist.distanceTo(target);
      }
      cachedAngle=wheelAngle;poseReady=rigid&&!reaching;
    }
    syncHeadVisibility();
  }
  function syncHeadVisibility(){
    bones.get('Bip01_Head').getWorldPosition(headPosition);camera.getWorldPosition(eyePosition);
    // Avoid flying through the face during a smooth switch. Reflection cameras
    // keep their own layer mask and still see the complete character.
    if(external&&eyePosition.distanceTo(headPosition)>.42)camera.layers.enable(1);else camera.layers.disable(1);
  }
  function setViewMode(mode){
    external=mode==='third-person';syncHeadVisibility();
    for(const mesh of meshes)mesh.castShadow=mode==='third-person';
  }
  setViewMode('cockpit');update(0);localizeSkin(root,cabin);
  return {root,eye,update,setViewMode,get state(){return {source:'Microsoft Rocketbox Male_Adult_07',license:'MIT',appearance:'charcoal jacket and leather gloves',covered:false,sourceFaceRemoved:false,meshes:meshes.length,triangles,bones:bones.size,eyeLocal:eye.toArray(),handErrors:arms.map(a=>a.error),headInMainView:camera.layers.isEnabled(1),headInMirrors:true};}};
}
