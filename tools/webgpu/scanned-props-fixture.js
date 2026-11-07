// Actual acquired/optimized scans through the production loader. Diagnostic,
// not a gameplay capture. No licensed binary is committed with this fixture.
import * as THREE from 'three/webgpu';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createScannedProps} from '/src/scanned-props.js';
import {inspectRenderResources} from '/src/render/resource-audit.js';
const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#2d363d');
const camera=new THREE.PerspectiveCamera(43,960/540,.1,500);
const pmrem=new THREE.PMREMGenerator(renderer),hdr=await new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr'),env=pmrem.fromEquirectangular(hdr);hdr.dispose();pmrem.dispose();scene.environment=env.texture;scene.environmentIntensity=.8;
scene.add(new THREE.HemisphereLight(0xc2cbd3,0x252a21,1.8));const key=new THREE.DirectionalLight(0xe6e1d7,2);key.position.set(-50,30,-40);scene.add(key);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardNodeMaterial({color:0x282d26,roughness:.94}));floor.rotation.x=-Math.PI/2;floor.position.y=-.05;scene.add(floor);
const plan={id:'keeper_pier',x:0,y:0,z:0,c:1,s:0,angle:0},world={scene,surfaceUniforms:{surfaceWetness:{value:.8},surfaceSnow:{value:0}},groundHeightAt:()=>0,authored:()=>({plan:id=>id===plan.id?plan:null})};
const props=createScannedProps(world,{baseURL:'/assets/licensed/megascans'});props.bindRenderer(renderer,camera);await props.prepare({x:0,z:0});
if(props.state.errors.length||props.state.loadedPrototypes!==5)throw Error(JSON.stringify(props.state));
const shots={dry:{eye:[-39,2.1,-29],target:[-42,.3,-23]},wet:{eye:[-58.5,1.4,-26],target:[-62,.3,-22]},snow:{eye:[-57,2.3,-39],target:[-53.5,.5,-34]}};
window.__materials={async frame(state){const s=shots[state];camera.position.set(...s.eye);camera.lookAt(...s.target);props.update(plan,camera.position);renderer.render(scene,camera);return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),props:props.state,resources:inspectRenderResources(scene),description:{dry:'coastal shelf with real PBR maps',wet:'fallen wood',snow:'service barrier and barrels'}[state]};},dispose(){props.dispose();floor.geometry.dispose();floor.material.dispose();env.dispose();renderer.dispose();}};
window.__ready=true;
