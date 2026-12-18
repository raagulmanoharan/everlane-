// This camera choreography exists only for the offline film. No gameplay
// controller reads it. All body, facial and cloth animation uses the real rig.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createDriver} from '../../src/driver.js';
import {createPerformance} from '../../src/passenger-performance.js';
import {frontDoor} from '../../src/homecoming-door.js';
import {bindCharacter} from '../../src/narrative/character.js';
import {bucklePose,seatbelt,breathMark} from '../../src/narrative/passenger-cabin.js';
import {applyWindowPose,windowOffset,faceDriver,signalDriver,driverLook} from '../../src/narrative/passenger-encounter.js';
import {coast,glass,fittings} from './review-coast.js';

const v=(...a)=>new T.Vector3(...a),{sin,cos}=Math,{clamp,lerp}=T.MathUtils;
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const arch=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
const lines=[['B03',8.6,12.7],['B05',20.4,22.55],['B07',48.2,51.8],['B08a',55,57.25],['B08b',59.4,63.6],
  ['B09a',72.2,78.6],['B09b',79,83.7],['B10',85.4,87.6]];
function speech(now,envelopes){
  const take=lines.find(([,start,end])=>now>=start&&now<end);
  if(!take)return 0;
  const [id,start]=take,a=envelopes?.[id];
  if(!a)return .51+.14*sin(now*24);
  const i=clamp((now-start)/.03-.5,0,a.length-1),j=Math.floor(i);
  return lerp(a[j],a[Math.min(a.length-1,j+1)],i-j);
}
function distance(t){
  if(t<5.68)return -2.08*(5.68-t)**1.73;
  const n=clamp((t-23)/7,0,1);
  return 11.4*(7*(n**3-.5*n**4)+Math.max(0,t-30));
}
function photograph(camera,eye,time,speed,steer){
  const t=time,glance=(...args)=>arch(...args,t);
  // Head turns along a single unbroken take. The glances become smaller
  // when looking out over the photographer's hands and the empty seat.
  const approach=glance(.7,4.1,4.55,5.65),bend=glance(4.1,5.8,22.94,24.26);
  const down=glance(14,15.85,18.6,20.1),lap=glance(47.94,48.96,50,51.7);
  const close=glance(8.05,9.1,12.5,13.8),talk=glance(54.4,55.7,63.89,65.25);
  const final=glance(78.62,80.2,92.08,93.57),end=ease(97.14,98.85,t);
  const side=bend+glance(47.2,48.71,51.96,53.16)+talk+glance(72.18,73.51,76.65,77.93)+final+end;
  const horizon=glance(31.7,33.3,35.6,37.42)+glance(42.6,43.93,44.96,46.37);
  const question=glance(83.5,85.9,89.12,91.4);
  const bob=.0022*speed*sin(9.46*t)+.0018*speed*sin(14.4*t);
  const yaw=1.624*side+.167*close-.118*lap-.087*down+.48*horizon+.344*approach+
    .015*sin(.91*t)+.013*sin(.37*t)+.038*steer*(1-side)+.156*question;
  const duck=glance(4.84,5.77,7.67,8.68)+.72*glance(12.31,13.34,14.28,15.82);
  const pitch=-.231-.074*side+.158*duck+.145*close+.043*horizon+.062*approach-.154*down-.23*lap+
    .125*question+.014*cos(.914*t)+.007*sin(.71*t)+bob;
  camera.position.copy(eye);
  camera.position.x-=.104*side+.057*close+.022*lap+.006*sin(.68*t);
  camera.position.y+=.006*sin(t*1.2)-.039*close-.012*down-.156*duck+bob;
  camera.position.z-=.09*side+.009*cos(.79*t);
  camera.rotation.set(pitch,yaw,.007*sin(t*.65)+.013*steer+bob*.42,'YXZ');
  camera.fov=62.5+5*side-19*close-8*talk-15*question+.52*sin(t*.63)-5.5*approach;
  camera.updateProjectionMatrix();
}
export async function rehearse({width,fps,envelopes,aa}){
  const renderer=new T.WebGLRenderer({antialias:aa,preserveDrawingBuffer:true});
  renderer.setSize(width,width*9/16,false);document.body.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(62,16/9,.048,2800);
  const scene=new T.Scene(),cabin=new T.Group(),gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  scene.add(cabin);
  const load=file=>gltf.loadAsync('/assets/'+file+'.glb');
  const [actor,car,driverAsset,meta,road]=await Promise.all([
    load('narrative/people/photographer'),load('uploaded-car'),load('anonymous-driver/model'),
    fetch('/assets/uploaded-car-surfaces.json').then(r=>r.json()),coast(scene)
  ]);
  const glazing=glass();
  const pivots=[...meta.wipers,{...meta.steering,node:'Authored_Steering'}].map(def=>{
    const group=new T.Group();group.position.fromArray(def.pivot);cabin.add(group);
    return {name:def.node,axis:v(...def.axis),group};
  });
  car.scene.updateMatrixWorld();
  car.scene.traverse(o=>{
    if(!o.isMesh||o.name.startsWith('Wheel_'))return;
    const geo=o.geometry.clone(),pane=o.name==='Weather_Glass';
    for(const key of ['position','normal']){
      const a=geo.attributes[key],arr=[];
      for(let i=0;i<a.count;i++)arr.push(a.getX(i),a.getY(i),a.getZ(i));
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,3));
    }
    geo.applyMatrix4(o.matrixWorld);
    const material=pane?glazing.material:new T.MeshBasicMaterial({map:o.material.map,side:o.material.side});
    if(!pane){
      const colors=[],p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const normal=geo.attributes.normal;
        const exterior=Math.max(ease(.74,.955,Math.abs(x)),ease(.75,1.08,-z));
        const ambient=(.088+.29*ease(.53,1.1,y))*(1-.57*ease(1.17,1.35,y));
        const lambert=.139+.412*Math.max(.02,.78*normal.getY(i)-.62*normal.getZ(i))+.152*Math.max(.02,.93*normal.getX(i)-.4*normal.getZ(i));
        const c=lerp(ambient*1.89,.875,exterior)*lambert;
        colors.push(.954*c,.987*c,c);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      material.vertexColors=true;

    }
    const m=new T.Mesh(geo,material);m.name=o.name;
    const pivot=pivots.find(h=>h.name===o.name);
    if(pivot){m.position.copy(pivot.group.position).negate();pivot.group.add(m);}
    else cabin.add(m);
  });
  const driver=await createDriver({cabin,camera,steering:meta.steering,asset:driverAsset});
  const mirrors=fittings(cabin,meta),door=frontDoor(cabin,mirrors.left),belt=seatbelt(cabin),trace=breathMark(cabin);
  const {man,pose,update}=bindCharacter('photographer',actor);
  const hemi=new T.HemisphereLight(0xe1eeff,0x99897d,1.54);
  const key=new T.DirectionalLight(0xffdfce,1.14);key.position.set(-3.4,4.7,-6.7);
  const fill=new T.DirectionalLight(0xfbeadd,.59);fill.position.set(3,1.4,-2);
  scene.add(man,key,hemi,fill);
  let fold=0,eyeContact=0,down=0;
  const play=createPerformance(man,{warmHands:false,windowOffset,hailDuration:3.64,askUntil:4.38,
    pose(p,ctx){
      fold=ctx.ask;applyWindowPose(p,fold);signalDriver(p,ctx.hail);pose(p,ctx);
      if(ctx.phase!=='riding')return;
      bucklePose(p,ctx.t,ctx.internal);faceDriver(p,eyeContact);
      p.pitch-=.305*down;p.right.drape+=.12*down;
    }});
  const origin={point:v(-2.63,.038,.22),heading:-2.63};
  const walk=play.plan(origin.point.clone(),origin.heading);
  cabin.traverse(o=>{if(o.isMesh&&o.name!=='Weather_Glass')o.renderOrder=-6;});
  man.traverse(o=>{if(o.isMesh)o.renderOrder=-4;});
  driver.root.traverse(o=>{if(o.isMesh)o.material=new T.MeshLambertMaterial({color:o.material.color,map:o.material.map});});
  const previous=performance.now();
  console.log('rig ready',walk,driver.eye.toArray().join(','));
  let last=-1;
  function advance(frame){
    const now=frame/fps,s=distance(now),speed=clamp((distance(now+.01)-s)/.114,0,1);
    const step=(now-6.08)*walk/2.41,enter=now-12.9,riding=enter-5.95;
    const [phase,t]=step<0?['waiting',now]:enter<0?['approach',step<walk?step:walk+now-8.49]:
      riding<0?['entry',enter]:['riding',riding];
    const pulse=(...args)=>arch(...args,now);
    eyeContact=pulse(85.1,85.94,88.2,89.73);
    down=pulse(47.84,48.92,50.55,51.91)+pulse(54.12,55.17,56.94,58.88)*.67+
      pulse(61.13,62.3,63.75,65.1)*.62;
    const smile=.87*pulse(54.48,55.54,57.61,59.42)+.76*pulse(60.14,62.82,64.43,66.52);
    const look=phase==='waiting'?clamp(Math.atan2(2.6,Math.max(-s,.01))-.51,-.72,.72):
      phase==='riding'?lerp(lerp(.35+.17*cos(t*.39)+.092*sin(t*.74),-.03,down),driverLook,eyeContact):0;
    const voice=speech(now,envelopes);
    origin.point.z=.22+s*(phase==='waiting');
    const angle=play.update(1/fps,phase,t-.318*pulse(9.73,11.88,12.48,12.89),{origin,wave:now>=1.69?1:0,look,voice,
      steer:.12*sin(now*.62)*speed,braking:.24*pulse(1.4,2,4.7,5.7)});
    door.set(angle);belt.update(Math.max(0,riding));trace?.update(ease(25,46,now)*(1-ease(99,129,now)));
    update(1/fps,{phase,t,ask:fold,distance:1,smile});
    man.visible=now<96.1;
    if(!man.visible)cabin.getObjectByName('Nearside lap and shoulder belt').visible=false;
    const steer=road(now,s,speed,man);
    driver.update(steer,1/fps);pivots[2].group.quaternion.setFromAxisAngle(pivots[2].axis,steer);
    const wiper=glazing.tick(now);
    for(let i=0;i<2;i++)pivots[i].group.quaternion.setFromAxisAngle(pivots[i].axis,-wiper);
    photograph(camera,driver.eye,now,speed,steer);
    mirrors.update(s,camera.rotation.y);


  }
  return frame=>{
    while(last<frame)advance(++last);
    renderer.render(scene,camera);
    const url=renderer.domElement.toDataURL('image/jpeg',.967);
    if(frame===0)console.log(JSON.stringify(renderer.info.render),'startup ms',Math.round(performance.now()-previous));
    return url.split(',')[1];
  };
}
