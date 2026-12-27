// Fixed diagnostic cameras in sedan coordinates. Real cast adapters, clips,
// cabin and gesture controls. Studio light, flat ground and scripted cues
// isolate each performance from county streaming, traffic and weather.
import * as T from 'three';
import {WebGPURenderer} from 'three/webgpu';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {speechEnvelope,trimSlate} from '/src/narrative/sound.js';
import {LINES} from '/src/narrative/v6-lines.js';
import {createBoardingCamera} from '/src/narrative/boarding-shot.js';
import {createDrivingCameras} from '/src/cameras.js';
import {createDriver} from '/src/driver.js';
import {loadCharacter} from '/src/narrative/character.js';
import {createEncounter} from '/src/narrative/passenger-encounter.js';

const renderer=new WebGPURenderer({forceWebGL:true,antialias:true,preserveDrawingBuffer:true});
await renderer.init();
const {scene:cabin}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/uploaded-car.glb');
cabin.getObjectByName('Vehicle_Body').material.side=T.DoubleSide;
cabin.getObjectByName('Weather_Glass').visible=false;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,16/9,.015,90);
scene.background=new T.Color(0x8d9998);
const fill=new T.HemisphereLight(0xf1f6ff,0x9a897c,1.25);
const windowLight=new T.DirectionalLight(0xfff2e7,2.25);
windowLight.position.set(.52,.5,-1.05);
const rim=new T.DirectionalLight(0xcfecff,1.75);
rim.position.set(-1.1,.65,.3);
scene.add(cabin,fill,windowLight,rim);
const poses={
  verge:[[ -1,1.18,-6],[-2, .93,-10],28],
  appeal:[[-1.6,1.36,-7.4],[-2,1.36,-10],27],
  recollect:[[-.085,1.155,-.505],[-.424,1.108,-.018],49],
  listen:[[.235,1.212,-.117],[-.428,1.183,.004],37],
  profile:[[.30,1.22,.015],[-.43,1.14,-.025],31],
  face:[[.12,1.185,-.47],[-.425,1.205,.025],33],
  cabin:[[.29,1.165,-.36],[-.42,.99,-.08],54],
  hands:[[-.04,1.20,-.57],[-.425,.742,-.215],44]
};
let tick,encounter,frame,status,boarding,host,eyes,take,envelope,sound;
export async function setup({id,waiting,phone,handoff,line}){
  sound={fx(){}};
  take=LINES[line];
  if(take){
    const ctx=new OfflineAudioContext(1,1,48000);
    const clip=await ctx.decodeAudioData(await (await fetch(take.file)).arrayBuffer());
    const samples=clip.getChannelData(0);
    trimSlate(samples,clip.sampleRate);
    envelope=speechEnvelope(samples,clip.sampleRate);
  }
  boarding=handoff;
  const site={x:-2,y:0,z:boarding?-1.75:-10,heading:0};
  status={phase:'loading',age:0,id,site};
  const offer={site,id,resume:!waiting&&!boarding,force:true},character=await loadCharacter(id,undefined,phone);
  frame={dt:1/60,active:true,mode:'cockpit',speed:0,grounded:true,position:cabin.position,heading:0,offer};
  encounter=createEncounter({flags:{v6:true},world:{groundHeightAt:()=>0},camera,scene,
    cockpit:{cabin,mirrors:{seesVolume:()=>false}},physics:{vehicle:{setPassengerLoad(){}}},
    sound,character,offer,status,safeDoorPath:()=>true});
  if(offer.resume)encounter.resume();
  if(boarding){
    if(!eyes){
      const {steering}=await (await fetch('/assets/uploaded-car-surfaces.json')).json();
      const driver=await createDriver({cabin,camera,steering});
      driver.root.visible=false;
      eyes=createDrivingCameras(camera,{},{driverEye:driver.eye});
    }
    host=createBoardingCamera({camera,begin:()=>frame.mode,restore:mode=>frame.mode=mode,cut:mode=>frame.mode=mode});
  }
  tick=-1;
}
export function pose(time,view,motion){
  while(tick<Math.round(time*60)){
    const elapsed=++tick/60-(boarding?9.4:0);
    frame.speaking=!boarding&&elapsed>.98&&elapsed<2.43;
    frame.look=boarding?(status.id==='stranger'?'road':'down'):elapsed<.62?'road':elapsed<2.54?'driver':'down';
    frame.pageAge=elapsed-(boarding?.53:2.96);
    const click=boarding?.60:motion?4.13:3.65;
    frame.shutterAge=elapsed<click?-1:elapsed-click;
    frame.passengerLine=frame.speaking?(status.id==='stranger'?'stranger07':'photographer10'):null;
    // Two separate line rehearsals, matching the director's gaze, smile
    // and dry mono speech envelope. Hold before and after each take.
    if(take){
      const offset=elapsed-.5;
      frame.speaking=offset>=0&&offset<take.seconds;
      frame.passengerLine=frame.speaking?take.id:null;
      frame.smile=frame.speaking&&take.id==='photographer05'?1:0;
      frame.look=!frame.speaking?'window':frame.smile?'down':'driver';
      frame.shutterAge=frame.pageAge=-1;
      sound.speechLevel=envelope(offset);
    }
    encounter.update(frame);
    if(boarding){
      const gaze=host.update(status);
      if(frame.mode==='cockpit'){
        eyes.reset();
        eyes.update(frame.dt,cabin,cabin.position,gaze?.yaw??0,gaze?.pitch??-.248);
      }
      host.frame(cabin);
    }
  }
  if(view!=='cut'){
    const [from,to,fov]=poses[view];
    camera.position.set(...from);camera.lookAt(...to);
    camera.fov=fov;camera.near=.015;camera.updateProjectionMatrix();
  }else if(!host.shot)throw Error('Missed boarding shot at '+time);
  const width=motion?640:1024;
  if(renderer.domElement.width!==width)renderer.setSize(width,width*9/16);
  renderer.render(scene,camera);
  if(boarding?!['entry','riding'].includes(status.phase):status.phase!==(frame.offer.resume?'riding':'waiting'))throw Error('Lost pose: '+status.phase);
  return renderer.domElement.toDataURL('image/jpeg',.94);
}
export function dispose(){encounter.dispose();}
