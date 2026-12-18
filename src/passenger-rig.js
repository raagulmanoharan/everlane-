import {Vector3,Quaternion,Matrix4,Euler} from 'three';

// Work entirely in the bind's metre frame. The world origin is 56 km away.
// Deltas are absolute in this frame, so a change of gaze never rotates feet
// or drags the near hand away from the exterior door handle.
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const rot=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'));
function frame(forward,across){
  const a=forward.normalize(),b=across.addScaledVector(a,-across.dot(a)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(a,b,v().crossVectors(a,b)));
}
export function passengerRig(root){
  root.updateMatrixWorld(true);
  const bones={};
  root.traverse(node=>{
    if(!node.isBone)return;
    const id=node.name.replace('Bip01_',''),q=node.getWorldQuaternion(new Quaternion());
    const bind=node.getWorldPosition(v());
    bones[id]={id,node,bind,q,position:bind.clone(),rotation:new Quaternion(),
      inverse:node.parent.getWorldQuaternion(new Quaternion()).invert(),origin:node.position.clone()};
  });
  const b=name=>bones[name];
  const pelvis=b('Pelvis'),temp=v(),up=v(0,1,0),forwardAxis=v(0,0,-1);
  function start(joint,parent){
    return joint.position.subVectors(joint.bind,parent.bind).addScaledVector(up,joint.shift||0).addScaledVector(forwardAxis,joint.fore||0).applyQuaternion(parent.rotation).add(parent.position);
  }
  function pose(joint,parent,rotation){
    joint.rotation.copy(rotation);
    joint.node.quaternion.copy(joint.inverse).multiply(parent.rotation.clone().invert()).multiply(rotation).multiply(joint.q);
  }
  function tilt(name,parentName,rotation){
    const j=b(name),p=b(parentName);start(j,p);pose(j,p,rotation);
  }
  const sides=['L','R'].map((side,i)=>{
    const sign=i?1:-1,bone=key=>b(side+'_'+key);
    function chain(a,h,d,parent){
      const first=bone(a),hinge=bone(h),end=bone(d);
      const upper=hinge.bind.clone().sub(first.bind),lower=end.bind.clone().sub(hinge.bind);
      const l=upper.length(),m=lower.length();
      upper.normalize();lower.normalize();
      // Law of cosines, with a small soft stop before full extension.
      return function solve(goal,pole,terminal){
        const base=start(first,parent);
        const dir=goal.clone().sub(base);
        const reach=Math.min(l+m-.0003,Math.max(Math.abs(l-m)+.001,dir.length()));
        dir.normalize();
        const length=(l*l-m*m+reach*reach)/(2*reach);
        const outward=pole.addScaledVector(dir,-pole.dot(dir)).normalize();
        const mid=outward.multiplyScalar(Math.sqrt(Math.max(0,l*l-length*length))).addScaledVector(dir,length);
        pose(first,parent,new Quaternion().setFromUnitVectors(upper,mid.clone().normalize()));
        hinge.position.copy(base).add(mid);
        const low=dir.multiplyScalar(reach).sub(mid);
        pose(hinge,first,new Quaternion().setFromUnitVectors(lower,low.normalize()));
        start(end,hinge);pose(end,hinge,terminal);
      };
    }
    const arm=chain('UpperArm','Forearm','Hand',bone('Clavicle'));
    const leg=chain('Thigh','Calf','Foot',b('Spine'));
    const across=bone('Finger4').bind.clone().sub(bone('Finger1').bind).normalize();
    const hand=bone('Hand'),forward=bone('Finger2').bind.clone().sub(hand.bind);
    const palm=frame(forward,across.clone()).invert();
    // Slide thumb over thumb and gather the fingertips when warming the
    // hands. The index and little fingers lead that small inward rotation.
    const thumb=bone('Finger0'),thumbRest=thumb.node.quaternion.clone();
    const thumbAxis=forward.clone().normalize().applyQuaternion(thumb.q.clone().invert());
    const oppose=across.clone().applyQuaternion(thumb.q.clone().invert());
    const gather=forward.clone().cross(across).normalize();
    // The original pull leaves only 26 mm between the bar and the panel.
    // Hook over the ridge at the knuckles and keep the two distal joints
    // nearly straight. The shorter little finger cups the low end.
    const hook=[[.89,.19,.18],[.975,.13,.14],[.9,.15,.15],[.5,.32,.19]];
    const fingers=[];
    for(let f=1;f<=4;f++)for(const suffix of ['',1,2]){
      const joint=bone('Finger'+f+suffix);
      if(!joint)continue;
      const inverse=joint.q.clone().invert();
      fingers.push({joint,rest:joint.node.quaternion.clone(),axis:across.clone().applyQuaternion(inverse),
        inward:suffix?null:gather.clone().applyQuaternion(inverse),spread:[0,.119,.028,-.04,-.147][f],
        drape:[0,sign<0?.077:.038,0,.029,0][f],pull:hook[f-1][suffix||0],
        // The two outside fingers gather as his hands change direction.
        warm:[0,.002,.004,.016,.037][f],factor:-sign*(.73+f*.07)*(suffix===1?1.2:.87)});
    }
    return function animate(p){
      const {foot,anklePitch,wrist,reach,edge,curl,elbow}=p;
      // In this bind the clavicles descend from the neck. Counter its
      // head turn here so the wrists remain planted as his gaze moves.
      // Relax downward along the rake of the seat, clear of the bolsters.
      offset(side+'_Clavicle',0,-p.drop,-.72*p.drop);
      tilt(side+'_Clavicle','Neck',b('Spine2').rotation);
      leg(foot,v(sign*.17,.13+p.knee,-1),rot(anklePitch||0,p.ankleYaw,0));
      arm(wrist,elbow,frame(reach,edge).multiply(palm));
      thumb.node.quaternion.copy(thumbRest);
      const close=p.rub+.71*p.drape;
      if(close)thumb.node.quaternion.multiply(thumb.rotation.setFromAxisAngle(thumbAxis,sign*1.03*close));
      if(p.pull)thumb.node.quaternion.multiply(thumb.rotation.setFromAxisAngle(oppose,.516*p.pull));
      for(const {joint,rest,axis,factor,inward,spread,pull,drape,warm} of fingers){
        const q=joint.node.quaternion.copy(rest);
        if(inward&&close)q.multiply(joint.rotation.setFromAxisAngle(inward,spread*close));
        const bend=factor*(curl+drape*p.drape+warm*p.rub*sign*(.34+.66*p.stroke));
        q.multiply(joint.rotation.setFromAxisAngle(axis,bend*(1-p.pull)+pull*p.pull));
      }
    };
  });
  function offset(name,x,y,z){
    const j=b(name);
    // FBX armatures often export a 1/100 scale on the parent.
    const unit=j.node.parent.matrixWorld.getMaxScaleOnAxis();
    j.shift=y;j.fore=-z;
    j.node.position.copy(j.origin).addScaledVector(temp.set(x,y,z).applyQuaternion(j.inverse),1/unit);
  }
  return {hip:pelvis.bind.y,bones,
    apply(p){
      const {lean,twist,roll,pitch,yaw,blink,voice,rest,sit}=p;
      // A seated spine flexes as the jacket bunches above the pelvis.
      for(const id of ['Spine1','Spine2','Neck']){
        offset(id,0,-p.stoop/3,0);
      }
      // The backrest slopes away from the hips. Roll back through the
      // lumbar joints while the upper thorax rounds and the neck comes
      // forward. Independent head pitch keeps his eyes on the road.
      tilt('Spine','Pelvis',rot(lean*.35+.328*rest,twist*.34,roll*.32));
      tilt('Spine1','Spine',rot(lean*.72+.294*rest,twist*.73,roll*.69));
      tilt('Spine2','Spine1',rot(lean-.124*sit,twist,roll));
      tilt('Neck','Spine2',rot(lean*.78+pitch*.36-.29*sit,twist+yaw*.39,roll));
      tilt('Head','Neck',rot(lean*.52+pitch,twist+yaw,roll*.79));
      sides[0](p.left);sides[1](p.right);
      for(const s of ['L','R']){
        offset(s+'EyeBlinkTop',0,-.009*blink,0);
        offset(s+'EyeBlinkBottom',0,.002*blink,0);
        offset(s+'InnerEyebrow',0,.0017*voice,0);
        offset(s+'MouthCorner',s==='L'?-voice*.001:voice*.001,-.0015*voice,0);
      }
      offset('MJaw',0,-.010*voice,.001*voice);
      offset('MBottomLip',0,-.002*voice,0);
    }};
}
