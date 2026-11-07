// Native material diagnostic; these primitives are NOT gameplay screenshots.
import * as THREE from 'three/webgpu';
import {MeshStandardNodeMaterial} from '/src/render/materials.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {loadArchitectureMaterials} from '/src/architecture-materials.js';
import {configureMaterialRelief} from '/src/material-relief.js';
import {configureSnowMaterial} from '/src/snow.js';
import {inspectRenderResources} from '/src/render/resource-audit.js';
const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#303b45');
const camera=new THREE.PerspectiveCamera(42,960/540,.1,100);camera.position.set(7,6,12);camera.lookAt(0,1,0);
scene.add(new THREE.HemisphereLight(0xbdcee0,0x30352c,2));
const key=new THREE.DirectionalLight(0xffe0bd,3);key.position.set(-4,6,4);scene.add(key);
const loader=new THREE.TextureLoader(),borrowed=[];
async function load(file,color=false){const t=await loader.loadAsync('/assets/'+file);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;borrowed.push(t);return t;}
const wood={color:await load('sad-hill/wood-color.jpg',true),normal:await load('sad-hill/wood-normal.jpg'),roughness:await load('sad-hill/wood-roughness.jpg')};
const stone={color:await load('rock-face.jpg',true),normal:await load('sad-hill/stone-normal.jpg'),roughness:await load('sad-hill/stone-roughness.jpg')};
const library=loadArchitectureMaterials({wood,stone});await library.ready;
const snow={value:0},wet={value:.75},materials=[];
for(const [i,family]of ['brick','plaster','concrete','wood','metal','slate','stone'].entries()){
 const m=new MeshStandardNodeMaterial({color:0xd3d3d3});m.name=family;library.apply(m,family);configureMaterialRelief(m,family==='wood'?'wood':family==='metal'?'metal':'masonry',wet);configureSnowMaterial(m,snow);materials.push(m);
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.8,2.6,1.2),m);mesh.position.set((i%4-1.5)*2.3,1.3,i<4?1.5:-2);mesh.rotation.y=i*.17;scene.add(mesh);
}
// An instanced unit box must get metre-sized courses, not stretched UVs.
const instances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),materials[0],2),matrix=new THREE.Matrix4();
for(let i=0;i<2;i++){matrix.compose(new THREE.Vector3(-3+i*3,.35,4),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),i*.5),new THREE.Vector3(2.5,.7,.5));instances.setMatrixAt(i,matrix);}scene.add(instances);
const clone=materials[1].clone();library.apply(clone,'metal');materials.push(clone);const bar=new THREE.Mesh(new THREE.BoxGeometry(6,.15,.1),clone);bar.position.set(0,3,0);scene.add(bar);
window.__materials={async frame(state){snow.value=state==='snow'?1:0;wet.value=state==='dry'?0:1;renderer.render(scene,camera);return {image:await renderer.userData.runtime.capture(),state,renderer:rendererDiagnostics(renderer),resources:inspectRenderResources(scene)};},dispose(){scene.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();});materials.forEach(m=>m.dispose());library.dispose();borrowed.forEach(t=>t.dispose());renderer.dispose();}};
window.__materials.seams=async()=>{
 for(const child of scene.children)if(child.isMesh)child.visible=false;
 snow.value=0;wet.value=.8;
 for(const [i,family]of ['concrete','plaster','brick','metal'].entries()){
  const m=materials.find(m=>m.name===family),mesh=new THREE.Mesh(new THREE.BoxGeometry(10,3,.35),m);
  mesh.position.set(i%2?5.3:-5.3,i<2?5.2:1.8,0);scene.add(mesh);
 }
 camera.position.set(0,5.5,23);camera.lookAt(0,3.5,0);camera.updateMatrixWorld();renderer.render(scene,camera);
 return {image:await renderer.userData.runtime.capture(),state:'10 metre repeated-surface diagnostic, not gameplay',renderer:rendererDiagnostics(renderer),resources:inspectRenderResources(scene)};
};
window.__ready=true;
