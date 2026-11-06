// Production near-grass geometry/materials on a small known slope. This is a
// diagnostic, not a gameplay screenshot or a hardware performance benchmark.
import * as THREE from 'three/webgpu';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createGroundcoverDetail} from '/src/groundcover-detail.js';
import {groundDetailVariant} from '/src/groundcover-profile.js';

const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#343f48');scene.fog=new THREE.FogExp2('#343f48',.025);
const camera=new THREE.PerspectiveCamera(58,960/540,.1,120);camera.position.set(2.7,1.05,5.8);camera.lookAt(0,.25,-3);
const sky=new THREE.HemisphereLight(0xb9cce0,0x283021,.7),key=new THREE.DirectionalLight(0xb4c5d6,1.1);key.position.set(-6,12,2);scene.add(sky,key);
const lamp=new THREE.SpotLight(0xffd9a2,230,32,.60,.94,2);lamp.position.set(.6,.72,6);lamp.target.position.set(.6,.08,-4);scene.add(lamp,lamp.target);
const height=(x,z)=>.025*x+.07*Math.sin(x*.7)*Math.cos(z*.8);
const groundGeo=new THREE.PlaneGeometry(28,28,70,70);groundGeo.rotateX(-Math.PI/2);const pos=groundGeo.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i))-.012);groundGeo.computeVertexNormals();
const ground=new THREE.Mesh(groundGeo,new THREE.MeshStandardNodeMaterial({color:0x20241b,roughness:.92}));scene.add(ground);
const sourceMaterial=new THREE.MeshStandardNodeMaterial();
sourceMaterial.userData.grassUniforms={time:{value:12},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.42}};
const world={preloading:true,grass:{material:sourceMaterial},grassViewer:{value:camera.position.clone()},surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.86},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};
const group=new THREE.Group(),roots=new THREE.InstancedMesh(new THREE.PlaneGeometry(),sourceMaterial,625);roots.visible=false;roots.userData.detailVariants=new Uint8Array(625);group.add(roots);group.userData.grass=roots;scene.add(group);
const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),yaw=new THREE.Quaternion(),normal=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),scale=new THREE.Vector3(),tint=new THREE.Color(.13,.18,.32);
const hash=i=>{const v=Math.sin(i*12.9898)*43758.5453;return v-Math.floor(v);};
for(let i=0;i<625;i++){
 const x=((i%25)+.15+hash(i+3)*.7)*.8-10,z=(Math.floor(i/25)+.15+hash(i+7)*.7)*.8-13;
 normal.set(-.025-.049*Math.cos(x*.7)*Math.cos(z*.8),1,.056*Math.sin(x*.7)*Math.sin(z*.8)).normalize();rotation.setFromUnitVectors(up,normal).multiply(yaw.setFromAxisAngle(up,hash(i+9)*Math.PI*2));
 matrix.compose(p.set(x,height(x,z),z),rotation,scale.set(2.3,.55+hash(i+11)*.25,2.15));roots.setMatrixAt(i,matrix);roots.setColorAt(i,tint);roots.userData.detailVariants[i]=groundDetailVariant(x,z);
}
const detail=createGroundcoverDetail(scene);detail.add(world,group);detail.update(camera.position);
async function capture(name){renderer.render(scene,camera);const image=await renderer.userData.runtime.capture();return {image,renderer:rendererDiagnostics(renderer),state:{name,kind:'Diagnostic slope with production groundcover pools; not gameplay',grass:detail.state,wind:sourceMaterial.userData.grassUniforms.windStrength.value,time:sourceMaterial.userData.grassUniforms.time.value,snow:world.surfaceUniforms.surfaceSnow.value,drawCalls:renderer.info.render.drawCalls,hardwarePerformance:false}};}
window.__materials={
 dusk:()=>capture('Dusk, wet grass and warm headlight'),
 gust:()=>{sourceMaterial.userData.grassUniforms.time.value=15;return capture('Same grass after three simulated wind seconds');},
 night:()=>{sourceMaterial.userData.grassUniforms.time.value=12;sky.intensity=.055;key.intensity=.025;scene.background.set('#151c27');scene.fog.color.copy(scene.background);return capture('Blue night with the same warm headlamp');},
 winter:()=>{sky.intensity=.7;key.intensity=1.1;scene.background.set('#343f48');scene.fog.color.copy(scene.background);world.surfaceUniforms.surfaceSnow.value=.8;return capture('Snow only on geometrically upward-facing blade surfaces');},
 dispose(){detail.dispose();roots.dispose();roots.geometry.dispose();sourceMaterial.dispose();ground.geometry.dispose();ground.material.dispose();renderer.dispose();}
};window.__ready=true;
