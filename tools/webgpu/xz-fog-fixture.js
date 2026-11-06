// Native diagnostic primitives, not gameplay or environment art. Exercise the
// production XZ node, complete scene fog and existing post/mirror/photo paths.
import * as THREE from 'three/webgpu';
import {Fn,vec3,vec4,uv,uniform} from 'three/tsl';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {xzFogLayer} from '/src/render/xz-fog-nodes.js';
import {xzFogReference} from '/src/xz-fog.js';
import {installHeightFog,setFogPlayerPosition,setFogGroundHeight,setAtmosphereDaylight,updateHeightFog} from '/src/atmosphere.js';
import {createPostProcessing} from '/src/postprocessing.js';
import {createCloudNoise} from '/src/cloud-noise.js';

const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x647181);scene.fog=new THREE.FogExp2(0x647181,.011);installHeightFog(scene);setFogGroundHeight(0);setFogPlayerPosition(0,0);setAtmosphereDaylight(.5);updateHeightFog(13320);
const camera=new THREE.PerspectiveCamera(65,960/540,.045,5000);camera.position.set(0,2.4,12);camera.lookAt(0,5,-300);
const hemi=new THREE.HemisphereLight(0xc9d8e5,0x141b17,1.1),sun=new THREE.DirectionalLight(0xc2cddd,.5);sun.position.set(-200,300,200);scene.add(hemi,sun);
const lamp=new THREE.SpotLight(0xffd6a0,500,85,.5,.85,2);lamp.position.set(0,.7,8);lamp.target.position.set(0,.1,-45);scene.add(lamp,lamp.target);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),new THREE.MeshStandardNodeMaterial({color:0x29352b,roughness:.92}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const road=new THREE.Mesh(new THREE.PlaneGeometry(14,1400),new THREE.MeshStandardNodeMaterial({color:0x11191d,roughness:.55}));road.rotation.x=-Math.PI/2;road.position.set(0,.02,-650);scene.add(road);
const markerMaterial=new THREE.MeshStandardNodeMaterial({color:0x17231f,roughness:.9}),markers=new THREE.InstancedMesh(new THREE.BoxGeometry(12,30,14),markerMaterial,16),matrix=new THREE.Matrix4();
for(let i=0;i<16;i++){matrix.makeTranslation(i%2?-20:20,15,-30-Math.floor(i/2)*100);markers.setMatrixAt(i,matrix);}scene.add(markers);
const tower=new THREE.Mesh(new THREE.BoxGeometry(30,260,30),markerMaterial);tower.position.set(80,130,-500);scene.add(tower);
const {data,size}=createCloudNoise('xz-fog-diagnostic',16),noise=new THREE.Data3DTexture(data,size,size,size);noise.format=THREE.RGFormat;noise.wrapS=noise.wrapT=noise.wrapR=THREE.RepeatWrapping;noise.minFilter=noise.magFilter=THREE.LinearFilter;noise.unpackAlignment=1;noise.needsUpdate=true;
const post=createPostProcessing(renderer,scene,camera,{width:960,height:540,densityMap:noise,sun});post.setVolumeLights([lamp]);post.setReflections(false);post.setOcclusion(false);post.setLightDust(false);
const weather={daylight:.5,weatherAmount:.5,wetness:.9,mist:.7,mood:.72,snowBlend:0,elapsed:13320};
async function capture(name,direct=false){post.update(0,weather);if(direct)renderer.render(scene,camera);else post.render(0);return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),state:{name,kind:'Production fog on diagnostic primitives, not gameplay',camera:camera.position.toArray(),fog:post.volume.state,hardwarePerformance:false}};}

async function verifyHorizontal(){
 const width=256,height=2,anchor=uniform(new THREE.Vector2()),density=uniform(.011);
 const material=new THREE.NodeMaterial({depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});
 material.fragmentNode=Fn(()=>{const point=vec3(uv().x.mul(1200).add(anchor.x),uv().y.mul(2400),anchor.y);const air=xzFogLayer(point,anchor,density);return vec4(air.bodyTransmission,air.hazeTransmission,air.range.div(1200),1);})();
 const quad=new THREE.QuadMesh(material),target=new THREE.RenderTarget(width,height,{type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false});
 let maxError=0,maxHeightDifference=0,maxTranslationDifference=0,baseline;
 try{for(const center of [[0,0],[64000,-49000]]){
   anchor.value.set(...center);renderer.setRenderTarget(target);quad.render(renderer);const values=await renderer.readRenderTargetPixelsAsync(target,0,0,width,height);
   if(!(values instanceof Float32Array))throw Error('Expected float GPU readback');
   for(let x=0;x<width;x++){const range=(x+.5)/width*1200,expected=xzFogReference({x:range+center[0],z:center[1]},{x:center[0],z:center[1]},density.value);
    for(let y=0;y<height;y++){const i=(y*width+x)*4;maxError=Math.max(maxError,Math.abs(values[i]-expected.bodyTransmission),Math.abs(values[i+1]-expected.hazeTransmission));maxHeightDifference=Math.max(maxHeightDifference,Math.abs(values[i]-values[x*4]));if(baseline)maxTranslationDifference=Math.max(maxTranslationDifference,Math.abs(values[i]-baseline[i]));}
   }if(!baseline)baseline=values;
  }}finally{renderer.setRenderTarget(null);target.dispose();material.dispose();}
 if(maxError>1e-5||maxHeightDifference>1e-6||maxTranslationDifference>1e-5)throw Error('Horizontal fog readback mismatch: '+JSON.stringify({maxError,maxHeightDifference,maxTranslationDifference}));
 return {...await capture('Horizontal fog numerical GPU gate'),checks:{maxError,maxHeightDifference,maxTranslationDifference,samples:width*height*2,largeCoordinate:[64000,-49000]}};
}
window.__materials={
 horizontal:verifyHorizontal,
 dusk:()=>capture('Dusk; native volume plus XZ distance'),
 raised:()=>{camera.position.y=24;camera.lookAt(0,5,-300);return capture('Elevated diagnostic camera; same XZ player anchor');},
 night:()=>{camera.position.y=2.4;camera.lookAt(0,5,-300);weather.daylight=0;setAtmosphereDaylight(0);hemi.intensity=.18;sun.intensity=.01;scene.background.set(0x182535);scene.fog.color.copy(scene.background);return capture('Blue night, warm spotlight and fog');},
 moving:()=>{weather.elapsed=13340;updateHeightFog(13340);return capture('Same night scene after twenty simulated mist seconds');},
 mirror:()=>capture('Direct-render analytical fog path used by mirrors',true),
 photo:()=>{post.setPhoto({focusDistance:100,focalLength:50,fStop:8,finder:0});return capture('Photography composition with the same XZ anchor');},
 dispose(){post.dispose();noise.dispose();scene.traverse(o=>o.geometry?.dispose());for(const m of [ground.material,road.material,markerMaterial])m.dispose();markers.dispose();renderer.dispose();}
};window.__ready=true;
