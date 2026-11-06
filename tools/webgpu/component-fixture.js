// Known geometry and grayscale ramp: shader regression evidence, not gameplay.
import * as THREE from 'three/webgpu';
import {texture,vec4} from 'three/tsl';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {WetReflectionPass} from '/src/wet-reflections.js';
import {reflectionStage as rejectFirst} from '/src/render/reflection-stage.js?__gate=reject-first';
import {reflectionStage as rejectAll} from '/src/render/reflection-stage.js?__gate=reject-all';
import {gradeStage} from '/src/render/grade-stage.js';
import {gradeUniforms} from '/src/render/optics-uniforms.js';
import {TextureStage} from '/src/render/stage.js';
let lossNotifications=0;
const renderer=await createGameRenderer({width:800,height:500,onLost:()=>lossNotifications++});
renderer.toneMapping=THREE.NoToneMapping;document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(.05,.08,.12);
const camera=new THREE.PerspectiveCamera(55,1.6,.05,200);camera.position.set(0,3.8,13);camera.lookAt(0,1,-15);camera.updateMatrixWorld();
const floor=new THREE.Mesh(new THREE.PlaneGeometry(16.2,100),new THREE.MeshBasicNodeMaterial({color:0x20282a}));floor.rotation.x=-Math.PI/2;scene.add(floor);
const wall=new THREE.Mesh(new THREE.BoxGeometry(12,9,.5),new THREE.MeshBasicNodeMaterial({color:0xcc5522}));wall.position.set(0,4.5,-13);scene.add(wall);
const target=new THREE.RenderTarget(800,500,{type:THREE.HalfFloatType});target.depthTexture=new THREE.DepthTexture(800,500,THREE.FloatType);
const world={roadCenter:()=>0,roadHeight:()=>-.055,roadHalfWidth:()=>8.1};
const owned=[floor.geometry,floor.material,wall.geometry,wall.material,target];
function check(condition,message){if(!condition)throw Error(message);}
window.__materials={async components(){
 const timing=renderer.userData.runtime.timing;timing.enabled=true;timing.begin();
 renderer.setRenderTarget(target);renderer.render(scene,camera);
 const results={},debug={};
 for(const [name,variant]of [['normal',null],['first-rejected',rejectFirst],['all-rejected',rejectAll]]){
  const pass=new WetReflectionPass(camera,{depthTexture:target.depthTexture,colorTexture:target.texture});
  if(variant)pass.material.fragmentNode=variant(pass.material.uniforms);
  pass.setSource(world);pass.setSize(800,500);pass.update({wetness:1,snowBlend:0},{density:0});pass.render(renderer,null,target);
  const data=await renderer.readRenderTargetPixelsAsync(pass.target,0,0,pass.target.width,pass.target.height);
  let visible=0,alpha=0,red=0,max=0;
  for(let i=0;i<data.length;i+=4){const a=THREE.DataUtils.fromHalfFloat(data[i+3]);alpha+=a;max=Math.max(max,a);if(a>.005){visible++;if(THREE.DataUtils.fromHalfFloat(data[i])>THREE.DataUtils.fromHalfFloat(data[i+2])*2)red++;}}
  results[name]={visible,red,alpha,max,resolution:[pass.target.width,pass.target.height],steps:pass.state.steps};
  const sample=texture(pass.target.texture),m=Object.assign(new THREE.NodeMaterial(),{toneMapped:false,depthTest:false,depthWrite:false});m.fragmentNode=vec4(sample.rgb.mul(sample.a).mul(4),1);
  renderer.setRenderTarget(null);new THREE.QuadMesh(m).render(renderer);debug[name]=await renderer.userData.runtime.capture();m.dispose();pass.dispose();
 }
 const ramp=new Float32Array(1024);for(let i=0;i<256;i++)ramp.set([i/255,i/255,i/255,1],i*4);
 const tex=new THREE.DataTexture(ramp,256,1,THREE.RGBAFormat,THREE.FloatType);tex.needsUpdate=true;
 const u=gradeUniforms();u.tDiffuse.value=tex;for(const [key,value]of Object.entries({contrast:1.155,saturation:1,exposure:1,mood:0,warmth:0}))u[key].value=value;
 const stage=new TextureStage('Native grade ramp',gradeStage(u));stage.target.texture.type=THREE.FloatType;stage.setSize(256,1);stage.render(renderer);
 const graded=await renderer.readRenderTargetPixelsAsync(stage.target,0,0,256,1);
 let monotonic=true,neutral=true;for(let i=1;i<256;i++){monotonic&&=graded[i*4]>=graded[(i-1)*4];neutral&&=Math.abs(graded[i*4]-graded[i*4+1])<1e-6&&Math.abs(graded[i*4]-graded[i*4+2])<1e-6;}
 results.grade={monotonic,neutral,black:graded[0],toe:graded[4],inputToe:1/255,middle:graded[128],inputMiddle:32/255};
 stage.dispose();tex.dispose();renderer.setRenderTarget(null);renderer.render(scene,camera);timing.end();
 // Diagnostic only: the normal game frame never awaits its timing readback.
 await renderer.backend.device.queue.onSubmittedWorkDone();
 for(let n=0;n<200&&timing.state.pending;n++)await new Promise(r=>setTimeout(r,10));
 results.timing=timing.state;
 check(monotonic&&neutral,'Native grade must remain monotonic and neutral');check(Math.abs(results.grade.black)<1e-6,'Native grade must retain black');check(results.grade.middle<results.grade.inputMiddle,'Native grade must add midtone contrast');
 check(results.normal.red>0,'Known red wall must reflect in wet ground');check(results['first-rejected'].red>0,'A rejected first intersection must permit a later wall hit');check(results['all-rejected'].visible===0,'Rejected intersections cannot contribute');
 if(results.timing.available)check(results.timing.samples===1&&!results.timing.error&&results.timing.last.total>0,'Native timestamp adapter must resolve a real sample');
 return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),state:results,debug};
},dispose(){for(const resource of owned)resource.dispose();renderer.dispose();}};
window.__materials.lifecycle=async()=>{
 let unavailable=null;
 try{await createGameRenderer({width:1,height:1,navigator:{gpu:undefined}});}catch(error){unavailable={code:error.code,message:error.message};}
 check(unavailable?.code==='WEBGPU_UNAVAILABLE','Unsupported capability must fail explicitly');
 renderer.setRenderTarget(null);renderer.render(scene,camera);const image=await renderer.userData.runtime.capture();
 let callbacks=0;renderer.setAnimationLoop(()=>callbacks++);
 await new Promise(r=>setTimeout(r,80));check(callbacks>0,'Diagnostic animation loop must start');
 renderer.backend.device.destroy();await renderer.backend.device.lost;
 await new Promise(r=>setTimeout(r,80));const stopped=callbacks;
 await new Promise(r=>setTimeout(r,80));
 check(lossNotifications===1&&renderer.userData.runtime.state.lost,'Device loss must reach the owner');
 check(callbacks===stopped,'Device loss must stop the animation loop');
 return {image,renderer:rendererDiagnostics(renderer),state:{kind:'Explicit device loss and capability gate; not gameplay',unavailable,lossNotifications,callbacksAfterLoss:callbacks-stopped}};
};
window.__ready=true;
