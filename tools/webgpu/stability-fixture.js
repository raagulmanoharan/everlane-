// Small native GPU diagnostics. These are controlled probes, not gameplay shots.
import * as THREE from 'three/webgpu';
import {mix,uv} from 'three/tsl';
import {sampleLive,live} from '../../src/render/surface-nodes.js';
import {createGameRenderer,rendererDiagnostics} from '../../src/render/runtime.js';
import {createCockpit} from '../../src/cockpit.js';
import {COCKPIT_VIEW,createDrivingCameras} from '../../src/cameras.js';

const renderer=await createGameRenderer({width:640,height:360});document.body.append(renderer.domElement);
const photo=()=>renderer.userData.runtime.capture();
window.__materials={
 async bindings(){
  const textures=[[255,0,0,255],[0,0,255,255],[0,255,0,255]].map(rgba=>{const t=new THREE.DataTexture(new Uint8Array(rgba),1,1);t.needsUpdate=true;return t;});
  const previous={value:textures[0]},current={value:textures[0]},blend={value:0};
  const material=new THREE.MeshBasicNodeMaterial({toneMapped:false});material.fragmentNode=mix(sampleLive(previous,uv()),sampleLive(current,uv()),live(blend));
  const quad=new THREE.QuadMesh(material),target=new THREE.RenderTarget(8,8,{depthBuffer:false});renderer.setRenderTarget(target);
  const rows=[];
  for(const [a,b,t]of [[0,0,0],[0,1,.25],[0,1,.5],[0,1,1],[1,2,0],[1,2,.5],[1,2,1],[2,0,.25]]){
   previous.value=textures[a];current.value=textures[b];blend.value=t;quad.render(renderer);
   const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,1,1),actual=Array.from(pixels).slice(0,3),expected=textures[a].image.data.slice(0,3).map((v,i)=>Math.round(v*(1-t)+textures[b].image.data[i]*t));
   rows.push({a,b,t,actual,expected:Array.from(expected),error:Math.max(...actual.map((v,i)=>Math.abs(v-expected[i])))});
  }
  renderer.setRenderTarget(null);quad.render(renderer);const image=await photo();target.dispose();material.dispose();textures.forEach(t=>t.dispose());
  return {image,renderer:rendererDiagnostics(renderer),rows,stable:rows.every(r=>r.error<=1),scope:'Real dynamic texture bindings after compiling both inputs against the same initial texture.'};
 },
 async cabin(){
  const scene=new THREE.Scene();scene.background=new THREE.Color(.12,.15,.18);
  scene.add(new THREE.HemisphereLight(0xbcc8d7,0x292b23,2));
  const camera=new THREE.PerspectiveCamera(72,640/360,.045,48000),cockpit=await createCockpit(camera,renderer,scene),car=new THREE.Group(),position=new THREE.Vector3();
  const cameras=createDrivingCameras(camera,{heightAt:()=>0},cockpit);car.rotation.set(.035,.71,-.02);
  // Isolate projection and skinning from world-anchored wear, light falloff and
  // framebuffer refraction. Preserve each production material's view context.
  cockpit.setViewMode('third-person');
  cockpit.cabin.traverse(o=>{if(!o.isMesh)return;if(o.name==='Weather_Glass'){o.visible=false;return;}const original=o.material;o.material=new THREE.MeshNormalNodeMaterial({side:THREE.DoubleSide});o.material.contextNode=original.contextNode||null;});
  const target=new THREE.RenderTarget(640,360,{depthBuffer:true});target.depthTexture=new THREE.DepthTexture(640,360,THREE.FloatType);
  const rows=[];let reference;
  for(let i=0;i<13;i++){
   position.set(i===0?0:-19358.251+i*.013,160,i===0?0:-55381.551+i*.017);car.position.copy(position);
   cameras.update(0,car,position,0,COCKPIT_VIEW.pitch);cockpit.update(0,0,car,position,{wetness:0,rainIntensity:0,daylight:.3},{},false,()=>{});
   renderer.setRenderTarget(target);renderer.render(scene,camera);const rgba=await renderer.readRenderTargetPixelsAsync(target,0,0,640,360);
   if(!reference)reference=rgba;let pixels=0,sum=0,max=0;
   // Exclude the far background and moving radio display; compare rigid dash/door.
   for(let y=225;y<355;y++)for(let x=15;x<625;x++){let e=0;for(let c=0;c<3;c++)e+=Math.abs(rgba[(y*640+x)*4+c]-reference[(y*640+x)*4+c]);e/=3;sum+=e;max=Math.max(max,e);if(e>12)pixels++;}
   rows.push({position:position.toArray(),meanError:sum/(130*610),changedFraction:pixels/(130*610),maxError:max});
  }
  renderer.setRenderTarget(null);renderer.render(scene,camera);const image=await photo();target.dispose();
  return {image,renderer:rendererDiagnostics(renderer),rows,scope:'Real car, camera and driver geometry with diagnostic normal materials and hidden glazing, no mirror passes. Origin versus distant addresses, identical rigid pose, no physics. Not gameplay or a driving/FPS benchmark.'};
 },
 dispose(){renderer.dispose();}
};
window.__ready=true;
