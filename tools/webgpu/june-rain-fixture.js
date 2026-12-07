// Native diagnostic, not gameplay or a hardware FPS benchmark.
import * as THREE from 'three/webgpu';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createSecondBellFigure} from '/src/second-bell-figure.js';
import {createRainParticles} from '/src/rain-particles.js';
const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#313c48');scene.fog=new THREE.FogExp2('#313c48',.018);
const camera=new THREE.PerspectiveCamera(50,960/540,.05,100);camera.position.set(2.1,1.55,5.8);camera.lookAt(0,1.1,0);
scene.add(new THREE.HemisphereLight(0xc3d2e3,0x222823,1.4));const light=new THREE.DirectionalLight(0xc0cfe0,1.2);light.position.set(-3,5,3);scene.add(light);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(70,70),new THREE.MeshStandardNodeMaterial({color:0x242a2b,roughness:.6}));floor.rotation.x=-Math.PI/2;floor.position.y=-.005;scene.add(floor);
const anchors={figure:{x:0,y:0,z:0},bay:{x:0,y:0,z:4}};
const figure=createSecondBellFigure(scene,{groundHeightAt:()=>0},anchors),story={riding:false,quiet:false};
figure.update(new THREE.Vector3(0,0,35),story,0,{speed:8});
for(let i=0;i<1000&&!figure.state.ready&&!figure.state.error;i++)await new Promise(r=>setTimeout(r,20));
if(!figure.state.ready)throw Error(figure.state.error||'Figure failed to load');
const rain=createRainParticles('june-rain-review');scene.add(rain.mesh);
const target=new THREE.RenderTarget(960,540,{type:THREE.UnsignedByteType,colorSpace:THREE.SRGBColorSpace,depthBuffer:true});
const anchor=new THREE.Vector3(0,1.3,3),position=new THREE.Vector3();let priorPixels=null;
async function capture(name){
 renderer.setRenderTarget(target);renderer.render(scene,camera);const data=await renderer.readRenderTargetPixelsAsync(target,0,0,960,540);renderer.setRenderTarget(null);
 const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),960,540),0,0);
 const image=canvas.toDataURL(),difference=priorPixels?data.reduce((n,v,i)=>n+Math.abs(v-priorPixels[i]),0)/(data.length*255):null;priorPixels=new Uint8Array(data);
 const root=scene.getObjectByName('June — Return Crossing');root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
 const box=new THREE.Box3().setFromObject(root,true);
 if(box.min.y<-.08||box.min.y>.08||box.max.y>2.3||box.max.y<1.95)throw Error('Rig/umbrella ground or scale failure '+JSON.stringify({min:box.min,max:box.max}));
 return {image,renderer:rendererDiagnostics(renderer),state:{name,kind:'Small diagnostic with production rig and rain; not gameplay',figure:figure.state,bounds:{min:box.min.toArray(),max:box.max.toArray()},rain:{drops:rain.geometry.instanceCount,rootVersion:rain.geometry.attributes.rainRoot.version,motionVersion:rain.geometry.attributes.rainMotion.version,triangles:rain.geometry.instanceCount*2},differenceFromPrevious:difference,memory:{...renderer.info.memory}}};
}
function act(z,speed){for(let i=0;i<80;i++){position.set(0,0,z);figure.update(position,story,.05,{speed});}}
window.__materials={
 hail:()=>{act(32,0);return capture('Hitchhiking gesture and actual rig');},
 idle:()=>{act(110,10);return capture('Idle, umbrella grip preserved');},
 acknowledge:()=>{act(8,0);return capture('Acknowledging the stopped car');},
 rain0:()=>{rain.update(31,anchor,.32,1);return capture('Rain at t=31 seconds');},
 rain1:()=>{rain.update(31.12,anchor,.32,1);return capture('Same camera, rain 120 ms later');},
 dispose(){figure.dispose();rain.dispose();floor.geometry.dispose();floor.material.dispose();target.dispose();renderer.dispose();}
};window.__ready=true;
