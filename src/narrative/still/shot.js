import {Color,Euler,FogExp2,MathUtils,Quaternion,Vector3} from 'three';
import {restoration} from '../restorations.js';

// The red house, on the low side of the bank. The first sash is visible
// through Clara's window. The reverse angle is from the other front room.
// Keep this instance out of the county, including its collision survey.
function cottage(world){
  const pane=world?.buildingKit?.warm?.clone();
  const model=restoration({buildingKit:{townGlass:pane},groundHeightAt:()=>0},
    {x:-11.23,z:-2.67,yaw:Math.PI/2});
  model.mesh.position.y=-.51;
  const timber=model.mesh.children.find(o=>o.material.vertexColors).material;
  for(const part of model.mesh.children){
    part.receiveShadow=false;
    part.material.transparent=true;
  }
  return {mesh:model.mesh,expose(room,light){
    timber.opacity=room;
    if(!pane)return;
    pane.opacity=room;
    pane.color.setHex(0x19232b);
    pane.emissive.setHex(0xffbe78);
    pane.emissiveIntensity=.047+1.9*light;
  },dispose(){model.dispose();pane?.dispose();}};
}

// The driving rig has wrapped each finger round the wheel. Recover the
// glove's relaxed joint rotations from the original skin, once, so the
// hand can release the rim before the elbow moves.
function relaxedGlove(driver){
  const fingers=[],v=new Vector3(),scale=new Vector3();
  driver?.traverse(o=>{
    if(!o.isSkinnedMesh||o.material.name!=='Worn leather gloves')return;
    const {bones,boneInverses}=o.skeleton;
    for(const [i,bone] of bones.entries()){
      if(!bone.name.startsWith('Bip01_L_Finger'))continue;
      const parent=boneInverses[bones.indexOf(bone.parent)];
      const rest=new Quaternion();
      boneInverses[i].clone().invert().premultiply(parent).decompose(v,rest,scale);
      fingers.push([bone,rest]);
    }
  });
  return fingers;
}

export function createStillShot({scene,camera,car,cockpit,world}){
  const {cabin,glazing}=cockpit;
  const driver=cabin.getObjectByName('Crosstown driver');
  const belt=cabin.getObjectByName('Right shoulder belt');
  const fingers=relaxedGlove(driver),mirrors=[];
  // The driver rig excludes its own head from the normal cockpit pass.
  // Only the view back through the windscreen can see both people.
  const face=[];
  driver?.traverse(o=>{if(o.isMesh&&!o.layers.isEnabled(0))face.push(o);});
  // Only the live silver sits on these mounts. Use the sedan's original
  // backing while the mirrors would otherwise carry a stale county view.
  cabin.traverse(o=>{if(o.material?.name==='Silvered shaped mirror')mirrors.push(o.parent);});
  const fill=cabin.children.find(o=>o.isPointLight);
  const spill=scene.children.find(o=>o.isPointLight);
  const night=new Color(),fog=new FogExp2(0x111922,.0003);
  const tungsten=new Color(0xffedd2);
  const eye=new Vector3(),target=new Vector3();
  const angles=new Euler(0,0,0,'YXZ'),rotation=new Quaternion(),axes=new Quaternion();
  let house;

  function frame(outside){
    const portrait=MathUtils.smoothstep(1.4-camera.aspect,0,.85);
    if(outside){
      // Keep the empty driver's seat fully in frame, even on a narrow display.
      eye.set(-1.06,1.47,-4.9);
      target.set(0,1.115,-.21);
      camera.fov=12.6*Math.max(1,1.56/camera.aspect);
    }else{
      // Never chase a moving eye. Leave room to her right for the house
      // and hold exactly the same mark when the world falls away.
      eye.set(.355,1.224,-.284);
      target.set(-.42,1.038,-.065+.123*portrait);
      camera.fov=46+10*portrait;
    }
    camera.position.copy(eye).applyQuaternion(car.quaternion).add(car.position);
    camera.lookAt(target.sub(eye).add(camera.position));
    camera.quaternion.premultiply(car.quaternion);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }

  function render(draw,shot){
    if(!shot||shot.kind==='coast')return draw();
    const outside=shot.kind==='outside'||shot.together,facility=shot.kind==='facility';
    const {light=0,vanish=0,reach=0}=shot;
    const room=facility?1-vanish:1,practical=facility?light:0;
    const hidden=[],lights=[],poses=[];
    const back=scene.background,haze=scene.fog,probe=scene.environmentIntensity;
    const position=camera.position.clone(),orientation=camera.quaternion.clone();
    const fov=camera.fov,mask=camera.layers.mask,prior=scene.onBeforeRender;
    const drops=glazing?.material?.glassUniforms;
    let applied=false,rain,wetness;
    function hide(o){
      if(o?.visible){hidden.push(o);o.visible=false;}
    }
    function lamp(o,x,y,z,color,power){
      if(!o)return;
      lights.push([o,o.intensity,o.position.clone(),o.color.clone()]);
      o.position.set(x,y,z);
      if(o.parent===scene)o.position.applyQuaternion(car.quaternion).add(car.position);
      o.color.setHex(color);o.intensity=power;
      o.updateMatrixWorld(true);
    }
    // Layer the hesitation on the solved pose for this draw only. His door
    // is behind the lens. The near glove comes off the rim at frame right.
    function lift(name,pitch,yaw,roll){
      const bone=driver?.getObjectByName('Bip01_'+name);
      if(!bone)return;
      poses.push([bone,bone.quaternion.clone()]);
      bone.parent.getWorldQuaternion(axes).invert().multiply(cabin.quaternion);
      rotation.setFromEuler(angles.set(pitch*reach,yaw*reach,roll*reach));
      bone.quaternion.premultiply(rotation.premultiply(axes).multiply(axes.invert()));
    }
    try{
      for(const o of scene.children){
        if(o===car||o===cabin||o===camera||!o.visible||o===spill)continue;
        if(o.isLight){
          lights.push([o,o.intensity]);
          o.intensity=o.isHemisphereLight ? .27*room+.035 : 0;
        }else hide(o);
      }
      for(const mount of mirrors)hide(mount);
      if(outside){
        if(shot.together)for(const mesh of face)mesh.layers.enable(0);
        else hide(driver);
        hide(belt);
      }
      else if(room>0){
        house??=cottage(world);
        house.expose(room,facility?0:light);
        car.add(house.mesh);
      }
      scene.background=night.setHex(0x24313b).multiplyScalar(room);
      scene.fog=fog;
      scene.environmentIntensity=.013+.067*room+.029*practical;
      lamp(spill,-1.32,1.58,-.55,0xffbc7b,room*(.19+(facility?0:light)*1.04));
      frame(outside);
      // cockpit.update solves the driver, fills the cabin and advances the
      // glass before rendering. Apply the cut after that work, before the
      // first mirror or main pass uploads the shared skin palette.
      scene.onBeforeRender=function(renderer,subject,view,buffer){
        prior.call(this,renderer,subject,view,buffer);
        if(applied)return;
        applied=true;
        // Replace the lost window bounce during the wait. Keep the face
        // readable against black, then let the higher, warm lamp take over.
        const bounce=MathUtils.lerp(.78,.415,room);
        lamp(fill,-.09,1.46+.16*practical,-.39,0xd9e8ff,MathUtils.lerp(bounce,shot.together?1.7:1.405,practical));
        fill?.color.lerp(tungsten,practical);
        if(drops){
          rain=drops.glassRain.value;wetness=drops.glassWetness.value;
          drops.glassRain.value=.46*room;drops.glassWetness.value=.56*room;
        }
        if(reach&&!outside){
          const release=.92*MathUtils.smoothstep(reach,0,.68);
          for(const [bone,rest] of fingers){
            poses.push([bone,bone.quaternion.clone()]);
            bone.quaternion.slerp(rest,release);
          }
          lift('R_Forearm',-.22,-.46,0);
          lift('L_UpperArm',-.08,.04,-.012);
          // Lead with the sleeve. Turn the fingertips down beyond the
          // right edge, with a little more clearance on wide displays.
          const wide=MathUtils.clamp(camera.aspect-16/9,0,.8);
          lift('L_Forearm',.84,1.105-.47*wide,0);
          lift('L_Hand',-.04,-.42,-.16);
          driver?.updateMatrixWorld(true);
        }
      };
      return draw();
    }finally{
      scene.onBeforeRender=prior;
      if(applied&&drops){drops.glassRain.value=rain;drops.glassWetness.value=wetness;}
      for(const [bone,q] of poses)bone.quaternion.copy(q);
      if(poses.length)driver.updateMatrixWorld(true);
      for(const [o,power,p,c] of lights){
        o.intensity=power;
        if(p){o.position.copy(p);o.color.copy(c);o.updateMatrixWorld(true);}
      }
      if(shot.together)for(const mesh of face)mesh.layers.disable(0);
      house?.mesh.removeFromParent();
      for(const o of hidden)o.visible=true;
      scene.background=back;scene.fog=haze;scene.environmentIntensity=probe;
      camera.position.copy(position);camera.quaternion.copy(orientation);
      camera.fov=fov;camera.layers.mask=mask;
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    }
  }
  return {render,dispose(){house?.dispose();house=null;}};
}
