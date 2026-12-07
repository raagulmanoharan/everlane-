// Actual sedan/rig contact diagnostic; not a full-world gameplay capture.
import * as THREE from 'three/webgpu';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createRearPassengerDoor} from '/src/rear-passenger-door.js';
import {createDriver} from '/src/driver.js';
import {createSecondBellFigure} from '/src/second-bell-figure.js';
const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#303a47');
const camera=new THREE.PerspectiveCamera(50,960/540,.04,100);camera.position.set(-4.5,2.1,3.6);camera.lookAt(-.65,1,.6);
scene.add(new THREE.HemisphereLight(0xc4d4ec,0x222720,1.6));const light=new THREE.DirectionalLight(0xb8cee7,1.3);light.position.set(-4,5,2);scene.add(light);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(70,70),new THREE.MeshStandardNodeMaterial({color:0x202627,roughness:.7}));floor.rotation.x=-Math.PI/2;floor.position.y=-.01;scene.add(floor);
const cabin=new THREE.Group();scene.add(cabin);
const asset=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/uploaded-car.glb');asset.scene.updateMatrixWorld(true);
asset.scene.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.clone();for(const key of ['position','normal']){const a=g.getAttribute(key);if(!a)continue;const b=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)b[i*a.itemSize+j]=a.getComponent(i,j);g.setAttribute(key,new THREE.BufferAttribute(b,a.itemSize));}g.applyMatrix4(o.matrixWorld);const m=new THREE.Mesh(g,o.material);m.name=o.name;cabin.add(m);});
const definition=await fetch('/assets/uploaded-car-rear-door.json').then(r=>r.json()),body=cabin.getObjectByName('Vehicle_Body'),originalIndex=Array.from(body.geometry.index.array),door=createRearPassengerDoor(cabin,body,definition);
if(body.geometry.index.count+door.mesh.geometry.index.count!==originalIndex.length)throw Error('Door partition changed triangle budget');
const expected=new Set(definition.triangles),actualFixed=Array.from(body.geometry.index.array),actualDoor=Array.from(door.mesh.geometry.index.array);let fixedOffset=0,doorOffset=0;
for(let i=0;i<originalIndex.length;i+=3){const moving=expected.has(i/3),actual=moving?actualDoor:actualFixed,offset=moving?doorOffset:fixedOffset;for(let j=0;j<3;j++)if(actual[offset+j]!==originalIndex[i+j])throw Error('Original triangle missing/changed');if(moving)doorOffset+=3;else fixedOffset+=3;}
cabin.updateMatrixWorld(true);const vertex=new THREE.Vector3(),closedPoint=new THREE.Vector3();let closedError=0;
for(const index of new Set(actualDoor)){vertex.fromBufferAttribute(body.geometry.attributes.position,index);door.mesh.localToWorld(closedPoint.fromBufferAttribute(door.mesh.geometry.attributes.position,index));closedError=Math.max(closedError,vertex.distanceTo(closedPoint));}
if(closedError>1e-6||door.mesh.material!==body.material)throw Error('Closed sedan appearance changed');
const carMetadata=await fetch('/assets/uploaded-car-surfaces.json').then(r=>r.json());
const driver=await createDriver({cabin,camera,steering:carMetadata.steering});
const anchors={figure:{x:-3.4,y:0,z:1.4},bay:{x:0,y:0,z:0}},world={groundHeightAt:()=>0};
const figure=createSecondBellFigure(scene,world,anchors,{cabin,door}),story={riding:false,quiet:false},position=new THREE.Vector3();
figure.update(position,story,.05);for(let i=0;i<1000&&!figure.state.ready&&!figure.state.error;i++)await new Promise(r=>setTimeout(r,20));if(!figure.state.ready)throw Error(figure.state.error||'Load failure');
function advance(seconds){for(let i=0;i<Math.round(seconds*60);i++)figure.update(position,story,1/60);}
advance(1);const target=new THREE.RenderTarget(960,540,{type:THREE.UnsignedByteType,colorSpace:THREE.SRGBColorSpace,depthBuffer:true});
async function capture(name){renderer.setRenderTarget(target);renderer.render(scene,camera);const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,960,540);renderer.setRenderTarget(null);const c=document.createElement('canvas');c.width=960;c.height=540;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),960,540),0,0);return{image:c.toDataURL(),renderer:rendererDiagnostics(renderer),state:{driver:driver.state,kind:'Production rig and original sedan diagnostic, not gameplay',name,figure:figure.state,door:door.openness,closedDoorVertexError:closedError,originalTrianglesPreserved:true,memory:{...renderer.info.memory}}};}
const fullIndex=body.geometry.index.clone(),interior=await fetch('/tools/june/car-interior-review.json').then(r=>r.json());
function cutaway(){const indices=[];for(const tri of interior.triangles)for(let j=0;j<3;j++)indices.push(originalIndex[tri*3+j]);body.geometry.setIndex(indices);cabin.getObjectByName('Weather_Glass').visible=false;door.mesh.visible=false;}
function view(eye,look){camera.fov=48;camera.position.set(...eye);camera.lookAt(...look);camera.updateProjectionMatrix();driver.setViewMode('third-person');driver.update(0);}
function joints(root){const points={};root.traverse(o=>{if(o.isBone&&/Pelvis|UpperArm|Forearm|Hand|Thigh|Calf|Foot|Toe0$/.test(o.name))points[o.name]=cabin.worldToLocal(o.getWorldPosition(new THREE.Vector3())).toArray();});return points;}
window.__materials={
 driver:()=>{cutaway();view([2.7,1.15,.40],[.4,.78,-.3]);return capture('Driver posture — actual car interior cutaway');},
 driverFront:()=>{view([.4,1.05,-2.4],[.4,.82,-.2]);return capture('Driver hands and knees — front diagnostic');},
 driverCockpit:()=>{body.geometry.setIndex(fullIndex);door.mesh.visible=true;cabin.getObjectByName('Weather_Glass').visible=true;camera.position.copy(driver.eye);camera.lookAt(camera.position.clone().add(new THREE.Vector3(0,-.70,-1)));camera.updateProjectionMatrix();driver.setViewMode('cockpit');driver.update(0);return capture('Native fitted eye looking down at hands and pedals');},
 june:()=>{cutaway();figure.beginBoarding(()=>story.riding=true);for(let i=0;i<2400&&!story.riding;i++)advance(1/60);view([-2.6,1.10,1.0],[-.38,.85,.85]);return capture('June pelvis, knees, shoes and umbrella — original rear seat cutaway');},
 juneFront:()=>{view([-.39,1.08,-.75],[-.39,.85,.88]);return capture('June seated front diagnostic');},
 close:()=>{view([.04,1.25,.25],[-.39,1.13,.9]);return capture('June glasses and relaxed rear-seat posture');},
 diagnostics:()=>({driver:joints(driver.root),june:joints(scene.getObjectByName('June — Return Crossing'))}),
 dispose(){figure.dispose();target.dispose();renderer.dispose();}
};window.__ready=true;
