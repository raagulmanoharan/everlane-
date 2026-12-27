import {grade} from './grade.js';
import {Vector3,MathUtils,Group,Mesh,MeshStandardMaterial,BoxGeometry,CylinderGeometry} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Dimensions in cabin metres, following the sprung passenger platform.
// The props rest below the belt, never in a hand following an old clip.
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
  const lap=new Vector3(-.399,.727,-.213);
  const left=man.getObjectByName('Bip01_L_Finger2');
  const right=man.getObjectByName('Bip01_R_Finger2');
  const point=new Vector3();
  stuff.rotation.set(-.11,metal?-.21:.04,0);
  for(const m of materials){m.alphaHash=true;m.needsUpdate=true;}
  return {show(ride,presence,motion,t,distance){
    const entering=motion==='entry';
    // The far hand carries the parcel to the door. Transfer to the
    // inside grip before that hand has to reach out for the door pull.
    stuff.visible=id!=='reluctant'&&(ride||entering||distance<28);
    if(stuff.visible){
      const rest=ride?1:entering?MathUtils.smoothstep(t,2.96,4.08):0;
      if(rest<1){
        left.getWorldPosition(stuff.position);
        if(entering)stuff.position.lerp(right.getWorldPosition(point),MathUtils.smoothstep(t,.12,1.09));
        platform.worldToLocal(stuff.position);
        stuff.position.y-=(metal?.115:.113);
      }
      stuff.position.lerp(lap,rest);
      stuff.rotation.z=metal?1.56*(1-rest):0;
    }
    if(id==='fisherman'){
      const raised=ride?0:entering?1-MathUtils.smoothstep(t,2.96,4.08):1;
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
