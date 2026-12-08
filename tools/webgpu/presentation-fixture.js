// Bounded WebGPU resize/photo regression diagnostic. This is not a game scene.
import * as THREE from 'three/webgpu';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createPostProcessing} from '/src/postprocessing.js';
const renderer=await createGameRenderer({width:480,height:270,pixelRatio:2});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#25313e');scene.fog=new THREE.FogExp2('#25313e',.012);
const camera=new THREE.PerspectiveCamera(65,480/270,.05,200);camera.position.set(0,1.6,4);camera.lookAt(0,1,-14);
scene.add(new THREE.HemisphereLight('#a5bed7','#1c211d',2));
const texture=await new THREE.TextureLoader().loadAsync('/assets/road-pbr/color.webp');texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(3,12);texture.anisotropy=4;
const road=new THREE.Mesh(new THREE.PlaneGeometry(9,100),new THREE.MeshStandardNodeMaterial({map:texture,roughness:.72,color:'#777b80'}));road.rotation.x=-Math.PI/2;road.position.z=-40;scene.add(road);
const railMat=new THREE.MeshStandardNodeMaterial({color:'#aaa99b',roughness:.7});
for(const x of [-4,4]){const m=new THREE.Mesh(new THREE.BoxGeometry(.08,.12,100),railMat);m.position.set(x,.7,-40);scene.add(m);}
const post=createPostProcessing(renderer,scene,camera,{width:480,height:270});post.setReflections(false);post.setOcclusion(false);post.setScenePixelRatio(1.5);post.update(0,{daylight:.6,mood:1,mist:.6});
async function capture(name){
 const size=renderer.getDrawingBufferSize(new THREE.Vector2()),target=new THREE.RenderTarget(size.x,size.y,{type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false});
 try{
  renderer.setRenderTarget(target);post.render(0);
  // Inspect AFTER native rendering: RTTNode can silently resize itself during
  // updateBefore(). Constructor-only tests previously missed that regression.
  const renderedTargets=Object.fromEntries(Object.entries(post.targets).map(([key,t])=>[key,[t.width,t.height]]));
  for(const [key,pixels]of Object.entries(renderedTargets))if(pixels.some((v,i)=>v!==post.state.presentation.scenePixels[i]))throw Error(key+' escaped the scene pixel budget during rendering');
  const data=await renderer.readRenderTargetPixelsAsync(target,0,0,size.x,size.y),c=document.createElement('canvas');c.width=size.x;c.height=size.y;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),size.x,size.y),0,0);
  return{image:c.toDataURL(),renderer:rendererDiagnostics(renderer),state:{kind:'Post-processing diagnostic, not gameplay',name,presentation:post.state.presentation,renderedTargets,bloom:post.state.bloomResolution,resources:{...renderer.info.memory}}};
 }
 finally{renderer.setRenderTarget(null);target.dispose();}
}
window.__materials={
 upscale:()=>capture('Native FSR1 composition'),
 photo:()=>{renderer.setPixelRatio(1);renderer.setSize(800,600);post.resize(800,600,{nativePixels:true});post.setPhoto({focusDistance:12,focalLength:35,fStop:8,finder:0,frame:{x:0,y:0,width:1,height:1}});camera.aspect=4/3;camera.updateProjectionMatrix();return capture('Real photo pixels, FSR bypassed');},
 restored:()=>{post.setPhoto(null);camera.aspect=16/9;camera.updateProjectionMatrix();renderer.setPixelRatio(2);renderer.setSize(480,270);post.resize(480,270);return capture('Restored presentation after photo');},
 native:()=>{renderer.setPixelRatio(1);post.resize(480,270);return capture('Native resolution bypass');},
 dispose(){post.dispose();scene.traverse(o=>o.geometry?.dispose());road.material.dispose();railMat.dispose();texture.dispose();renderer.dispose();}
};window.__ready=true;
