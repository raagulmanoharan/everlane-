import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createDriver} from '../src/driver.js';
import {fitVehicleMirrors} from '../src/vehicle-fit.js';
import {COCKPIT_VIEW} from '../src/cameras.js';
import {createCaretakerCabin} from '../src/caretaker-cabin.js';

// The geometry probes use the actual sedan and posed driver. Texture/lighting
// and rain readability require a separate WebGPU capture.
const metadata=JSON.parse(fs.readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url)));
fitVehicleMirrors(metadata);
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
async function load(file){
  const data=fs.readFileSync(new URL('../public/assets/'+file,import.meta.url));
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
}
const cabin=new THREE.Group(),camera=new THREE.PerspectiveCamera(COCKPIT_VIEW.fov,16/9,.045,48000),interactive=[];
const kit=createCaretakerCabin(cabin,metadata.surfaces.rearMirror,interactive,new THREE.Texture());
const props=cabin.children.filter(o=>o.visible),badge=props.find(o=>o.name.includes('NIGHT CARETAKER'));
assert.equal(props.length,4);
assert(props.reduce((sum,o)=>sum+o.geometry.attributes.position.count/3,0)<4900);
assert(props.every(p=>p.material===badge.material&&!p.castShadow));
const car=(await load('uploaded-car.glb')).scene;
const driver=await createDriver({cabin,camera,steering:metadata.steering,asset:await load('anonymous-driver/model.glb')});
const shell=[car.getObjectByName('Vehicle_Body'),car.getObjectByName('Authored_Steering'),driver.root];
car.updateMatrixWorld();driver.update(0);
camera.position.copy(driver.eye);camera.rotation.x=COCKPIT_VIEW.pitch;camera.updateMatrixWorld();
const rc=new THREE.Raycaster(),pt=new THREE.Vector3(),eye=camera.position;
function visible(point,cover){
  rc.set(eye,point.clone().sub(eye).normalize());rc.far=point.distanceTo(eye)-.003;
  assert.equal(rc.intersectObjects(cover,true).length,0,'the subject should not be obstructed');
  const q=point.clone().project(camera);
  assert(Math.abs(q.x)<1&&Math.abs(q.y)<1,'the subject must be in frame');
}
const drive={engineTime:-1,drivetrain:{handling:{rightG:0,forwardG:0}},wheels:[{suspensionLength:.26}]};
function step(dt=1/60){const volts=kit.update(dt,drive,camera);cabin.updateMatrixWorld(true);return volts;}
assert.equal(step(),0);
visible(pt.fromArray(metadata.surfaces.radio.center),[...shell,...props]);
visible(kit.microphone.position,shell);
rc.far=Infinity;let calls=0;kit.onCall=()=>calls++;
rc.intersectObjects(interactive)[0].object.userData.action();
assert.equal(calls,1);
// No extra page exists before the first reading. Reusing the paper between
// locations never uploads a texture while the notebook is sitting on the dash.
assert(!kit.logOpen&&!cabin.getObjectByName('Maintenance log, volume III'));
const text=[],ctx={fillRect(){},fillText(s){text.push(s);},save(){},restore(){},translate(){},rotate(){},beginPath(){},arc(){},stroke(){}};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
kit.onBook=()=>kit.logOpen?kit.stowLog():kit.readLog('Blue Hour Baths');
function clickBook(){
  visible(kit.logbook.position,[...shell,badge]);
  rc.far=Infinity;
  const {object}=rc.intersectObjects(interactive)[0];
  assert.equal(object,kit.logbook);
  object.userData.action();
}
clickBook();
const page=cabin.getObjectByName('Maintenance log, volume III');
assert(kit.logOpen&&page.visible&&text.includes('BLUE HOUR BATHS')&&text.includes('VOL. III'));
assert(props[0].geometry.drawRange.start>0,'hide shelf copy while reading');
const passPoints=badge.geometry.attributes.position,toPage=new THREE.Matrix4();
for(let i=0;i<60;i++){
  step(.01);
  toPage.copy(page.matrixWorld).invert().multiply(badge.matrixWorld);
  for(let j=0;j<passPoints.count;j+=3){
    pt.fromBufferAttribute(passPoints,j).applyMatrix4(toPage);
    assert(Math.abs(pt.x)>.073||Math.abs(pt.y)>.075||Math.abs(pt.z)>.012,'the lifted book should clear the ID');
  }
}
const pagePoints=page.geometry.attributes.position;
for(let i=0;i<pagePoints.count;i++){
  pt.fromBufferAttribute(pagePoints,i).applyMatrix4(page.matrixWorld).project(camera);
  assert(Math.abs(pt.x)<1&&Math.abs(pt.y)<1,'both pages fit the seated view');
}
clickBook();
assert(!kit.logOpen&&!page.visible&&props[0].geometry.drawRange.start===0);
const {map}=page.material,version=map.version;
step();step();
kit.readLog('blue_hour_lido');
assert.equal(map.version,version);
kit.update(1/60,drive,camera,3);
assert(!kit.logOpen,'stow on moving away');
kit.readLog('North Meridian Observatory');
assert.equal(map.version,version+1);
assert(text.includes('NORTH MERIDIAN'));
kit.frame(camera,9,0);assert(!kit.logOpen,'stow for film');
delete globalThis.document;
for(const u of [0,.5,1]){
  kit.frame(camera,9,u);
  visible(badge.localToWorld(pt.set(0,-.122,0)),shell);
  kit.frame(camera,10,u);
  visible(pt.set(.157,.831,-.64),shell);
  visible(pt.fromArray(metadata.surfaces.tachometer.center),shell);
  visible(kit.microphone.position,shell);
}
const off=kit.state.keyTurn;
drive.engineTime=.45;assert.equal(step(),1);const crank=kit.state.keyTurn;
drive.engineTime=2;step();
assert(kit.state.keyTurn>crank&&kit.state.keyTurn<off,'key should return from START to RUN');
drive.wheels[0].suspensionLength=.20;step();assert(kit.state.passTilt<0,'bump response');
drive.motion={roll:.001,y:.002};step(0);
assert(kit.state.keyTilt>kit.state.passTilt,'split ring responds to starter motion');
drive.motion=null;

const glass=metadata.windshield,origin=new THREE.Vector3().fromArray(glass.center),normal=new THREE.Vector3().fromArray(glass.normalOut);
camera.position.copy(driver.eye);camera.rotation.x=COCKPIT_VIEW.pitch;camera.fov=COCKPIT_VIEW.fov;
camera.updateProjectionMatrix();camera.updateMatrixWorld();
for(const force of [-1,1]){
  drive.drivetrain.handling={forwardG:force,rightG:force};
  for(const dt of [1/120,1/30,.1,.3]){
    for(let i=0;i<22;i++)step(dt);
    const a=badge.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      pt.fromBufferAttribute(a,i).applyMatrix4(badge.matrixWorld);
      assert(pt.clone().sub(origin).dot(normal)<-.016,'ID behind windshield');
      assert(pt.project(camera).x<-.54,'central driving sight line remains clear');
    }
  }
  assert(kit.state.passTilt*force<0&&kit.state.passSway*force<0);
}
drive.drivetrain.handling={forwardG:0,rightG:0};
for(let i=0;i<150;i++)step();
assert(Math.abs(kit.state.passTilt)<1e-4&&Math.abs(kit.state.keyTilt)<1e-4);
cabin.position.set(-24100,45,-58300);cabin.rotation.set(.06,2.3,-.08);
kit.frame(camera,9,.6);step();
const anchor=badge.localToWorld(pt.set(0,-.122,0)).project(camera);
assert(Math.abs(anchor.x)<.1&&Math.abs(anchor.y)<.4,'insert tracks cabin at county coordinates');
console.log('Caretaker pass, duty book, microphone, ignition, pendulums, inserts, sight lines and budgets passed.');
