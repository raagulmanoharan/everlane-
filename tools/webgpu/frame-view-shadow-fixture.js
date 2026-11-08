// Native submission and exact-pixel evidence for one current-pose shadow across cockpit and main.
// Diagnostic primitives with the real measured mirror apertures, not gameplay.
import * as THREE from 'three/webgpu';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createCabinMirrors} from '/src/mirrors.js';
import {createNightLighting} from '/src/night-lighting.js';

const renderer=await createGameRenderer({width:640,height:360});
renderer.toneMapping=THREE.NoToneMapping;document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(.08,.11,.15);
const camera=new THREE.PerspectiveCamera(75,640/360,.05,100);
camera.coordinateSystem=renderer.coordinateSystem;camera.position.set(0,2.3,1.8);camera.lookAt(0,1,-.5);
const cabin=new THREE.Group();scene.add(cabin);
const sun=new THREE.DirectionalLight(0xffffff,2);sun.name='Diagnostic county sun';sun.position.set(-4,8,-4);sun.target.position.set(0,0,2);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:40});
sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;scene.add(sun,sun.target,new THREE.HemisphereLight(0x8fa9c2,0x303025,1));
const world={chunks:new Map(),streamRevision:0},night=createNightLighting(scene,world);
// The same fixed twelve-practical/two-headlamp pool, with no extra shadow maps.
for(let i=0;i<2;i++){const lamp=new THREE.SpotLight(0xffe2b5,0,70,.45,.5,2);lamp.name='Diagnostic low beam '+i;lamp.castShadow=false;scene.add(lamp,lamp.target);}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardNodeMaterial({color:0x77786e,roughness:.9}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const block=new THREE.Mesh(new THREE.BoxGeometry(.6,1,.4),new THREE.MeshStandardNodeMaterial({color:0xb65d36,roughness:.6}));block.position.set(-.35,.5,1.6);block.castShadow=true;block.receiveShadow=true;scene.add(block);
const layerOne=new THREE.Mesh(new THREE.BoxGeometry(.35,.8,.3),new THREE.MeshStandardNodeMaterial({color:0x3e556e,roughness:.8}));layerOne.position.set(.9,.4,1.8);layerOne.layers.set(1);layerOne.castShadow=false;layerOne.receiveShadow=true;scene.add(layerOne);
const lod=new THREE.LOD();lod.position.set(2,.5,2);scene.add(lod);
lod.addLevel(new THREE.Mesh(new THREE.BoxGeometry(.5,.5,.5),new THREE.MeshBasicNodeMaterial({color:0x548869})),0);
lod.addLevel(new THREE.Mesh(new THREE.BoxGeometry(.5,.5,.5),new THREE.MeshBasicNodeMaterial({color:0xc49b58})),4);
const batched=new THREE.BatchedMesh(2,48,72,new THREE.MeshBasicNodeMaterial({color:0x5c7899})),batchGeometry=new THREE.BoxGeometry(.3,.7,.3),batchId=batched.addGeometry(batchGeometry);batchGeometry.dispose();
for(const x of [-2,2])batched.setMatrixAt(batched.addInstance(batchId),new THREE.Matrix4().makeTranslation(x,.35,4));scene.add(batched);
const {surfaces}=await(await fetch('/assets/uploaded-car-surfaces.json')).json(),surfacesByName=[],targets=new Map();
function surface(def,geometry,material,offset){
  const u=new THREE.Vector3().fromArray(def.u),v=new THREE.Vector3().fromArray(def.v),normal=new THREE.Vector3().fromArray(def.normal),mesh=new THREE.Mesh(geometry,material);
  mesh.position.fromArray(def.center).addScaledVector(normal,offset);mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,v,normal));cabin.add(mesh);surfacesByName.push(mesh);return {mesh};
}
const mirrors=createCabinMirrors({surfaces,cabin,camera,renderer,scene,mobile:false,surface});mirrors.setMode('cockpit');
const nativeRender=renderer.render.bind(renderer);let attempt=null;
for(const [level,{object}]of lod.levels.entries())object.onBeforeRender=(r,s,view)=>{if(attempt)attempt.lodDraws.push({view:view===camera?'main':'mirror',level});};
const nativeMatrixUpdate=scene.updateMatrixWorld.bind(scene);
scene.updateMatrixWorld=force=>{if(attempt)attempt.matrixUpdates++;return nativeMatrixUpdate(force);};
floor.onBeforeRender=(r,s,view)=>{if(attempt)attempt.floorCallbacks.push(view===camera?'main':'mirror');};
renderer.render=(view,eye)=>{
  if(!attempt||view!==scene)return nativeRender(view,eye);
  if(eye===sun.shadow.camera){attempt.shadowSubmissions++;return nativeRender(view,eye);}
  if(eye===camera){attempt.mainSubmissions++;const result=nativeRender(view,eye);attempt.lodLevels.push({view:'main',level:lod.getCurrentLevel()});return result;}
  const index=attempt.mirrorSubmissions++;targets.set(index,renderer.getRenderTarget());
  if(attempt.injectError&&index===1)throw Error('Injected mirror submission failure');
  if(attempt.lazyFirst&&index===0){
    const priorLayerVisibility=layerOne.visible;floor.visible=block.visible=layerOne.visible=false;
    try{return nativeRender(view,eye);}finally{floor.visible=block.visible=true;layerOne.visible=priorLayerVisibility;}
  }
  const result=nativeRender(view,eye);attempt.lodLevels.push({view:'mirror'+index,level:lod.getCurrentLevel()});return result;
};
const check=(value,message)=>{if(!value)throw Error(message);};
async function hash(values){const digest=await crypto.subtle.digest('SHA-256',values);return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function targetImage(values,width,height){
  const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d'),pixels=ctx.createImageData(width,height);
  for(let i=0;i<values.length;i+=4){for(let j=0;j<3;j++){const linear=Math.max(0,THREE.DataUtils.fromHalfFloat(values[i+j]));pixels.data[i+j]=Math.round(Math.min(1,linear<=.0031308?12.92*linear:1.055*Math.pow(linear,1/2.4)-.055)*255);}pixels.data[i+3]=255;}
  ctx.putImageData(pixels,0,0);const blob=await canvas.convertToBlob();return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
}
async function frame(name,{lazyFirst=false,injectError=false,injectMainError=false,manual=false,explicit=false,shadowOff=false,extraCaster=false,extraHidden=false,matchingLayers=false,mode='cockpit',mainOnly=false,noMirrors=false,lodLayerCaster=false}={}){
  lod.levels[1].distance=lodLayerCaster?8:4;lod.levels[1].object.layers.set(lodLayerCaster?1:0);lod.levels[1].object.castShadow=lodLayerCaster;
  layerOne.castShadow=extraCaster;layerOne.visible=!extraHidden;camera.layers.mask=matchingLayers?3:1;mirrors.setMode(mode);
  sun.shadow.autoUpdate=!manual;sun.shadow.needsUpdate=explicit;
  sun.shadow.intensity=shadowOff?0:1;
  const expectedAuto=sun.shadow.autoUpdate,priorTarget=renderer.getRenderTarget();
  return await new Promise((resolve,reject)=>renderer.setAnimationLoop(async()=>{
    renderer.setAnimationLoop(null);attempt={name,lazyFirst,injectError,mirrorSubmissions:0,shadowSubmissions:0,mainSubmissions:0,matrixUpdates:0,floorCallbacks:[],lodLevels:[],lodDraws:[]};targets.clear();renderer.info.reset();
    let error=null,targetAfterMirrors=null,mainCallbacks=0,mainInScope=false;const originalCull=THREE.Frustum.prototype.intersectsObject;
    try{
      const drawMain=()=>{mainCallbacks++;mainInScope=scene.matrixWorldAutoUpdate===false;if(injectMainError)throw Error('Injected main submission failure');renderer.setRenderTarget(null);renderer.render(scene,camera);};
      // A declared forced-empty aperture cull exercises native main-only ownership.
      if(noMirrors)THREE.Frustum.prototype.intersectsObject=function(object){return surfacesByName.includes(object)?false:originalCull.call(this,object);};
      if(mainOnly)drawMain();else{mirrors.update(mode,drawMain);if(!mainCallbacks)drawMain();}
      targetAfterMirrors=renderer.getRenderTarget();
    }
    catch(cause){error=cause.message;}finally{THREE.Frustum.prototype.intersectsObject=originalCull;}
    const result={...attempt,error,mainCallbacks,mainInScope,mainOnly,noMirrors,lodLayerCaster,extraCaster,extraHidden,matchingLayers,mode,shadowAutoRestored:sun.shadow.autoUpdate===expectedAuto,targetRestored:(error?renderer.getRenderTarget():targetAfterMirrors)===priorTarget,sceneAutoRestored:scene.matrixWorldAutoUpdate,mirrorsVisible:surfacesByName.every(mesh=>mesh.visible)};attempt=null;
    try{
      check(result.shadowAutoRestored,'Per-light shadow autoUpdate leaked from the mirror loop');check(result.targetRestored,'Mirror render target leaked');check(result.mirrorsVisible,'A reflective surface stayed hidden');
      if(injectError||injectMainError){check(error===(injectError?'Injected mirror submission failure':'Injected main submission failure'),'Injected error must propagate');resolve(result);return;}
      if(error)throw Error(error);
      result.mirrors=[];result.targetImages={};
      for(const [index,target]of targets){const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,target.width,target.height);result.mirrors.push({index,size:[target.width,target.height],hash:await hash(pixels)});result.targetImages[name+'-mirror'+index]=await targetImage(pixels,target.width,target.height);}
      result.image=await renderer.userData.runtime.capture();result.mainImageHash=await hash(await(await fetch(result.image)).arrayBuffer());resolve(result);
    }catch(cause){reject(cause);}
  }));
}
window.__materials={async frameViewShadows(){
  const cases=[],debug={};
  for(const [name,options]of [['cold',{}],['shadow-off-cold',{shadowOff:true}],['moved',{}],['layer-noncaster',{}],['different-casters',{extraCaster:true}],['auto-lod-caster',{lodLayerCaster:true}],['hidden-caster',{extraCaster:true,extraHidden:true}],['matching-layers',{extraCaster:true,matchingLayers:true}],['lazy-first',{lazyFirst:true}],['manual-explicit',{manual:true,explicit:true}],['manual-cached',{manual:true}],['error',{injectError:true}],['main-error',{injectMainError:true}],['after-error',{}],['shadow-off',{shadowOff:true}],['empty-aperture-cull',{noMirrors:true}],['third-person',{mode:'third-person',extraCaster:true,matchingLayers:true}],['standalone-photo',{mainOnly:true}]]){
    if(name==='moved'){sun.position.set(4,6,-2);block.position.set(.35,.5,1.6);cabin.position.set(.12,0,.05);}
    const result=await frame(name,options);if(result.image){debug[name]=result.image;delete result.image;}if(result.targetImages){Object.assign(debug,result.targetImages);delete result.targetImages;}cases.push(result);
  }
  const image=debug['after-error'];
  return {image,debug,renderer:rendererDiagnostics(renderer),state:{kind:'Native whole-view shadow scope and exact target hashes; primitives on software GPU, not gameplay FPS',cases,lightPool:{shadowCasters:1,practical:night.state.totalCapacity,headlamps:2},mapSize:sun.shadow.mapSize.toArray()}};
},dispose(){night.dispose();const geometries=new Set(),materials=new Set();scene.traverse(object=>{if(object.geometry)geometries.add(object.geometry);for(const material of Array.isArray(object.material)?object.material:object.material?[object.material]:[])materials.add(material);});for(const resource of [...targets.values(),...geometries,...materials])resource.dispose();renderer.dispose();}};
window.__ready=true;
