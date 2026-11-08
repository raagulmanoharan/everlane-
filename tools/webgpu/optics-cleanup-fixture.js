// Deterministic pipeline primitives. These are shader regression captures,
// never gameplay screenshots or a hardware frame-rate benchmark.
import * as THREE from 'three/webgpu';
import {createPostProcessing} from '/src/postprocessing.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {installHeightFog,setFogGroundHeight,setFogPlayerPosition,setAtmosphereDaylight,updateHeightFog} from '/src/atmosphere.js';
import {PracticalPointLight,PracticalSpotLight} from '/src/render/practical-lights.js';
import {finderStage} from '/src/render/finder-stage.js';
import {photoFov} from '/src/photo-optics.js';

const width=320,height=240,renderer=await createGameRenderer({width,height,pixelRatio:1});
document.body.append(renderer.domElement);renderer.shadowMap.enabled=false;
const opticsBuilds=[];
renderer.debug.onNodeBuilderCreated=(_builder,object)=>{if(object.material?.name==='Motion and optical composition')opticsBuilds.push(object.material.uuid);};
const scene=new THREE.Scene();scene.background=new THREE.Color('#3b4d5c');scene.fog=new THREE.FogExp2('#53616c',.015);
installHeightFog(scene);setFogGroundHeight(0);setFogPlayerPosition(0,13);setAtmosphereDaylight(.35);updateHeightFog(123);
const camera=new THREE.PerspectiveCamera(55,width/height,.05,200);camera.position.set(0,3.8,13);camera.lookAt(0,1,-15);camera.updateMatrixWorld();
scene.add(new THREE.HemisphereLight(0xb5c8df,0x282b21,1.25));
const sun=new THREE.DirectionalLight(0xdbe6e8,1.5);sun.position.set(-5,7,0);scene.add(sun,sun.target);
const geometry=[],materials=[],lights=[];
const box=(x,y,z,w,h,d,color)=>{const g=new THREE.BoxGeometry(w,h,d),m=new THREE.MeshStandardNodeMaterial({color,roughness:.72});geometry.push(g);materials.push(m);const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o;};
box(0,-.1,-17,16.2,.2,90,0x303b40);
box(0,4.5,-13,12,9,.5,0xb53715);box(-3,1.4,2,2,2.8,2,0x848a7a);box(3,1.4,-2,2,2.8,2,0x586b72);
// Thin foreground depth and a large farther receiver exercise depth-aware
// compositing instead of checking only a uniform full-screen colour.
for(const x of [-2,-1,0,1,2])box(x,1,-6,.055,2,.055,0x182428);
box(0,1.7,-6,5,.055,.055,0x182428);
for(const [x,color,intensity]of [[-2,0xff4925,170],[2,0xffc28b,170],[0,0xe8c694,90]]){
 const light=new PracticalPointLight(color,intensity,30,2);light.position.set(x,3,-8);scene.add(light);lights.push(light);
}
const headlamps=[-1,1].map(x=>{const light=new PracticalSpotLight(0xffc28b,200,70,.6,.65,2);light.position.set(x,1.2,9);light.target.position.set(x,.1,-22);scene.add(light,light.target);lights.push(light);return light;});
const world={roadCenter:()=>0,roadHeight:()=>-.055,roadHalfWidth:()=>8.1};
const weather={daylight:.35,weatherAmount:.8,wetness:.9,mist:.65,mood:.7,snowBlend:0,elapsed:123};
const post=createPostProcessing(renderer,scene,camera,{width,height,sun});post.setReflectionSource(world);post.setVolumeLights(lights);
post.setHeadlamps(headlamps.map(light=>({origin:light.position,direction:light.target.position.clone().sub(light.position).normalize()})),.65);
post.setVolumeEnabled(true);post.update(0,weather);post.render(0);
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const imageHash=image=>sha(new TextEncoder().encode(image));
const rawHash=async target=>{const data=await renderer.readRenderTargetPixelsAsync(target,0,0,target.width,target.height);return sha(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));};
const check=(ok,message)=>{if(!ok)throw Error(message);};
window.__materials={async opticsCleanup(){
 const cases=[],debug={};let currentPhoto=null;
 async function capture(name,{ao=true,volume=true,photo=null,motion=false,reset=false}={}){
  post.setOcclusion(ao);post.setVolumeEnabled(volume);
  // Updating photo uniforms also resets temporal history. Keep the normal
  // driving history intact between the explicit prime and motion samples.
  if(photo!==currentPhoto){post.setPhoto(photo);currentPhoto=photo;}
  if(reset)post.resetMotion();post.update(motion?1/60:0,weather,{speed:motion?15:0});
  renderer.info.reset();post.render(motion?1/60:0);
  const image=await renderer.userData.runtime.capture();debug[name]=image;
  cases.push({name,imageSha256:await imageHash(image),sceneSha256:await rawHash(post.targets.scene),opticsSha256:await rawHash(post.targets.optics),
   draws:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles,
   ao:post.state.ao,volume:post.state.volumetricFog.enabled,photo:post.state.depthOfField.photo,
   effects:{ao:post.state.softOcclusion.draws,reflection:post.state.wetReflections.draws,volume:post.state.volumetricFog.draws},
   targets:post.state.fullResolutionTargets,lightCapacity:post.state.volumetricFog.lightCapacity,activeLights:post.state.volumetricFog.activeLights});
 }
 await capture('driving',{reset:true});
 await capture('without-ao',{ao:false,reset:true});
 await capture('analytic-air',{volume:false,reset:true});
 await capture('motion-prime',{reset:true});
 camera.position.x=.45;camera.lookAt(.45,1,-15);camera.updateMatrixWorld();
 await capture('motion',{motion:true});
 await capture('motion-off',{reset:true});
 // Finish with photo mode. Rebuilding an already-compiled driving graph after
 // switching this same material back from photo exposes a baseline TSL cache
 // bug, so test the driving graph's temporal path before that first switch.
 const photo={focusDistance:11,focalLength:50,fStop:1.8,frame:{x:0,y:0,width:1,height:1}};
 await capture('photo-print',{photo:{...photo,finder:0},reset:true});
 await capture('photo-finder',{photo:{...photo,finder:1},reset:true});
 const get=name=>cases.find(c=>c.name===name);
 check(get('driving').imageSha256!==get('without-ao').imageSha256,'AO control must exercise a visible contribution');
 check(get('driving').imageSha256!==get('analytic-air').imageSha256,'Volume/analytic control must exercise different optical paths');
 check(get('photo-print').imageSha256!==get('photo-finder').imageSha256,'Finder optics must remain distinct from saved print optics');
 check(get('motion').imageSha256!==get('motion-off').imageSha256,'Reprojection motion must exercise the driving graph');
 check(cases.every(c=>c.targets.color===4&&c.targets.depth===1&&c.lightCapacity===6),'Post targets and bounded light capacity must be retained');
 return {image:debug.driving,renderer:rendererDiagnostics(renderer),state:{kind:'Native fixed-pixel optical composition equivalence; primitive scene, not gameplay/FPS',width,height,cases,controlsVisible:true},debug};
 },async finderOverlay(){
  // Compile the separate hardware overlay too; the photo optics finder option
  // exercises photo-stage.js, while this is the real finder-stage.js graph.
  const uniforms={hardware:{value:post.targets.scene.texture},texel:{value:new THREE.Vector2(1/width,1/height)},focusPoint:{value:new THREE.Vector2(.35,.55)},frame:{value:new THREE.Vector4(.1,.1,.8,.8)}};
  const material=new THREE.NodeMaterial();Object.assign(material,{name:'Diagnostic hardware finder',depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,fragmentNode:finderStage(uniforms)});
  const quad=new THREE.QuadMesh(material);renderer.info.reset();renderer.setRenderTarget(null);quad.render(renderer);
  const image=await renderer.userData.runtime.capture();material.dispose();
  return {image,renderer:rendererDiagnostics(renderer),state:{kind:'Native finder hardware overlay',imageSha256:await imageHash(image),draws:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles}};
 },async opticsTransitions(){
  const cases=[],debug={},targetReferences={...post.targets};
  const settings={focusDistance:4,focalLength:85,fStop:1.4,frame:{x:0,y:0,width:1,height:1}};
  async function capture(name,photo){
   post.setPhoto(photo);post.update(0,weather);renderer.info.reset();post.render(0);
   const image=await renderer.userData.runtime.capture();debug[name]=image;
   cases.push({name,imageSha256:await imageHash(image),sceneSha256:await rawHash(post.targets.scene),opticsSha256:await rawHash(post.targets.optics),draws:renderer.info.render.drawCalls,targets:post.state.fullResolutionTargets,photo:post.state.depthOfField.photo,focusDistance:post.state.depthOfField.focusDistance});
   check(Object.entries(targetReferences).every(([key,target])=>post.targets[key]===target),'Mode changes must retain target ownership');
  }
  await capture('driving-before',null);
  for(let cycle=0;cycle<3;cycle++){
   await capture('finder-near-'+cycle,{...settings,finder:1});
   await capture('finder-far-'+cycle,{...settings,focusDistance:40,finder:1});
   await capture('saved-print-'+cycle,{...settings,finder:0});
   await capture('driving-after-'+cycle,null);
  }
  const get=name=>cases.find(c=>c.name===name),original=get('driving-before');
  for(let cycle=0;cycle<3;cycle++){
   const restored=get('driving-after-'+cycle);
   check(restored.imageSha256===original.imageSha256&&restored.opticsSha256===original.opticsSha256,'Putting down the camera must restore exact driving optics');
   check(get('finder-near-'+cycle).imageSha256!==get('finder-far-'+cycle).imageSha256,'Retained photo material must consume changing focus uniforms');
   check(get('finder-near-'+cycle).imageSha256!==get('saved-print-'+cycle).imageSha256,'Saved prints must omit finder optics');
   for(const mode of ['finder-near','finder-far','saved-print'])check(get(mode+'-'+cycle).imageSha256===get(mode+'-0').imageSha256,'Repeated photo mode must produce deterministic pixels');
  }
  check(opticsBuilds.length===2&&new Set(opticsBuilds).size===2,'Each retained optics material must build exactly once across mode changes');
  return {image:debug['driving-after-2'],renderer:rendererDiagnostics(renderer),state:{kind:'Native repeated camera/save/exit transitions; not game FPS',roundTrips:3,liveFocusUniforms:true,exactDrivingRestored:true,opticsBuilds:opticsBuilds.length,retainedMaterials:2,targetsRetained:true,cases},debug};
 },async opticsPhotoResize(){
  const cases=[],debug={},targetReferences={...post.targets},size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio();
  const cameraState={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,aspect:camera.aspect};
  const settings={focusDistance:4,focalLength:50,fStop:1.4,finder:0,frame:{x:0,y:0,width:1,height:1}};
  async function capture(name,photo){
   post.setPhoto(photo);post.update(0,weather);renderer.info.reset();post.render(0);
   const image=await renderer.userData.runtime.capture();debug[name]=image;
   cases.push({name,width:renderer.domElement.width,height:renderer.domElement.height,imageSha256:await imageHash(image),sceneSha256:await rawHash(post.targets.scene),opticsSha256:await rawHash(post.targets.optics),draws:renderer.info.render.drawCalls,targets:post.state.fullResolutionTargets,effects:{ao:post.state.softOcclusion.draws,reflection:post.state.wetReflections.draws,volume:post.state.volumetricFog.draws}});
   check(Object.entries(targetReferences).every(([key,target])=>post.targets[key]===target),'Photo export resizing must retain target objects');
  }
  await capture('driving-before-resize',null);
  renderer.setPixelRatio(1);renderer.setSize(480,360,false);post.resize(480,360);camera.aspect=4/3;camera.fov=photoFov(settings.focalLength);camera.updateProjectionMatrix();
  await capture('photo-export-near',settings);
  // Use the same native JPEG encoder boundary as photography.capture(). Decode
  // the resulting blob as well, so this checks an actual usable image export.
  const blob=await new Promise((resolve,reject)=>renderer.domElement.toBlob(value=>value?resolve(value):reject(Error('Native photo JPEG encoding failed')),'image/jpeg',.97));
  const bitmap=await createImageBitmap(blob),exported={type:blob.type,bytes:blob.size,width:bitmap.width,height:bitmap.height,sha256:await sha(await blob.arrayBuffer())};bitmap.close();
  check(exported.type==='image/jpeg'&&exported.bytes>100&&exported.width===480&&exported.height===360,'Photo export must decode at the requested sensor size');
  await capture('photo-export-far',{...settings,focusDistance:40});
  camera.position.copy(cameraState.position);camera.quaternion.copy(cameraState.quaternion);camera.fov=cameraState.fov;camera.aspect=cameraState.aspect;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);post.resize(size.x,size.y);
  await capture('driving-after-resize',null);
  const [before,near,far,after]=cases;
  check(before.imageSha256===after.imageSha256&&before.sceneSha256===after.sceneSha256&&before.opticsSha256===after.opticsSha256,'Photo export must restore exact driving pixels after size/camera restoration');
  check(near.imageSha256!==far.imageSha256,'Photo uniforms must remain live at export resolution');
  check(opticsBuilds.length===2&&new Set(opticsBuilds).size===2,'Export/restore must retain the two compiled optics materials');
  check(cases.every(c=>c.draws===before.draws&&c.targets.color===4&&c.targets.depth===1&&c.targets.bytesPerPixel===36&&c.targets.estimatedBytes===c.width*c.height*36&&c.effects.ao===2&&c.effects.reflection===1&&c.effects.volume===2),'Export resizing must preserve draw, effect and target budgets');
  return {image:debug['driving-after-resize'],renderer:rendererDiagnostics(renderer),state:{kind:'Native photo resize/JPEG export/restore; primitives, not game FPS',dimensions:cases.map(c=>[c.width,c.height]),exported,exactDrivingRestored:true,liveFocusUniforms:true,targetObjectsRetained:true,opticsBuilds:opticsBuilds.length,retainedMaterials:2,drawBudgetUnchanged:true,cases},debug};
 },dispose(){post.dispose();for(const g of geometry)g.dispose();for(const m of materials)m.dispose();renderer.dispose();}};
window.__ready=true;
