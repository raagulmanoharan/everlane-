import {
  Box3, BufferGeometry, CatmullRomCurve3, DataTexture, DoubleSide, Float32BufferAttribute,
  LinearFilter, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  Quaternion, Sphere, Vector3
} from 'three';
import {seatInFrame, volumesInFrame} from '../homecoming-door.js';
import {configureLocalView} from '../render/local-view.js';

const v = (...a) => new Vector3(...a);
const ease = (a,b,t) => MathUtils.smoothstep(t,a,b);
const box = (x,y,z,X,Y,Z) => new Box3(v(x,y,z),v(X,Y,Z));

// Add the hand/SLR, bag, belt, coat and the ends of the shoes to the
// original fitted occupant. Keep boxes separate at the sloping footwell.
// Otherwise the empty space between the kneecap and the toe is in frame.
const carried = [
  box(-.76,.324,-.659,-.54,.59,-.48),
  box(-.704,.67,-.432,-.116,.88,-.016),
  box(-.744,.43,-.45,-.12,.697,.23),
  box(-.67,.30,-.846,-.202,.377,-.75),
  box(-.66,.31,-.8,-.195,.391,-.7),
  box(-.67,.31,-.75,-.19,.471,-.54),
  box(-.68,.36,-.655,-.18,.59,-.42),
  box(-.664,.45,-.592,-.16,.646,-.41),
  box(-.72,.88,-.17,-.57,1.24,.42),
  box(-.59,.51,-.19,-.12,1.05,.15),
  box(-.185,.56,-.143,-.067,.68,-.011),
  box(-.58,.76,-.22,-.23,1.066,.154),
  // Nape and rear outline of all five haircuts, plus the fisherman's
  // hood. A single rectangle would fill a corner of the rear mirror.
  box(-.54,1.082,.053,-.349,1.162,.159),
  box(-.54,1.105,.146,-.37,1.176,.198),
  box(-.54,1.071,.189,-.376,1.134,.252),
  box(-.54,1.154,.04,-.344,1.27,.134),
  box(-.54,1.154,.118,-.349,1.27,.151),
  box(-.54,1.154,.141,-.361,1.24,.166),
  box(-.54,1.154,.157,-.369,1.201,.192),
  new Sphere(v(-.436,1.19,.025),.125)
];

// A camera cut, pause, rapid glance, or an aperture not yet updated at
// the new eye invalidates the *whole* interval. Reflections are checked
// even if the passenger was outside the main view on the previous frame.
export function passengerSight(cabin,camera,mirrors){
  const oldEye=v(),eye=v(),oldRotation=new Quaternion(),rotation=new Quaternion();
  const person=new Sphere(v(),1.19),standing=[person];
  let continuous=false,hidden=0,lastFov=0,lastAspect=0;
  function interrupt(){ continuous=false;hidden=0; }
  return {
    interrupt,
    get hidden(){return hidden;},
    seated(frame,dt){
      // No inference from the chase boom, vehicle roof, darkness or a wipe.
      // Orbit, flight, and any non-driving cameras keep the person seated.
      if(frame.mode!=='cockpit'||frame.transitioning||!mirrors?.seesVolume||
          frame.unsafe||frame.collision||frame.paused||frame.active===false||!dt){
        interrupt();return false;
      }
      cabin.worldToLocal(camera.getWorldPosition(eye));
      cabin.getWorldQuaternion(rotation).invert().multiply(camera.quaternion);
      const stable=continuous&&lastFov===camera.fov&&lastAspect===camera.aspect&&
        oldEye.distanceToSquared(eye)<.009**2&&oldRotation.angleTo(rotation)<.018;
      oldEye.copy(eye);oldRotation.copy(rotation);lastFov=camera.fov;lastAspect=camera.aspect;
      continuous=true;
      if(!stable||seatInFrame(cabin,camera,mirrors,carried)){hidden=0;return false;}
      hidden+=dt;
      return hidden>=2.15;
    },
    roadside(center,mode){
      person.center.copy(center);person.center.y+=.87;
      cabin.worldToLocal(person.center);
      return volumesInFrame(cabin,camera,mode==='cockpit'?mirrors:null,standing);
    }
  };
}

// The covered cabin has no direct sun to cast a contact shadow. On the
// first seated pose, shade just the fabric facing the cushion and back.
// Use the passenger's existing hand-contact colours, never the car mesh.
export function shadeSeatContact(man,cabin,restingHands=false){
  man.updateWorldMatrix(true,true);
  const suit=man.getObjectByName('Mesh');
  const {color,skinIndex}=suit.geometry.attributes;
  const local=cabin.matrixWorld.clone().invert().multiply(suit.matrixWorld);
  const cloth=suit.skeleton.bones.map(b=>/_(Pelvis|Spine[12]?|[LR]_Thigh)$/.test(b.name));
  const point=v();
  for(let i=0;i<skinIndex.count;i++){
    if(!cloth[skinIndex.getX(i)])continue;
    const {x,y,z}=suit.getVertexPosition(i,point).applyMatrix4(local);
    // Only the Stranger rests both palms here. A soft patch on the
    // trousers under each hand covers the short slide along the knee.
    if(restingHands&&y>.64&&z<-.13){
      const left=x<-.4;
      const dx=(x+(left?.54:.263))/.107,dz=(z+(left?.25:.311))/.155;
      const shade=color.getX(i)*(1-.49*ease(.64,.72,y)*(1-ease(0,1,dx*dx+dz*dz)));
      color.setXYZ(i,shade,shade,shade);
    }
    if(z<-.32||y>1.05)continue;
    // Fitted to the surveyed rake and raised edges of the front seat.
    const side=Math.min(1,Math.abs(x+.405)/.21)**2;
    const pad=.476-.117*z+.04*side;
    const back=.17+.33*(y-.64)-.079*side;
    const gap=Math.min(y-pad,back-z);
    if(gap>=.12)continue;
    const shade=color.getX(i)*(.42+.58*ease(-.007,.12,gap));
    color.setXYZ(i,shade,shade,shade);
  }
  color.needsUpdate=true;
}

// After the belt releases, the palms face dark fabric. The dome light
// otherwise reaches the undersides of the fingers as if they were in air.
// Sample each finger segment once in the settled pose. Keep the shading
// on the skin during the small listening gesture, then clear on exit.
export function restingPalmShade(man,cabin){
  man.updateWorldMatrix(true,true);
  const suit=man.getObjectByName('Mesh'),point=v();
  const {color,skinIndex}=suit.geometry.attributes;
  const local=cabin.matrixWorld.clone().invert().multiply(suit.matrixWorld);
  const joints=suit.skeleton.bones.map(b=>/_(Hand|Finger\d+)$/.test(b.name)?
    {low:Infinity,high:-Infinity}:null);
  const samples=[];
  for(let i=0;i<skinIndex.count;i++){
    const joint=joints[skinIndex.getX(i)];
    if(!joint)continue;
    const y=suit.getVertexPosition(i,point).applyMatrix4(local).y;
    joint.low=Math.min(joint.low,y);
    joint.high=Math.max(joint.high,y);
    samples.push({i,y,joint});
  }
  for(const sample of samples){
    const {y,joint}=sample;
    const underside=1-ease(joint.low,joint.high+.001,y);
    sample.occlusion=.67*underside+.15*(1-ease(.709,.763,y));
  }
  let previous=0;
  return weight=>{
    if(weight===previous)return;
    previous=weight;
    for(const {i,occlusion} of samples){
      const shade=1-weight*occlusion;
      color.setXYZ(i,shade,shade,shade);
    }
    color.needsUpdate=true;
  };
}

// The left belt runs around the passenger's (smaller) jacket. Each part
// starts at a fixed pillar mount and ends on the moving tongue. The two
// tapes, selvedges, and metal clasp are a single draw in both cameras.
// The inboard slot is on faces 5394–5395 of the original Vehicle_Body.
const clasp=[-.083,.608,-.043];
const shoulder=new CatmullRomCurve3([
  [-.693,1.202,.398],[-.607,1.092,.18],[-.55,1.033,.073],
  [-.516,.991,-.007],[-.487,.945,-.038],[-.41,.876,-.087],
  [-.338,.777,-.123],[-.254,.693,-.151],[-.183,.654,-.119],clasp
].map(p=>v(...p)));
const lap=new CatmullRomCurve3([
  [-.677,.506,.083],[-.623,.584,-.073],[-.551,.665,-.143],
  [-.442,.699,-.179],[-.325,.705,-.189],[-.238,.67,-.149],clasp
].map(p=>v(...p)));

export const BUCKLE_TIME=2.2;
const claspTime=t=>.27*ease(.14,.66,t)+.73*ease(.66,1.71,t);
// Draw the tongue clear of the lapel before pressing it home. The
// webbing, clasp and hand follow the same distance off the chest.
const pullClear=f=>.084*ease(0,.27,f)*(1-ease(.53,.98,f));
// The slot sits below the padded armrest. Raise the receiver on a
// short stalk so the knuckles clear the console as the tongue seats.
function receiver(point,f){
  const k=ease(.8,1,f);
  point.x-=.023*k;point.y+=.052*k;
}
export function bucklePose(p,t,internal,wrapChest=false){
  const lift=ease(0,.61,t)*(1-ease(1.78,BUCKLE_TIME,t));
  if(!lift)return;
  const draw=ease(.66,1.71,t);
  const reach=Math.max(.27,claspTime(t));
  const tip=shoulder.getPoint(reach);
  if(wrapChest){tip.z-=pullClear(reach);receiver(tip,reach);}
  const grip=wrapChest?v(-.93+.83*draw,.22-1.14*draw,.11-.069*Math.sin(Math.PI*draw)).normalize():
    v(-.86+.97*draw,-.07-.78*draw,.57).normalize();
  const edge=wrapChest?v(.16+.7*draw,-.97+.7*draw,.01):v(.22+.66*draw,-.96+.78*draw,-.11);
  const hand=p.right;
  if(wrapChest){
    // Centre the metal tab inside the crook of the index finger. Place
    // the knuckles *outside* it and let the elbow lead the draw so the
    // wrist does not fold back on itself as it crosses the lapel.
    const palm=v().crossVectors(grip,edge).normalize();
    edge.crossVectors(palm,grip);
    tip.addScaledVector(grip,-.088).addScaledVector(edge,.022).addScaledVector(palm,-.036);
  }else{
    const press=ease(1.3,1.63,t);
    tip.x-=.007*press;tip.y+=.013*press;
    tip.addScaledVector(grip,-.098);
  }
  hand.wrist.lerp(internal(tip),lift);
  hand.reach.lerp(grip,lift);
  hand.edge.lerp(edge,lift);
  hand.elbow.lerp(wrapChest?v(.72,-.25,-1.16):v(1,-.81,-.89),lift);
  hand.curl=MathUtils.lerp(hand.curl,wrapChest ? .87 : .52,lift);
  // In the right-hand bind a negative roll opposes the thumb.
  hand.drape=MathUtils.lerp(hand.drape,wrapChest ? -.68 : 0,lift);
  p.twist+=.12*lift*(1-draw);p.pitch-=.19*lift;
}

export function seatbelt(cabin,wrapChest=false){
  const positions=[],colors=[],indices=[];
  const widths=[-1,-.88,-.81,.81,.88,1];
  const cells=[.035,.126,.078,.078,.126,.035];
  const runs=[{count:24,top:true},{count:12,top:false}];
  for(const run of runs){
    for(let i=0;i<=run.count;i++)for(let j=0;j<widths.length;j++){
      const n=positions.length/3,c=cells[j];
      positions.push(0,0,0);colors.push(c,c*.97,c*.92);
      if(i&&j)indices.push(n-7,n-6,n-1,n-1,n-6,n);
    }
  }
  const tapeEnd=positions.length/3;
  for(let fixed=wrapChest?1:0;fixed>=0;fixed--){
    const start=positions.length/3;
    for(let i=0;i<8;i++){
      if(fixed){
        const top=i&2;
        positions.push((top?-.104:-.072)+(i&1?.011:-.011),top?.645:.586,
          top?(i&4?-.011:-.021):(i&4?-.014:-.061));
        colors.push(top?.27:.043,.044,.032);
      }else{
        positions.push(0,0,0);colors.push(.16,.154,.14);
      }
    }
    for(const i of [0,1,3,3,2,0,4,6,7,7,5,4,0,4,5,5,1,0,2,3,7,7,6,2,0,2,6,6,4,0,1,5,7,7,3,1])indices.push(start+i);
  }
  const geometry=new BufferGeometry(),position=new Float32BufferAttribute(positions,3);
  geometry.setAttribute('position',position);geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.89,side:DoubleSide});
  const mesh=new Mesh(geometry,material);
  mesh.name='Nearside lap and shoulder belt';mesh.receiveShadow=true;
  geometry.boundingSphere=new Sphere(v(-.42,.89,.08),.69);
  configureLocalView(mesh);cabin.add(mesh);
  const tangent=v(),width=v(),pt=v(),previous=v(),next=v(),tip=v(),p=v();
  let last=-1;
  function update(t){
    const f=claspTime(t);
    mesh.visible=f>.006;
    if(!mesh.visible||last===f)return;
    last=f;shoulder.getPoint(f,tip);
    const lift=wrapChest?pullClear(f):0;
    tip.z-=lift;
    if(wrapChest)receiver(tip,f);
    let index=0;
    for(const run of runs){
      const path=(u,target)=>{
        if(run.top){
          shoulder.getPoint(u*f,target);
          if(wrapChest)receiver(target,u*f);
          target.z-=lift*u;
          return target;
        }
        lap.getPoint(u,target);
        if(wrapChest)receiver(target,u);
        p.lerpVectors(lap.points[0],tip,u);
        p.z-=Math.sin(u*Math.PI)*.14*ease(.08,.3,f);
        target.lerp(p,1-ease(.48,1,f));
        // Keep the end of the lap tape attached to the sliding tongue.
        if(wrapChest)target.lerp(tip,ease(.89,1,u)*(1-ease(.95,1,f)));
        return target;
      };
      for(let i=0;i<=run.count;i++){
        const u=i/run.count;
        path(u,pt);
        path(Math.max(0,u-.001),previous);path(Math.min(1,u+.001),next);
        tangent.subVectors(next,previous).normalize();
        const along=u*f,cross=run.top?ease(.02,.35,along):0;
        // Roll the tape over the V6 coat's lapel and flatten it again
        // before the tongue. Its centreline still meets the fitted grip.
        const roll=run.top&&wrapChest?ease(.3,.48,along)*(1-ease(.65,.84,along)):0;
        width.set(-.8*cross,-1+.41*cross,.03-.36*roll);
        width.addScaledVector(tangent,-width.dot(tangent)).normalize();
        for(const j of widths){
          p.copy(pt).addScaledVector(width,.022*j);
          position.setXYZ(index++,p.x,p.y,p.z);
        }
      }
    }
    index=tapeEnd+(wrapChest?8:0);
    for(let n=0;n<8;n++)position.setXYZ(index++,tip.x+(n&1?.011:-.011),
      tip.y+(n&2?.018:-.018),tip.z+(n&4?.025:-.025));
    position.needsUpdate=true;geometry.computeVertexNormals();
  }
  update(0);
  return {update,fade(alpha){if(!material.alphaHash){material.alphaHash=true;material.needsUpdate=true;}material.opacity=alpha;},dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}

function softMap(breath){
  const size=64,rgba=new Uint8Array(4*size*size);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size-.5,y=j/size-.5;
    const grain=breath?.81+.075*Math.sin(i*17+j*2)+.065*Math.sin(i/3+j*.8)+.05*Math.sin(j*5):1;
    const falloff=Math.max(0,1-4*(x*x+y*y));
    rgba.set([255,255,255,255*grain*falloff**(breath?1.65:3.8)],4*(i+j*size));
  }
  const map=new DataTexture(rgba,size,size);map.magFilter=map.minFilter=LinearFilter;map.needsUpdate=true;
  return map;
}

// The warm mark is already present during the ride. Use the actual four
// window facets so it stays on the glass in mirrors and from the shoulder.
export function breathMark(cabin){
  const source=cabin.getObjectByName('Weather_Glass')?.geometry;
  if(source?.index?.count!==78*3)return null;
  const xyz=[],uv=[],a=source.attributes.position;
  for(let i=70*3;i<74*3;i++){
    const j=source.index.getX(i),x=a.getX(j),y=a.getY(j),z=a.getZ(j);
    xyz.push(x+.002,y,z);uv.push(.5+(z+.11)/.475,.5+(y-1.12)/.281);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  const map=softMap(true);
  const material=new MeshBasicMaterial({color:0xbec9ca,map,transparent:true,opacity:0,
    side:DoubleSide,depthWrite:false,forceSinglePass:true});
  const film=new Mesh(geometry,material);
  film.name='Warm breath on nearside glass';film.renderOrder=3;
  configureLocalView(film);cabin.add(film);
  return {update(amount){material.opacity=.103*amount;film.visible=amount>.01;},
    dispose(){film.removeFromParent();map.dispose();geometry.dispose();material.dispose();}};
}

// The ankle survey is already in the actor's metre frame. Cache footsteps
// until the foot really moves, especially during a roadside wait.
export function footContacts(scene,world,rig){
  const plane=new PlaneGeometry(.44,.62);plane.rotateX(-Math.PI/2);
  const map=softMap(false);
  const patches=['L','R'].map(key=>{
    const foot=rig.bones[key+'_Foot'].node;
    const mesh=new Mesh(plane,new MeshBasicMaterial({color:0x000000,map,transparent:true,depthWrite:false}));
    mesh.name='Wet sole contact';mesh.visible=false;mesh.renderOrder=2;scene.add(mesh);
    return {foot,mesh,point:v()};
  });
  return {
    update(enabled){
      for(const {foot,mesh,point} of patches){
        mesh.visible=enabled;
        if(!enabled)continue;
        foot.getWorldPosition(point);
        const {x,z}=point;
        if(Math.abs(mesh.position.x-x)+Math.abs(mesh.position.z-z)>.02){
          const ground=world.groundHeightAt(x,z);
          const road=world.driveSurfaceAt?.(x,z,ground+.45);
          mesh.position.set(x,Math.max(ground+.02,road?.surfaceY??ground)+.009,z);
        }
        mesh.material.opacity=.64*(1-ease(.096,.246,point.y-mesh.position.y));
      }
    },
    dispose(){for(const {mesh} of patches){mesh.removeFromParent();mesh.material.dispose();}map.dispose();plane.dispose();}
  };
}
