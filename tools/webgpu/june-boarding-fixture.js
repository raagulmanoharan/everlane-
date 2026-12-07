// Actual sedan/rig contact diagnostic; not a full-world gameplay capture.
import * as THREE from 'three/webgpu';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createRearPassengerDoor} from '/src/rear-passenger-door.js';
import {createSecondBellFigure} from '/src/second-bell-figure.js';
const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#303a47');
const camera=new THREE.PerspectiveCamera(50,960/540,.04,100);camera.position.set(-4.5,2.1,3.6);camera.lookAt(-.65,1,.6);
scene.add(new THREE.HemisphereLight(0xc4d4ec,0x222720,1.6));const light=new THREE.DirectionalLight(0xb8cee7,1.3);light.position.set(-4,5,2);scene.add(light);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(70,70),new THREE.MeshStandardNodeMaterial({color:0x202627,roughness:.7}));floor.rotation.x=-Math.PI/2;floor.position.y=-.01;scene.add(floor);
const cabin=new THREE.Group();scene.add(cabin);
const asset=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/uploaded-car.glb');asset.scene.updateMatrixWorld(true);
asset.scene.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.clone();for(const key of ['position','normal']){const a=g.getAttribute(key);if(!a)continue;const b=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)b[i*a.itemSize+j]=a.getComponent(i,j);g.setAttribute(key,new THREE.BufferAttribute(b,a.itemSize));}g.applyMatrix4(o.matrixWorld);const m=new THREE.Mesh(g,o.material);m.name=o.name;cabin.add(m);});
const definition=await fetch('/assets/uploaded-car-rear-door.json').then(r=>r.json()),body=cabin.getObjectByName('Vehicle_Body'),originalIndex=Array.from(body.geometry.index.array),door=createRearPassengerDoor(cabin,body,definition);
if(body.geometry.index.count+door.mesh.geometry.index.count!==originalIndex.length)throw Error('Door partition changed triangle budget');
const expected=new Set(definition.triangles),actualFixed=Array.from(body.geometry.index.array),actualDoor=Array.from(door.mesh.geometry.index.array);let fixedOffset=0,doorOffset=0;
for(let i=0;i<originalIndex.length;i+=3){const moving=expected.has(i/3),actual=moving?actualDoor:actualFixed,offset=moving?doorOffset:fixedOffset;for(let j=0;j<3;j++)if(actual[offset+j]!==originalIndex[i+j])throw Error('Original triangle missing/changed');if(moving)doorOffset+=3;else fixedOffset+=3;}
cabin.updateMatrixWorld(true);const vertex=new THREE.Vector3(),closedPoint=new THREE.Vector3();let closedError=0;
for(const index of new Set(actualDoor)){vertex.fromBufferAttribute(body.geometry.attributes.position,index);door.mesh.localToWorld(closedPoint.fromBufferAttribute(door.mesh.geometry.attributes.position,index));closedError=Math.max(closedError,vertex.distanceTo(closedPoint));}
if(closedError>1e-6||door.mesh.material!==body.material)throw Error('Closed sedan appearance changed');
const anchors={figure:{x:-3.4,y:0,z:1.4},bay:{x:0,y:0,z:0}},world={groundHeightAt:()=>0};
const figure=createSecondBellFigure(scene,world,anchors,{cabin,door}),story={riding:false,quiet:false},position=new THREE.Vector3();
figure.update(position,story,.05);for(let i=0;i<1000&&!figure.state.ready&&!figure.state.error;i++)await new Promise(r=>setTimeout(r,20));if(!figure.state.ready)throw Error(figure.state.error||'Load failure');
function advance(seconds){for(let i=0;i<Math.round(seconds*60);i++)figure.update(position,story,1/60);}
advance(1);const target=new THREE.RenderTarget(960,540,{type:THREE.UnsignedByteType,colorSpace:THREE.SRGBColorSpace,depthBuffer:true});
async function capture(name){renderer.setRenderTarget(target);renderer.render(scene,camera);const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,960,540);renderer.setRenderTarget(null);const c=document.createElement('canvas');c.width=960;c.height=540;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),960,540),0,0);return{image:c.toDataURL(),renderer:rendererDiagnostics(renderer),state:{kind:'Production rig and original sedan diagnostic, not gameplay',name,figure:figure.state,door:door.openness,closedDoorVertexError:closedError,originalTrianglesPreserved:true,memory:{...renderer.info.memory}}};}
// Deterministic review playback changes only the diagnostic camera/player
// position. Production clips, crossfades, controller and exit are untouched.
let reviewTime=0,seatedAt=null,departedAt=null,reviewExiting=false;
const reviewEvents=[];
function reviewView(eye,look){camera.position.set(...eye);camera.lookAt(...look);}
window.__materials={
 reviewStart:async()=>{
  figure.setSpeechData(await fetch('/assets/second-bell/voice/mouth-cues.json').then(r=>r.json()));
  position.set(-3.4,0,100);for(let i=0;i<180;i++)figure.update(position,story,1/60);
  reviewView([-1.1,1.5,-1.3],[-3.4,1.08,1.4]);
 },
 reviewFrame:async()=>{
  const dt=1/24;
  if(reviewTime<3)position.set(-3.4,0,100);
  else if(reviewTime<6)position.set(-3.4,0,30);
  else position.set(0,0,0);
  if(reviewTime>=8&&figure.state.boarding.phase==='waiting'){
   reviewView([-4.4,1.85,3.6],[-1.35,.95,.85]);
   if(!figure.beginBoarding(()=>story.riding=true))throw Error('Review boarding refused');
  }
  if(story.riding&&seatedAt===null){
   seatedAt=reviewTime;reviewView([.32,1.12,.07],[-.39,1.02,.9]);
   figure.speak('pickup',()=>Math.max(0,reviewTime-seatedAt-.5));
   reviewEvents.push({name:'pickup voice',time:reviewTime+.5});
  }
  if(seatedAt!==null&&reviewTime-seatedAt>=8&&!reviewExiting){
   figure.stopSpeech();reviewExiting=true;
   reviewView([-4.4,1.85,3.6],[-1.35,.95,.85]);
   if(!figure.beginExit(()=>story.quiet=true))throw Error('Review exit refused');
  }
  figure.update(position,story,dt);reviewTime+=dt;
  const phase=figure.state.boarding.phase;
  const label=phase==='waiting'?figure.state.behaviour.mode:phase;
  if(reviewEvents.at(-1)?.name!==label&&!reviewEvents.some(e=>e.name===label))reviewEvents.push({name:label,time:reviewTime-dt});
  if(phase==='departed'&&departedAt===null)departedAt=reviewTime;
  const result=await capture('Complete current animation review');
  return {...result,review:{time:reviewTime,label,events:reviewEvents,done:departedAt!==null&&reviewTime-departedAt>2}};
 },
 movieStart:()=>{camera.position.set(-5.6,2.25,5.4);camera.lookAt(-1.15,.95,.7);if(!figure.beginBoarding(()=>story.riding=true))throw Error('Boarding refused');},
 movieFrame:async()=>{advance(1/12);return capture('Continuous native WebGPU boarding animation');},
 waiting:()=>capture('Waiting'),
 fold:()=>{if(!figure.beginBoarding(()=>story.riding=true))throw Error('Boarding refused');advance(1.8);return capture('Folding umbrella');},
 walking:()=>{advance(2);return capture('Walking with folded umbrella');},
 handle:()=>{for(let i=0;i<2400&&figure.state.boarding.phase!=='boarding';i++)advance(1/60);advance(.85);return capture('Hand on rear door handle');},
 entry:()=>{advance(2);return capture('Ducking into the rear seat');},
 closing:()=>{advance(4.15);return capture('Closing original rear door');},
 seated:()=>{advance(2.5);if(!story.riding||figure.state.boarding.phase!=='seated'||door.openness!==0)throw Error('Boarding incomplete');return capture('Seated and door latched');},
 passenger:()=>{camera.position.set(.32,1.12,.07);camera.lookAt(-.39,1.02,.9);return capture('Passenger from inside cabin');},
 talking:async()=>{
  const cues=await fetch('/assets/second-bell/voice/mouth-cues.json').then(r=>r.json());figure.setSpeechData(cues);figure.speak('pickup',()=>1.1);advance(.3);
  if(!figure.state.speech||figure.state.facialBones!==5)throw Error('Speech rig not connected');return capture('Offline neural dialogue with Rhubarb facial timing');
 },
 dispose(){figure.dispose();target.dispose();renderer.dispose();}
};window.__ready=true;
