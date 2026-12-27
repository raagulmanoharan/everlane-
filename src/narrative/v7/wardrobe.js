import {grade} from './grade.js';
import {Vector3,MathUtils,Group,Mesh,MeshStandardMaterial,BoxGeometry,CylinderGeometry} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const v=(...a)=>new Vector3(...a),up=v(0,1,0);
const {smoothstep:ease,lerp}=MathUtils;
// Wrist marks are in sedan metres. Aim through the middle knuckle, with
// the little finger down the side of the tin or flat on the paper.
const paper={
  lap:v(-.405,.794,-.355),
  left:{wrist:v(-.548,.868,-.268),reach:v(.29,.18,-1),edge:v(-1,.025,-.29),
    elbow:v(-.36,-1,.42),curl:.09,drape:.89},
  right:{wrist:v(-.282,.861,-.255),reach:v(-.61,.187,-1),edge:v(1,.039,-.61),
    elbow:v(.86,-1,.3),curl:.057,drape:.99},
  handle:{wrist:v(-.324,.933,-.283),reach:v(-.63,-.05,-1),edge:v(1,-.57,-.63),
    curl:.94,drape:-.4}
};
const tin={
  lap:v(-.405,.766,-.35),
  left:{wrist:v(-.541,.813,-.268),reach:v(.7,.329,-1),edge:v(-1,.228,-.7),
    elbow:v(-.47,-1,.29),curl:.073,drape:.94},
  right:{wrist:v(-.233,.786,-.278),reach:v(-.13,.17,-1),edge:v(1,-3.15,-.13),
    elbow:v(.21,-1,.16),curl:.117,drape:-.9}
};

// Dimensions in cabin metres, following the sprung passenger platform.
// Let the knees support the load forward of the moving lap belt.
export function dress(platform,man,id){
  const stuff=new Group(),materials=new Set();
  const metal=id==='teacher';
  grade(man,id);
  man.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of [].concat(o.material)){
      materials.add(m);
      if(m.name==='Skin and eyes'){
        // A small diffuse return, tinted through the existing albedo atlas.
        // Retain occlusion, original pores, normals and clothing response.
        m.roughness=.68;
        m.emissiveMap=m.map;
        m.emissive.setRGB(.074,.038,.029);
      }
    }
  });
  function add(g,color,y,roughness=.88,metalness=0){
    const m=new MeshStandardMaterial({color,roughness,metalness});
    materials.add(m);
    const part=new Mesh(g,m);
    part.position.y=y;
    stuff.add(part);
    return part;
  }
  if(metal){
    for(const [radius,y,h,col] of [[.132,0,.039,0x726d62],[.134,.02,.013,0xaba595],[.112,.027,.001,0x837d71]])
      add(new CylinderGeometry(radius,radius,h,36),col,y,.4,.47);
    add(new BoxGeometry(.089,.002,.035),0xbeb49d,.029).rotation.y=.31;
  }else if(id==='fisherman'){
    add(new RoundedBoxGeometry(.302,.092,.191,2,.024),0xada18a,0);
    for(const x of [-.087,.085])add(new BoxGeometry(.003,.094,.176),0x715b40,0).position.x=x;
    add(new BoxGeometry(.28,.095,.003),0x826647,0);
    for(const side of [-1,1]){
      const twine=add(new BoxGeometry(.106,.004,.004),0x715b40,.078);
      twine.rotation.z=-side*.605;twine.position.x=side*.043;
    }
  }
  platform.add(stuff);stuff.visible=false;
  const marks=metal?tin:paper,carry=marks.handle||marks.right;
  const offset=marks.lap.clone().sub(carry.wrist);
  const left=man.getObjectByName('Bip01_L_Finger2');
  const right=man.getObjectByName('Bip01_R_Finger2');
  const wrist=man.getObjectByName('Bip01_R_Hand');
  const point=v(),shift=v(),lap=v();
  // Clear the rising knee, then follow the dip in the cushion.
  // Use the same translation for both wrists.
  function travel(ride,t){
    if(ride)return shift.set(0,-.006*(1-ease(t,0,.5)),0);
    const lift=.031*(1-ease(t,4.15,4.6))-.009*ease(t,4.32,4.65)+.003*ease(t,5.45,5.95);
    return shift.set(0,lift,-.079*(1-ease(t,4.16,4.62)));
  }
  function fit(hand,internal,start,end,turn,set,release){
    hand.wrist.lerp(internal(point.lerpVectors(start.wrist,end.wrist,release).add(shift)),set);
    hand.reach.lerp(point.lerpVectors(start.reach,end.reach,release).applyAxisAngle(up,-man.rotation.y),turn);
    hand.edge.lerp(point.lerpVectors(start.edge,end.edge,release).applyAxisAngle(up,-man.rotation.y),turn);
    hand.elbow.lerp(point.copy(end.elbow).applyAxisAngle(up,-man.rotation.y),set);
    hand.curl=lerp(hand.curl,lerp(start.curl,end.curl,release),turn);
    hand.drape=lerp(hand.drape,lerp(start.drape,end.drape,release),turn);
  }
  function grip(p,internal,ride,t,liftAge=0){
    const turn=ride?1:ease(t,1.32,2.05);
    if(!turn)return;
    travel(ride,t);
    const plant=ride?1:ease(t,3,3.85),release=ride||metal?1:ease(t,4.61,5.62);
    fit(p.right,internal,carry,marks.right,turn,plant,release);
    if(!ride){
      const clear=ease(t,2,2.55)*(1-ease(t,2.65,3.2));
      p.right.wrist.addScaledVector(point.set(0,-.064,.082).applyAxisAngle(up,-man.rotation.y),clear);
      p.right.wrist.y+=.1*release*(1-release);
    }
    const land=ride?1:ease(t,5.25,5.85);
    if(land){
      fit(p.left,internal,marks.left,marks.left,land,land,1);
      p.left.wrist.y+=(metal?.033:.085)*ease(t,5.25,5.35)*(1-land);
    }
    // The three seconds of road after Clara's joke or Arthur's pier.
    // Use the interview clock so reloading keeps the new grip.
    if(!ride||liftAge<48)return;
    const hand=p.right;
    if(metal){
      // Her shoulder catches on the laugh. The thumb then follows the
      // tilted rim, the fingers opening just enough to slip around it.
      const slide=ease(liftAge,48.43,49.42),loose=4*slide*(1-slide);
      hand.drop+=.023*ease(liftAge,48.27,49.67)-.017*ease(liftAge,48,48.31);
      hand.elbow.x+=.12*ease(liftAge,48.29,49.24);
      const axis=point.copy(up).applyQuaternion(stuff.quaternion),angle=.22*slide;
      hand.wrist.add(offset).sub(lap.copy(offset).applyAxisAngle(axis,angle));
      hand.reach.applyAxisAngle(axis,angle);hand.edge.applyAxisAngle(axis,angle);
      hand.wrist.x+=.003*loose;hand.curl-=.04*loose;
    }else{
      // He takes a breath, draws his hand back on the paper and lets
      // his elbow fall. The far palm keeps the parcel level.
      const slide=ease(liftAge,55.35,56.82),loose=4*slide*(1-slide);
      hand.wrist.x+=.027*slide;hand.wrist.z+=.016*slide;
      hand.wrist.y+=.002*loose-.0015*slide;
      hand.drape+=.07*loose;hand.curl-=.053*loose;
      hand.elbow.x-=.23*ease(liftAge,55.58,57.14);
      hand.drop+=.015*ease(liftAge,55.76,57.46);
    }
  }
  for(const m of materials){m.alphaHash=true;m.needsUpdate=true;}
  return {grip,show(ride,presence,motion,t,distance){
    const entering=motion==='entry';
    // The far hand carries the parcel to the door. Transfer to the
    // inside grip before that hand has to reach out for the door pull.
    stuff.visible=id!=='reluctant'&&(ride||entering||distance<28);
    if(stuff.visible){
      const turn=ride?1:entering?ease(t,1.32,2.05):0;
      if(ride||entering&&t>=3.85){
        stuff.position.copy(marks.lap).add(travel(ride,t));
      }else{
        left.getWorldPosition(stuff.position);
        if(entering)stuff.position.lerp(right.getWorldPosition(point),ease(t,.12,1.09));
        platform.worldToLocal(stuff.position);
        stuff.position.y-=(metal?.115:.113);
        if(turn)stuff.position.lerp(platform.worldToLocal(wrist.getWorldPosition(lap)).add(offset),turn);
      }
      stuff.rotation.set(lerp(-.11,metal?.24:.09,turn),metal?-.19:.04,(metal?1.56*(1-turn):0)-.03*turn);
    }
    if(id==='fisherman'){
      const raised=ride?0:entering?1-ease(t,4.61,5.62):1;
      for(const twine of stuff.children.slice(-2)){
        twine.rotation.z=-Math.sign(twine.position.x)*.605*raised;
        twine.position.y=.049+.029*raised;
      }
    }
    for(const m of materials)m.opacity=presence;
  },dispose(){
    for(const m of stuff.children){m.geometry.dispose();m.material.dispose();}
    stuff.removeFromParent();
  }};
}
