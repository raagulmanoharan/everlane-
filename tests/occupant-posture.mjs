import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createDriver} from '../src/driver.js';
// Real licensed skins, clips and original car triangles; only image decoding
// is stubbed. Native cutaway/cockpit captures complement these geometry checks.
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
async function asset(path){const b=fs.readFileSync(new URL('../public/assets/'+path,import.meta.url));return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');}
const cabin=new THREE.Group(),camera=new THREE.PerspectiveCamera(),car=(await asset('uploaded-car.glb')).scene;
const steering=JSON.parse(fs.readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).steering;
const driver=await createDriver({cabin,camera,steering,asset:await asset('anonymous-driver/model.glb')});
car.updateMatrixWorld(true);const body=car.getObjectByName('Vehicle_Body'),ray=new THREE.Raycaster();
function floor(x,z){ray.set(new THREE.Vector3(x,.39,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(body)[0];assert(hit);return hit.point.y;}
const point=(root,name)=>root.getObjectByName('Bip01_'+name).getWorldPosition(new THREE.Vector3());
function skinPoints(root,pattern){const points=[];root.updateMatrixWorld(true);root.traverse(m=>{if(!m.isSkinnedMesh)return;m.skeleton.update();const selected=new Set(m.skeleton.bones.flatMap((b,i)=>pattern.test(b.name)?[i]:[])),si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight;for(let i=0;i<si.count;i++){let weight=0;for(let j=0;j<4;j++)if(selected.has(si.getComponent(i,j)))weight+=sw.getComponent(i,j);if(weight>.5)points.push(m.localToWorld(m.getVertexPosition(i,new THREE.Vector3())));}});assert(points.length);return points;}
const angle=(a,b,c)=>a.clone().sub(b).angleTo(c.clone().sub(b))*180/Math.PI;
const driverRows=[];
for(const side of ['L','R']){
 const hip=point(driver.root,side+'_Thigh'),knee=point(driver.root,side+'_Calf'),ankle=point(driver.root,side+'_Foot'),toe=point(driver.root,side+'_Toe0');
 const sole=Math.min(...skinPoints(driver.root,new RegExp(`Bip01_${side}_(Foot|Toe0)`)).map(p=>p.y)),floorY=floor(ankle.x,ankle.z),kneeAngle=angle(hip,knee,ankle);
 assert(sole-floorY>-.005&&sole-floorY<.015,'driver heel rests on actual floor');
 assert(kneeAngle>100&&kneeAngle<160,'driver knee bends without hyperextension');
 assert(toe.z<-.81&&toe.y>.38&&toe.y<.5,'toe reaches the pedal face');
 driverRows.push({side,soleClearance:sole-floorY,kneeAngle});
}
const wheel=car.getObjectByName('Authored_Steering'),geometry=wheel.geometry.clone().applyMatrix4(wheel.matrixWorld),pivot=new THREE.Vector3().fromArray(steering.pivot),axis=new THREE.Vector3().fromArray(steering.axis).normalize(),p=geometry.attributes.position,t=new THREE.Triangle(),near=new THREE.Vector3();
let maxFingerGap=0;
for(const turn of [-1.6,-.6,0,.6,1.6]){
 driver.update(turn);const undo=new THREE.Quaternion().setFromAxisAngle(axis,-turn);
 for(const side of ['L','R'])for(let finger=0;finger<5;finger++){
  const v=point(driver.root,`${side}_Finger${finger}2`).sub(pivot).applyQuaternion(undo).add(pivot);let gap=Infinity;
  for(let i=0;i<geometry.index.count;i+=3){t.setFromAttributeAndIndices(p,...[0,1,2].map(j=>geometry.index.getX(i+j)));t.closestPointToPoint(v,near);gap=Math.min(gap,v.distanceTo(near));}
  maxFingerGap=Math.max(maxFingerGap,gap);assert(gap<.016,'fingers stay wrapped around the real wheel rim');
 }
}
const june=await asset('june/model.glb'),root=june.scene;root.position.set(-1.35,0,.85);root.rotation.y=Math.PI/2;
const mixer=new THREE.AnimationMixer(root),clip=june.animations.find(c=>c.name==='June_Seated');mixer.clipAction(clip).play();const juneRows=[];
for(const time of [0,2,4,6,8,10,11.9]){
 mixer.setTime(time);root.updateMatrixWorld(true);
 const left=point(root,'L_Foot'),right=point(root,'R_Foot');assert(left.x<right.x-.15,'feet retain their anatomical side');
 for(const side of ['L','R']){
  const hip=point(root,side+'_Thigh'),knee=point(root,side+'_Calf'),ankle=point(root,side+'_Foot'),wrist=point(root,side+'_Hand');
  const sole=Math.min(...skinPoints(root,new RegExp(`Bip01_${side}_(Foot|Toe0)`)).map(p=>p.y)),floorY=floor(ankle.x,ankle.z),kneeAngle=angle(hip,knee,ankle);
  assert(sole-floorY>-.01&&sole-floorY<.015,'rear boot remains on the real floor throughout breathing loop');
  assert(kneeAngle>85&&kneeAngle<150,'passenger knee remains naturally bent');
  assert(wrist.z<hip.z&&wrist.y>.73&&wrist.y<.84,'hands rest in front of hips over the lap');
  juneRows.push({time,side,soleClearance:sole-floorY,kneeAngle});
 }
}
const result={passed:true,driver:driverRows,maxFingerGap,june:juneRows,scope:'Real skinned soles, knee angles, lap wrists and wheel triangles; native visual review still required'};
fs.mkdirSync('artifacts/june-rain-revision',{recursive:true});fs.writeFileSync('artifacts/june-rain-revision/occupant-posture.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
