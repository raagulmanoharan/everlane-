import {Cache,DefaultLoadingManager,DoubleSide,Euler,MathUtils,Matrix4,Quaternion,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {localizeSkin} from '../local-skin.js';
import {configureLocalView} from '../render/local-view.js';
import {ENTRY_SECONDS} from '../homecoming.js';

const V=(...args)=>new Vector3(...args);
const ease=(start,end,t)=>MathUtils.smoothstep(t,start,end);
const ids=new Set(['photographer','fisherman','teacher','reluctant','hitchhiker']);

// Prop actions are keyed in Blender in *sedan* metres. Read their original
// time even when the door reverses. Do not let a mixer write to the body.
function propClip(animations,object){
  if(!object)return null;
  const tracks=animations.flatMap(a=>a.tracks);
  const input=key=>tracks.find(track=>track.name===object.name+'.'+key).createInterpolant();
  const position=input('position'),rotation=input('quaternion');
  const point=V(),q=new Quaternion();
  return {
    point,q,
    sample(t){
      point.fromArray(position.evaluate(t));
      q.fromArray(rotation.evaluate(t)).normalize();
    },
    apply(inverse){
      object.position.copy(point).applyMatrix4(inverse);
      object.quaternion.setFromRotationMatrix(inverse).multiply(q);
    }
  };
}

// Follow the bind-frame location of one seam, even far from world origin.
function anchor(man,bone){
  const inverse=bone.matrixWorld.clone().invert();
  const frame=new Matrix4(),root=new Matrix4();
  return ()=>{
    bone.updateWorldMatrix(true,false);
    return frame.multiplyMatrices(root.copy(man.matrixWorld).invert(),bone.matrixWorld).multiply(inverse);
  };
}

function leather(strap,slr){
  const geo=strap.geometry,position=geo.attributes.position;
  const stations=[[],[]],start=V(),shoulder=V(),chest=V(),end=V(),p=V();
  for(let i=0;i<position.count;i++){
    const sign=Math.sign(position.getX(i));
    const row=Math.round((1.443-position.getY(i))/.3*14);
    const list=stations[sign<0?0:1];
    (list[row]??=[]).push([i,position.getX(i)-.077*sign]);
  }
  strap.material.side=DoubleSide;
  strap.frustumCulled=false;
  return frame=>{
    for(let side=0;side<2;side++){
      const sign=side?1:-1;
      start.set(sign*.083,1.469,.02).applyMatrix4(frame);
      shoulder.set(sign*.089,1.415,-.147).applyMatrix4(frame);
      chest.set(sign*.088,1.279,-.161).applyMatrix4(frame);
      end.set(sign*.039,.027,.022).applyQuaternion(slr.quaternion).add(slr.position);
      for(let row=0;row<=14;row++){
        const t=row/14,u=1-t;
        p.copy(start).multiplyScalar(u*u*u).addScaledVector(shoulder,3*t*u*u)
          .addScaledVector(chest,3*t*t*u).addScaledVector(end,t*t*t);
        for(const [i,dx] of stations[side][row])position.setXYZ(i,p.x+dx*(1-.7*t**5)-sign*.018*t*t*(1-t)*6,p.y-.011*t**2*(1-t)*7,p.z);
      }
    }
    position.needsUpdate=true;
    geo.computeVertexNormals();
  };
}

function expression(man,id,studio){
  // Speech refreshes the mouth corners on every pose. The cheek bones
  // have no other driver and therefore use the original bind every frame.
  const photograph=id==='photographer',trackEyes=studio||photograph||id==='stranger';
  const points=[],eyes=[],turn=new Quaternion(),aim=V(),centre=V();
  for(const s of ['L','R']){
    const sign=s==='L'?-1:1;
    if(trackEyes){
      const node=man.getObjectByName('Bip01_'+s+'Eye');
      const basis=node.getWorldQuaternion(new Quaternion()),inverse=basis.clone().invert();
      eyes.push({node,bind:node.quaternion.clone(),basis,up:V(0,1,0).applyQuaternion(inverse),
        right:V(1,0,0).applyQuaternion(inverse)});
    }
    function shift(name,x,y,z,reset,react=false){
      const node=man.getObjectByName('Bip01_'+s+name);
      const inverse=node.parent.matrixWorld.clone().invert();
      const delta=V(x*sign,y,z).applyMatrix4(inverse).sub(V().applyMatrix4(inverse));
      points.push({node,delta,bind:reset?node.position.clone():null,react});
    }
    shift('MouthCorner',.0044,.007,.0018,false);
    shift('Cheek',.001,.0038,-.002,true);
    shift('EyeBlinkBottom',0,.0012,0,false);
    if(trackEyes){
      // Lift one brow and one corner of the photographer's mouth. The
      // Stranger listens with knitted brows and a narrower lip opening.
      shift('OuterEyebrow',0,photograph?(sign>0?.0042:.0013):-.0012,0,true,true);
      shift('InnerEyebrow',photograph?.0006:-.002,photograph?.0027:-.0028,0,false,true);
      shift('MouthCorner',photograph?.0018:-.0012,photograph?(sign>0?.0026:.0007):-.0007,0,false,true);
      shift('MouthBottom',0,photograph?.0006:.0015,-.0003,true,true);
    }
  }
  return (smile,yaw,pitch,intent,fixation,target)=>{
    for(const {node,delta,bind,react} of points){
      if(bind)node.position.copy(bind);
      const weight=react?intent:smile;
      if(weight)node.position.addScaledVector(delta,weight);
    }
    // Rotate just the eyeballs around their own centres. Starting in the
    // bind frame prevents small fixations accumulating into a squint.
    for(const {node,bind,basis,up,right} of eyes){
      node.quaternion.copy(bind);
      let x=pitch,y=yaw;
      if(fixation){
        // Resolve each eye independently in its original axes. The mark
        // is the driver's physical eye, even in a third-person shot.
        node.getWorldQuaternion(turn);
        aim.subVectors(target,centre.setFromMatrixPosition(node.matrixWorld))
          .normalize().applyQuaternion(turn.invert()).applyQuaternion(basis);
        y=MathUtils.lerp(y,MathUtils.clamp(Math.atan2(-aim.x,-aim.z),-.24,.24),fixation);
        x=MathUtils.lerp(x,MathUtils.clamp(Math.asin(MathUtils.clamp(aim.y,-1,1)),-.16,.16),fixation);
      }
      node.quaternion.multiply(turn.setFromAxisAngle(up,y)).multiply(turn.setFromAxisAngle(right,x));
    }
  };
}

// The fingers of the resting hands have different lengths and pressure.
// Ease back at the knuckle while bending the next joint, keeping the
// fingertips on the knee. The rig resets each joint before this pass.
function restingFingers(part){
  const joints=[],turn=new Quaternion();
  for(const side of ['L','R']){
    const finger=n=>part('Bip01_'+side+'_Finger'+n);
    const axis=finger(4).getWorldPosition(V()).sub(finger(1).getWorldPosition(V())).normalize();
    const left=side==='L';
    for(let f=1;f<=4;f++){
      const pressure=(left?[.08,.13,.052,.019]:[.027,.061,.11,.145])[f-1];
      for(const [suffix,amount] of [['',-1],['1',1.88]]){
        const node=finger(f+suffix);
        const local=axis.clone().applyQuaternion(node.getWorldQuaternion(turn).invert());
        joints.push({node,local,left,bend:(left?1:-1)*amount*pressure});
      }
    }
  }
  return (t,release)=>{
    const rest=ease(2.08,3.21,t);
    for(const {node,local,left,bend} of joints){
      const weight=left?1-.69*release:.55+.45*release;
      node.quaternion.multiply(turn.setFromAxisAngle(local,rest*bend*weight));
    }
  };
}

// Local corrections on top of the freshly solved hand. The pad of the
// index curls onto the release at (58,42,-8) mm in the SLR frame. Keep
// the other three fingers around the body and the thumb on the lever.
function shutterFinger(part){
  const q=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z));
  const index=part('Bip01_R_Finger1'),joint=part('Bip01_R_Finger11');
  const ready=q(-.13,-.72,.23),touch=q(-.2,-.69,.26);
  const curve=q(.42,-.17,.11),press=q(.22,-.15,.15);
  const delta=new Quaternion(),neutral=new Quaternion();
  return (t,pressure)=>{
    const amount=ease(2.25,2.93,t);
    if(!amount)return;
    index.quaternion.multiply(delta.slerpQuaternions(ready,touch,pressure).slerp(neutral,1-amount));
    joint.quaternion.multiply(delta.slerpQuaternions(curve,press,pressure).slerp(neutral,1-amount));
  };
}

export function bindCharacter(id,{scene:man,animations},studio=false){
  man.name='Passenger · '+id;
  man.updateMatrixWorld(true);
  const part=name=>man.getObjectByName(name);
  const near=part('Passenger'),far=part('Far'),detail=part('Details');
  const slr=part('Reflex'),strap=part('Strap'),bag=studio?null:part('Case');
  if(studio)for(const name of ['Case','CaseMedium']){const m=part(name);if(m)m.visible=false;}
  const camera=propClip(animations,slr),stow=propClip(animations,bag);
  const distantCamera=part('ReflexMedium'),distantBag=studio?null:part('CaseMedium');
  function proxy(mesh,full,visible){
    if(!mesh)return;
    mesh.visible=visible;
    if(!visible)return;
    mesh.position.copy(full.position);
    mesh.quaternion.copy(full.quaternion);
  }
  const expressionPose=expression(man,id,studio);
  const fingers=id==='stranger'&&restingFingers(part);
  const shutter=slr&&id==='photographer'&&shutterFinger(part);
  const spine=anchor(man,part('Bip01_Spine2'));
  const left=part('Bip01_L_Finger2');
  const bend=strap&&leather(strap,slr);
  const inverse=new Matrix4(),q=new Quaternion(),target=V(),dir=V();
  const temp=V(),hang=V();
  // One trajectory drives both the hand and the prop (also in reverse).
  // Start lowering while the torso can still follow the handle.
  // The Blender clip approaches the floor of an earlier cabin. Keep the
  // mark in XZ and set the flat base onto the sedan's 327 mm floor.
  const carry=stow&&id==='photographer',planted=3.69;
  const up=V(0,1,0),transfer=new Quaternion();
  if(carry)stow.sample(ENTRY_SECONDS);
  const matPoint=carry&&stow.point.clone().setY(.327+.0685);
  const matAngle=carry&&new Quaternion().setFromAxisAngle(up,-.058);
  function placeCase(t){
    stow.sample(t);
    if(!carry)return;
    // Rotate the long handle across his body before changing hands.
    // The narrow edge-on transfer hid the far hand behind the near one.
    transfer.setFromAxisAngle(up,-.46*ease(1.13,1.58,t)*(1-ease(1.64,2.14,t)));
    stow.q.premultiply(transfer);
    // Feed the case through the doorway ahead of the rising knee. The
    // two forearms should separate before the left hand finds the pull.
    const lead=ease(1.75,2.23,t)*(1-ease(2.44,3.07,t));
    stow.point.z-=.177*lead;
    if(t<=2.98)return;
    const set=ease(2.98,planted,t);
    stow.point.lerp(matPoint,set);
    stow.q.slerp(matAngle,set);
  }
  let seconds=0,disposed=false;
  far.visible=false;
  proxy(distantCamera,slr,false);
  proxy(distantBag,bag,false);
  man.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    if(o.isSkinnedMesh)o.frustumCulled=false;
  });
  localizeSkin(man,man);
  configureLocalView(man);

  function pose(p,{phase,t}){
    // Give the wider coats room beside the door trim when turning inward.
    if(phase==='riding'&&(id==='fisherman'||id==='hitchhiker'||id==='stranger')){
      p.left.elbow.x+=.13*ease(0,.65,t);
    }
    if(!camera&&!stow)return;
    const entry=phase==='entry',ride=phase==='riding';
    // At the door the bag changes hands. The left releases the handle to
    // catch the inside pull. The right feeds the bag past the front knee.
    man.updateMatrix();
    inverse.copy(man.matrix).invert();
    q.setFromRotationMatrix(inverse);
    if(carry&&(entry||ride)){
      // Swing the toe round the inside of the case before planting.
      // Keep the same heel target after the cut, with the knee leading
      // the motion so the shin never has to pass through the lid.
      const arc=entry?ease(4.03,4.29,t)*(1-ease(4.30,4.52,t)):0;
      const plant=ride?1:ease(4.12,4.49,t);
      p.left.foot.add(dir.set(.106*arc+.043*plant,0,.10*arc).applyQuaternion(q));
      p.left.knee+=.56*arc;
    }
    if(stow&&!ride){
      const take=entry?(carry?ease(1.71,2.04,t):ease(1.20,1.86,t)):0;
      p.left.curl=MathUtils.lerp(.85,p.left.curl,take);
      p.left.reach.lerp(dir.set(0,-1,-.06),1-take);
      p.left.edge.lerp(dir.set(0,0,1),1-take);
      if(carry&&entry){
        const bend=ease(2.9,3.74,t)*(1-ease(3.81,4.49,t));
        p.lean-=.30*bend;
        p.roll+=.124*bend;
        p.twist+=.20*bend;
        p.pitch+=.027*bend;
      }
      if(entry&&t>=1&&t<4.31){
        placeCase(t);
        const receive=carry?ease(1.02,1.61,t)*(1-ease(1.74,2.04,t)):ease(1.03,1.70,t)*(1-ease(1.63,1.99,t));
        const lower=carry?ease(1.18,1.69,t)*(1-ease(3.77,4.31,t)):ease(1.28,1.83,t)*(1-ease(3.37,4.13,t));
        for(const side of [-1,1]){
          const hand=side<0?p.left:p.right;
          const w=side<0?receive:lower;
          if(side<0&&carry){
            // Keep the same hook as the hanging carry. Slide it to the
            // outer end of the handle, then lift before turning to the door.
            const lift=ease(1.71,1.89,t);
            target.set(-.060-.059*lift,.217+.093*lift,-.023).applyQuaternion(stow.q).add(stow.point).applyMatrix4(inverse);
            hand.wrist.lerp(target,w);
            hand.reach.lerp(dir.set(.06,-1,0).applyQuaternion(stow.q).applyQuaternion(q),w);
            hand.edge.lerp(dir.set(-1,0,.14).applyQuaternion(stow.q).applyQuaternion(q),w);
            hand.curl=MathUtils.lerp(hand.curl,.85-.48*lift,w);
            continue;
          }
          if(side>0&&carry){
            // Carry the handle in the crook of the fingers. Lead the
            // case over the knee with the forearm, not a folded wrist.
            const extend=ease(1.51,2.43,t);
            dir.set(-.49,-.50+.33*extend-.26*ease(2.98,3.78,t),-.83).normalize().applyQuaternion(transfer);
            const release=ease(planted,3.93,t);
            // Keep the thumb on the near side of the grip. Lift the heel
            // of the palm as the fingers uncurl, clear of the leather lid.
            const pass=1-ease(1.72,1.84,t);
            target.set(.003+.060*pass,.139+.038*release,-.015).applyQuaternion(stow.q).add(stow.point)
              .addScaledVector(dir,-.092).applyMatrix4(inverse);
            hand.wrist.lerp(target,w);
            hand.wrist.y+=.085*4*w*(1-w)*pass;
            hand.reach.lerp(dir.applyQuaternion(q),w);
            hand.edge.lerp(dir.set(.89,.07,-.43).applyQuaternion(transfer).applyQuaternion(q),w);
            hand.elbow.lerp(dir.set(.95,-.53-.24*ease(2.98,3.58,t),.17),w);
            hand.curl=MathUtils.lerp(hand.curl,.83-.42*release,w);
            hand.drape=MathUtils.lerp(hand.drape,-1.18*(1-release),w);
            continue;
          }
          target.set(.042*side,.182,.021).applyQuaternion(stow.q).add(stow.point).applyMatrix4(inverse);
          hand.wrist.lerp(target,w);
          hand.reach.lerp(dir.set(-side*.43,-1,-.28).applyQuaternion(q),w);
          hand.edge.lerp(dir.set(.57*side,0,1).applyQuaternion(q),w);
          hand.curl=MathUtils.lerp(hand.curl,.74,w);
        }
      }
    }
    if(camera&&(ride||entry&&t>4.56)){
      camera.sample(ride?ENTRY_SECONDS:t);
      for(const side of [-1,1]){
        const l=side<0,hand=l?p.left:p.right;
        const w=ride?1:ease(l?5.35:4.56,5.92,t);
        target.set(l?-.113:.126,l?.004:.007,l?.079:.066).applyQuaternion(camera.q).add(camera.point).applyMatrix4(inverse);
        hand.wrist.lerp(target,w);
        hand.reach.lerp(dir.set(-side*.273,l?.08:.015,-1).applyQuaternion(q),w);
        hand.edge.lerp(dir.set(side*.193,-1,.04).applyQuaternion(q),w);
        hand.curl=MathUtils.lerp(hand.curl,l?.465:.373,w);
        hand.drape=MathUtils.lerp(hand.drape,l?.07:-.16,w);
        hand.rub*=1-w;
        hand.drop*=1-w;
      }
    }
  }

  function update(dt,{phase,t,distance=0,smile=0,ask=0,atGlass=false,eyeYaw=0,eyePitch=0,release=0,pressure=0,
    intent=0,fixation=0,targetEye}){
    seconds+=dt;
    const entry=phase==='entry',ride=phase==='riding';
    // A two metre band prevents alternating draws during a stop.
    const close=distance<(detail.visible?26:24)||entry||ride;
    const distant=!close&&distance>(far.visible?52:54);
    near.visible=!distant;
    far.visible=distant;
    detail.visible=close;
    if(bag)bag.visible=close;
    if(slr)slr.visible=strap.visible=close;
    if(distant){
      proxy(distantCamera,slr,false);
      proxy(distantBag,bag,false);
      return;
    }
    if(close)expressionPose(smile,eyeYaw,eyePitch,intent,fixation,targetEye);
    if(fingers&&ride)fingers(t,release);
    if(shutter&&ride)shutter(t,pressure);
    if(!camera&&!stow)return;
    man.updateMatrix();
    inverse.copy(man.matrix).invert();
    if(camera){
      const frame=spine();
      // Keep the SLR on the coat through the forward fold over the
      // case. Pick up the lap track as the chest comes back upright.
      const settle=ride?1:entry?ease(3.75,4.55,t):0;
      if(settle){
        camera.sample(ride?ENTRY_SECONDS:t);
        camera.apply(inverse);
      }
      if(settle<1){
        // As the torso folds toward the glass the camera rests higher
        // against the jacket, keeping the lens clear of the painted door.
        // On the lean, let the weight hang off one shoulder, away from
        // the chin and just clear of the window sill and coat.
        const swing=entry?ease(2.67,3.44,t):0;
        hang.set(.005+.028*swing,1.129+(atGlass ? .30 : .165)*ask+.083*swing,
          -.18-.029*swing+.045*ask+.006*Math.sin(seconds*3.3)).applyMatrix4(frame);
        if(atGlass){hang.x-=.072*ask;hang.y+=.011*ask;hang.z-=.058*ask;}
        slr.position.lerp(hang,1-settle);
        slr.quaternion.slerp(q.setFromRotationMatrix(frame).normalize(),1-settle);
        if(ask)slr.rotateX(.34*ask);
      }
      if(close)bend(frame);
      proxy(distantCamera,slr,!close);
    }
    if(stow){
      const pass=ride?1:entry?ease(1.02,1.61,t):0;
      if(pass){
        placeCase(ride?ENTRY_SECONDS:t);
        stow.apply(inverse);
      }
      if(pass<1){
        left.updateWorldMatrix(true,false);
        temp.setFromMatrixPosition(left.matrixWorld);
        man.worldToLocal(temp);
        bag.quaternion.slerp(q.setFromAxisAngle(dir.set(0,1,0),1.43),1-pass);
        // During the turn the knuckle is the pivot. Interpolating the
        // case centre separately makes the handle leave the fingers.
        if(carry){
          dir.set(.0034+.0462*pass,-.127,.0238-.0008*pass).applyQuaternion(bag.quaternion);
          bag.position.copy(temp).add(dir);
        }else{
          temp.x+=.024;
          temp.y-=.127;
          bag.position.lerp(temp,1-pass);
        }
      }
      proxy(distantBag,bag,!close);
    }
  }

  function dispose(){
    if(disposed)return;
    disposed=true;
    const resources=new Set(),images=new Set();
    man.removeFromParent();
    man.traverse(o=>{
      if(!o.isMesh)return;
      resources.add(o.geometry);
      if(o.skeleton)resources.add(o.skeleton);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        resources.add(m);
        for(const map of Object.values(m))if(map?.isTexture){
          resources.add(map);
          if(map.image?.close)images.add(map.image);
        }
      }
    });
    for(const r of resources)r.dispose();
    for(const image of images)image.close();
  }
  return {man,pose,update,dispose};
}

export async function loadCharacter(id='photographer',signal,mobile=false,studio=false){
  // The younger green-jacketed Rocketbox cast member already fits this
  // seat. Keep V6's identity separate from the original asset filename.
  const model=id==='stranger'?'hitchhiker':id;
  if(!ids.has(model))throw new Error('Unknown passenger');
  // FileLoader shares in-flight requests by URL even across loading managers.
  // Isolate the cancellable GLB fetch so a reset cannot abort the next rider.
  const base=mobile?'/assets/phone/people/':'/assets/narrative/people/';
  const url=DefaultLoadingManager.resolveURL(base+model+'.glb');
  let data=Cache.get('file:'+url);
  if(data===undefined){
    const response=await fetch(url,{signal});
    if(!response.ok){
      const error=new Error('Passenger GLB unavailable ('+response.status+')');
      const delay=response.headers?.get('Retry-After');
      if(delay){
        const seconds=/^\d+$/.test(delay)?Number(delay):(Date.parse(delay)-Date.now())/1000;
        if(Number.isFinite(seconds))error.retryAfter=seconds;
      }
      throw error;
    }
    data=await response.arrayBuffer();
  }
  signal?.throwIfAborted();
  return bindCharacter(id,await new GLTFLoader().parseAsync(data,base),studio);
}
