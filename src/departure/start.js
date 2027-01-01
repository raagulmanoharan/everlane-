import * as T from 'three';
import {preloadVehiclePhysics} from '../vehicle-jolt.js';
import {createVehiclePose,driveSeconds} from '../vehicle-pose.js';
import {createDrivingAudio} from '../drive-audio.js';
import {createGameUI} from '../game-ui.js';
import {readyAt} from '../ignition.js';
import {driveGuard} from '../entry-device.js';
import {loadView,createView} from './view.js';
import {roadMesh,startCar} from './physics.js';
import {createFrameQueue,webGLFences} from '../render/frame-queue.js';
import {publishBlock} from './session.js';

async function loadBlock(){
 const r=await fetch(new URL('../../assets/alder-block.gz',import.meta.url));
 if(!r.ok)throw Error('Street survey unavailable');
 const bytes=await r.arrayBuffer();
 if(new Uint8Array(bytes)[0]!==31)return JSON.parse(new TextDecoder().decode(bytes));
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
const mapping={KeyW:'gas',ArrowUp:'gas',KeyS:'reverse',ArrowDown:'reverse',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyX:'reverse',Space:'handbrake',KeyB:'brake',KeyH:'horn'};
const weather={wetness:.62,wind:.26,weatherAmount:.26,cloudCover:.9,daylight:.6,mist:.66,elapsed:13158};
export async function openBlock(mobile){
 const [block,meta,assets,touchModule]=await Promise.all([loadBlock(),fetch('/assets/uploaded-car-surfaces.json').then(r=>r.json()),
  loadView(),mobile&&import('../touch-drive.js'),preloadVehiclePhysics()]);
 const road=roadMesh(block.cells);
 let view,car;
 try{
  car=await startCar(block,meta,road);
  view=createView(block,road,meta,assets,mobile);
  await view.prepare();
  const poses=createVehiclePose(car);
  const canvas=view.renderer.domElement;
  canvas.tabIndex=-1;
  canvas.style.cssText='position:absolute;inset:0;pointer-events:none';
  view.draw(poses.sample(),0,false);
  const gl=view.renderer.getContext();
  const queue=createFrameQueue(webGLFences(gl));
  queue.submitted();
  const deadline=performance.now()+15000;
  while(queue.state.pending){
   if(gl.isContextLost()||performance.now()>deadline)throw Error('Street renderer unavailable');
   await new Promise(resolve=>setTimeout(resolve,8));
   queue.available(performance.now());
   if(queue.state.failed)throw Error(queue.state.failed);
  }
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Street renderer failed');
  document.getElementById('game').append(canvas);
  const ui=createGameUI(),audio=createDrivingAudio({seed:block.seed,recordingBank:'touring'});
  const events=new AbortController(),keys=new Set(),park=new Set(['brake']);
  const mapPanel=document.querySelector('[data-menu-panel="map"]');
  const note=document.createElement('p');note.textContent='Loading the county map…';mapPanel.append(note);
  const session={ui,car,keys,audio,active:true,started:false,playing:false,frames:0,blocked:()=>!session.playing,
   action:name=>ui.open('pause',name==='map'?'map':'settings')};
  const touch=mobile?touchModule.createTouchDrive({app:document.getElementById('app'),blocked:()=>session.blocked(),action:name=>session.action(name)}):null;
  session.touch=touch;
  function listen(obj,type,fn){obj.addEventListener(type,fn,{signal:events.signal});}
  listen(window,'resize',view.resize);
  listen(window,'keydown',e=>{
   if(ui.key(e))return;
   if(e.code==='Escape'||e.code==='KeyM'){if(ui.active)ui.resume();else ui.open('pause',e.code==='KeyM'?'map':'controls');return;}
   if(mapping[e.code]&&session.playing){e.preventDefault();keys.add(mapping[e.code]);}
  });
  listen(window,'keyup',e=>keys.delete(mapping[e.code]));
  listen(window,'blur',()=>keys.clear());
  listen(document,'visibilitychange',()=>{keys.clear();if(document.hidden&&session.playing)ui.open('pause','controls');});
  listen(document.getElementById('menu-toggle'),'click',()=>ui.open('pause','controls'));
  let last=0,paint=0,acc=0,raf;
  ui.connect({journey:{free:true,openRoad:true},onPause(){session.playing=false;keys.clear();touch?.refresh();if(session.started)audio.pause();},
   onSetting(){audio.setVolume(ui.settings.sound/100);},
   onResume(){
    audio.unlock();
    if(!session.started){audio.startEngine();driveGuard.start();}
    session.started=session.playing=true;paint=last=performance.now();touch?.refresh();
   }});
  function frame(now){
   raf=requestAnimationFrame(frame);
   if(!session.playing||document.hidden)return;
   const ms=Math.max(0,now-last);last=now;
   const dt=driveSeconds(ms*.001);
   touch?.refresh();
   const input=touch?touch.sample(keys):keys;
   session.pedal=input.has('gas')||input.has('reverse');
   const p=car.body.translation(),dx=p.x-block.start.x,dz=p.z-block.start.z;
   const boundary=dx>805||dx< -140||Math.abs(dz)>95;
   acc+=dt;
   const steps=Math.floor(acc*60);
   poses.step(1/60,boundary||audio.ignitionTime()<readyAt?park:input,steps);
   acc-=steps/60;
   const pose=poses.sample(acc*60),speed=Math.abs(car.speed());
   touch?.meters(speed,steps);
   if(!queue.available(now))return;
   const delta=Math.max(0,now-paint);paint=now;
   view.advance(p.x,2);
   view.draw(pose,Math.min(.2,delta*.001),input.has('brake'));
   queue.submitted();
   ui.recordFrame(delta);
   const contact={...car.contacts.state,speed,verticalSpeed:car.body.linvel().y,impacts:car.contacts.drain(),wheels:car.wheelAudio().map(w=>({...w,surface:'asphalt'}))};
   audio.update(speed*3.6,Math.min(.2,delta*.001),weather,car.drivetrain.state,{position:pose.position,forward:new T.Vector3(0,0,-1).applyQuaternion(pose.rotation),cockpit:false,contact,emitters:[],canopy:0,shelter:0});
   audio.setHorn(input.has('horn'));
   session.frames++;
  }
  // Avoid dispatching a cold county GPU pass in the middle of an
  // acceleration on the first straight. Always leave ample road to load.
  session.waitForGap=async()=>{
   while(session.playing){
    const p=car.body.translation(),dx=p.x-block.start.x;
    if(dx>300||dx< -30||Math.abs(p.z-block.start.z)>28)break;
    if(Math.abs(car.speed())<.45&&!session.pedal)break;
    await new Promise(resolve=>setTimeout(resolve,100));
   }
  };
  session.stop=()=>{
   session.active=false;cancelAnimationFrame(raf);events.abort();
   note.remove();queue.dispose();view.dispose();publishBlock(null);
   view=null;session.api=session.stop=session.waitForGap=null;
  };
  session.api={snapshot(){
   const p=car.body.translation();
   return {frames:session.frames,position:[p.x,p.y,p.z],speed:Math.abs(car.speed())*3.6,renderProfile:mobile?'mobile':'desktop',
    chunks:1,stage:'alder',drivetrain:car.drivetrain.state,render:{drawCalls:view.renderer.info.render.calls,triangles:view.renderer.info.render.triangles}};
  }};
  publishBlock(session);window.__everwild=session.api;
  ui.ready();raf=requestAnimationFrame(frame);
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  return session;
 }catch(e){view?.dispose();car?.sim.free();throw e;}
}
