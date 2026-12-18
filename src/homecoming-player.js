import {CanvasTexture,DoubleSide,Mesh,MeshBasicMaterial,MeshStandardMaterial,PlaneGeometry,Raycaster,SRGBColorSpace,Vector3,MathUtils} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {localizeSkin} from './local-skin.js';
import {configureLocalView} from './render/local-view.js';
import {frontDoor,seatInFrame} from './homecoming-door.js';
import {createPerformance} from './passenger-performance.js';
import {homecomingAudio} from './homecoming-audio.js';

function release(root){
  if(!root)return;
  const resources=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    resources.add(o.geometry);resources.add(o.material);
    if(o.skeleton)resources.add(o.skeleton);
    for(const t of Object.values(o.material))if(t?.isTexture)resources.add(t);
  });
  root.removeFromParent();
  for(const r of resources)r.dispose();
}

function newspaper(cabin){
  // Folded down to coat-pocket size, with the date on the exposed strip.
  const c=document.createElement('canvas');c.width=512;c.height=324;
  const g=c.getContext('2d');
  g.fillStyle='#c1b693';g.fillRect(0,0,512,324);
  g.fillStyle='#33312a';g.font='bold 43px Georgia, serif';g.fillText('The Dunwich Post',28,63);
  g.fillRect(20,78,471,4);g.font='bold 20px Georgia, serif';g.fillText('FRIDAY     4 NOVEMBER 1983',34,112);
  g.fillRect(21,124,471,2);
  for(let col=0;col<3;col++)for(let row=0;row<24;row++){
    g.fillStyle=row%3?'#655f51':'#776f61';g.fillRect(24+col*157,138+row*7,144-18*Math.sin(row+col)**4,3);
  }
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  const fold=new PlaneGeometry(.211,.143,6,4);
  fold.rotateX(-Math.PI/2);fold.rotateY(1.27);fold.translate(-.427,0,-.222);
  // Conform the paper once to the actual cushion and side bolsters.
  const pos=fold.attributes.position,ray=new Raycaster(),point=new Vector3();
  const seat=cabin.getObjectByName('Vehicle_Body');
  seat.updateWorldMatrix(true,false);
  ray.ray.direction.set(0,-1,0).transformDirection(cabin.matrixWorld);
  for(let i=0;i<pos.count;i++){
    point.fromBufferAttribute(pos,i);point.y=.676;
    ray.ray.origin.copy(point).applyMatrix4(cabin.matrixWorld);
    const hit=ray.intersectObject(seat,false)[0];
    const y=hit?cabin.worldToLocal(hit.point).y:.5;
    pos.setY(i,y+.005+(i%7===3?.004:0));
  }
  fold.computeVertexNormals();
  const paper=new Mesh(fold,new MeshStandardMaterial({map,side:DoubleSide,roughness:.96}));
  paper.name='Folded local edition';cabin.add(paper);
  return paper;
}

// A pair of soft contact marks under the soles. Overcast sky gives no
// reliable sun shadow. These stop updating as soon as both shoes are inside.
function heelShadows(scene,world,performance){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),r=ctx.createRadialGradient(32,32,1,32,32,32);
  r.addColorStop(0,'#000c');r.addColorStop(.47,'#0007');r.addColorStop(1,'#0000');
  ctx.fillStyle=r;ctx.fillRect(0,0,64,64);
  const map=new CanvasTexture(canvas),plane=new PlaneGeometry(.425,.596);
  plane.rotateX(-Math.PI/2);
  const soles=['L','R'].map(side=>{
    const foot=performance.rig.bones[side+'_Foot'].node;
    const patch=new Mesh(plane,new MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    patch.name='Sole · '+side;patch.renderOrder=2;patch.visible=false;scene.add(patch);
    return {foot,patch,anchor:new Vector3(),near:new Vector3()};
  });
  return {
    update(visible){
      for(const {foot,patch,anchor,near} of soles){
        patch.visible=visible;if(!visible)continue;
        foot.updateWorldMatrix(true,false);
        near.setFromMatrixPosition(foot.matrixWorld);
        if(Math.abs(near.x-anchor.x)+Math.abs(near.z-anchor.z)>.014){
          anchor.copy(near);const x=near.x,z=near.z;
          const ground=world.groundHeightAt(x,z);
          const road=world.driveSurfaceAt(x,z,ground+.5);
          patch.position.set(x,Math.max(ground+.024,road?.surfaceY??ground)+.009,z);
        }
        patch.material.opacity=.79*(1-MathUtils.smoothstep(near.y-patch.position.y,.10,.255));
      }
    },
    dispose(){
      for(const {patch} of soles){patch.removeFromParent();patch.material.dispose();}
      plane.dispose();map.dispose();
    }
  };
}

// Convert the surface under the ankle into metres above the car's local
// origin. The survey follows the actual camber, suspension pitch and roll.
export function shoulderSurvey(world,cabin){
  const p=new Vector3();
  return (x,z)=>{
    const m=cabin.matrixWorld;
    p.set(x,0,z).applyMatrix4(m);
    const height=world.groundHeightAt(p.x,p.z)+.015;
    return (height-p.y)/m.elements[5]+.006;
  };
}

// Soak exposed cloth once on arrival. Keep the lap's contact colours
// independent and avoid a new texture or a material update per frame.
function wetWool(man,rain){
  const mesh=man.getObjectByName('Mesh'),{position,color,skinIndex}=mesh.geometry.attributes;
  const wet=MathUtils.smoothstep(rain,.01,.66);
  if(!wet)return;
  const v=new Vector3();
  for(let i=0;i<position.count;i++){
    const name=mesh.skeleton.bones[skinIndex.getX(i)].name;
    if(!/Clavicle|Spine|UpperArm|Neck/.test(name))continue;
    mesh.getVertexPosition(i,v);
    const grain=.5+.5*Math.sin(97*v.x+13*Math.sin(v.z*29)+v.y*76);
    const tone=1-wet*(.16+.14*grain)*(name.includes('Spine')?.55:1);
    color.setXYZ(i,tone,tone,tone*.97);
  }
  color.needsUpdate=true;
  man.traverse(o=>{if(o.material?.name==='Grey hair')o.material.color.multiplyScalar(1-.28*wet);});
}

export async function castMan({scene,world,cockpit,route,audio,subtitlesOnly}){
  const {cabin,mirrors}=cockpit;
  const {scene:man}=await new GLTFLoader().loadAsync('/assets/homecoming/west-reach.glb');
  const performance=createPerformance(man);
  man.name='West Reach · passenger';
  man.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    if(o.isSkinnedMesh)o.frustumCulled=false;
    if(o.material.name==='Grey hair'){
      o.material.transparent=true;o.material.depthWrite=false;
      o.castShadow=false;
      o.material.alphaTest=.012;o.material.opacity=.46;
      o.material.color.setRGB(.88,1.01,1.05);
    }
  });
  localizeSkin(man,man);configureLocalView(man);
  man.visible=false;scene.add(man);
  const sound=homecomingAudio(audio,subtitlesOnly),shadows=heelShadows(scene,world,performance);
  const {x,z}=route.man;
  const origin={point:new Vector3(x,world.groundHeightAt(x,z)+.021,z),heading:route.stop.yaw-Math.PI+.51};
  const from=new Vector3(),survey=shoulderSurvey(world,cabin);
  const mark=origin.point.clone(),refuge=new Vector3(route.shelter.x,0,route.shelter.z);
  refuge.y=world.groundHeightAt(refuge.x,refuge.z)+.021;
  let door=null,walk=0,loaded=false,angle=0,waveAge=0,weathered=false,questionTime=Infinity;
  function prepareWalk(){
    if(walk&&from.distanceTo(cabin.worldToLocal(origin.point.clone()))<.006)return walk;
    from.copy(origin.point);cabin.worldToLocal(from);
    const ahead=new Vector3(0,0,1).applyQuaternion(cabin.quaternion);
    walk=performance.plan(from,origin.heading-Math.atan2(ahead.x,ahead.z),survey);
    return walk;
  }
  return {
    sound,prepareWalk,
    stepBack(active){
      if(!active&&!origin.retreat)return;
      origin.retreat??={progress:0,delta:refuge.clone().sub(mark).applyAxisAngle(new Vector3(0,1,0),-origin.heading)};
      origin.retreat.direction=active?1:-1;
    },
    cue(e){
      sound.cue(e);
      if(e.type==='line'&&e.id==='place')questionTime=0;
      if(e.type==='approach'){
        cabin.add(man);
        door=frontDoor(cabin,mirrors.left);
      }
      if(e.type==='weight')loaded=true;
      if(e.type==='seated'){door.dispose();door=null;}
    },
    inView:camera=>seatInFrame(cabin,camera,mirrors),
    update(dt,story,distance,vehicle,rain=0,cover=0){
      const phase=story.phase,t=story.age;
      man.visible=phase!=='alone'&&phase!=='gone';
      if(!man.visible)return;
      if(!weathered&&dt>0){wetWool(man,rain);weathered=true;}
      const voice=sound.update(dt,rain,angle,cover);
      const waiting=phase==='waiting',seated=phase==='riding';
      if(waiting&&origin.retreat){
        const step=origin.retreat;
        step.progress=MathUtils.clamp(step.progress+step.direction*dt/1.08,0,1);
        origin.point.lerpVectors(mark,refuge,step.progress);
        if(!step.progress)origin.retreat=null;
      }
      if(waiting&&distance<66)waveAge+=dt;
      const wave=waiting?MathUtils.smoothstep(waveAge,.15,1.03)*(1-MathUtils.smoothstep(waveAge,8.3,11.4))*(1-MathUtils.smoothstep(distance,36,67)):0;
      // He looks across for the question, then away into the glass.
      questionTime+=dt;
      const glance=seated&&questionTime<3.55?-.48:seated?.19*Math.sin(.245*t):waiting?-.16:0;
      angle=performance.update(dt,phase,t,{voice,wave,look:glance,origin,steer:vehicle.steer,braking:vehicle.forwardG});
      door?.set(angle);
      if(!seated)shadows.update(distance<43&&(phase!=='entry'||t<3.78));
    },
    get loaded(){return loaded;},
    get state(){return {visible:man.visible,angle,loaded,audio:sound.state};},
    leave(){return newspaper(cabin);},
    dispose(){door?.dispose();shadows.dispose();sound.dispose();release(man);}
  };
}
