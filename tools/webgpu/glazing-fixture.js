// Primitive optical/material diagnostic, NOT gameplay.
import * as THREE from 'three/webgpu';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createArchitecturalGlass} from '/src/architectural-glass.js';
import {inspectRenderResources} from '/src/render/resource-audit.js';
const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#27343d');
const camera=new THREE.PerspectiveCamera(43,960/540,.1,100);camera.position.set(0,1.5,10);camera.lookAt(0,1.5,0);
const pmrem=new THREE.PMREMGenerator(renderer),hdr=await new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr'),env=pmrem.fromEquirectangular(hdr);hdr.dispose();pmrem.dispose();scene.environment=env.texture;scene.environmentIntensity=.3;
scene.add(new THREE.HemisphereLight(0xc2cbd3,0x33382c,1.6));const key=new THREE.DirectionalLight(0xf1d6b1,2.2);key.position.set(-3,4,6);scene.add(key);
const wetness={value:.8},owned=[],panes=[];
for(let i=0;i<4;i++){
 const candidate=i%2===1,backed=i<2;
 const m=candidate?createArchitecturalGlass({backed,wetness}):new THREE.MeshStandardNodeMaterial(backed?{color:0x253d3c,roughness:.27,metalness:.45}:{color:0x6d8580,opacity:.3,transparent:true,depthWrite:false,metalness:.25,roughness:.38});owned.push(m);
 const group=new THREE.Group();group.position.set((i-1.5)*2.15,1.5,0);scene.add(group);
 const pane=new THREE.Mesh(new THREE.PlaneGeometry(1.85,2.6),m);group.add(pane);panes.push(group);
 // Coloured objects really behind the glazing test preserved visibility.
 for(const side of [-1,1]){const material=new THREE.MeshStandardNodeMaterial({color:side<0?0xa85b40:0x668fa8,roughness:.9});owned.push(material);const mesh=new THREE.Mesh(new THREE.BoxGeometry(.8,2.2,.2),material);mesh.position.set(side*.44,0,-.6);group.add(mesh);}
 for(const side of [-1,1]){const material=new THREE.MeshStandardNodeMaterial({color:0x3b423e,metalness:.2,roughness:.7});owned.push(material);const bar=new THREE.Mesh(new THREE.BoxGeometry(.06,2.7,.09),material);bar.position.x=side*.96;group.add(bar);}
}
window.__materials={async frame(state){wetness.value=state==='wet'?1:0;for(const p of panes)p.rotation.y=state==='snow'?.75:0;renderer.render(scene,camera);return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),state:state==='snow'?'grazing-angle comparison':state,columns:['old backed','new backed','old transparent','new thin'],resources:inspectRenderResources(scene)};},dispose(){scene.traverse(o=>o.geometry?.dispose());owned.forEach(m=>m.dispose());env.dispose();renderer.dispose();}};
window.__ready=true;
