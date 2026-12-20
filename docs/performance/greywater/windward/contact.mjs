// Offline sightline diagnostic for the existing car at rest on level ground.
// Run with node docs/performance/greywater/windward/contact.mjs from the project root.
import {readFileSync} from 'node:fs';
import {DoubleSide,Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const meta=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const file=readFileSync('public/assets/uploaded-car.glb');
const size=file.readUInt32LE(12);
const gltf=JSON.parse(file.subarray(20,20+size));
for(const p of gltf.meshes.flatMap(m=>m.primitives))delete p.material;
// Read only geometry. Leave the input file and textures untouched.
delete gltf.materials;
delete gltf.textures;
delete gltf.images;
file.fill(32,20,20+size);
file.write(JSON.stringify(gltf),20,size);
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const {scene}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
scene.updateMatrixWorld(true);
const body=scene.getObjectByName('Vehicle_Body');
body.material.side=DoubleSide;

import {Group,PerspectiveCamera} from 'three';
import {createPhysics} from '../../../../src/physics.js';
import {createDrivingCameras} from '../../../../src/cameras.js';
import {positionVehicleModel} from '../../../../src/vehicle-fit.js';

const terrain={heightAt:()=>0,roadSurfaceAt:()=>0,roadCenter:()=>0,buildingLotsNear:()=>[]};
const physics=await createPhysics(terrain,0,0,meta.vehicleConfig);
try {
  const stop=new Set(['brake']);
  for(let i=0;i<180;i++)physics.step(1/60,stop);
  const car=new Group();
  car.quaternion.copy(physics.body.rotation());
  positionVehicleModel(car.position,new Vector3().copy(physics.body.translation()),car.quaternion,meta.bodyToModelY);
  const camera=new PerspectiveCamera(58,16/9,.28,48000);
  const rig=createDrivingCameras(camera,terrain,{});
  rig.setMode('third-person',{immediate:true});
  const contacts=physics.wheelState().wheels.slice(2).map(w=>{
    if(!w.contact)throw Error('Wheel lost contact');
    const p=new Vector3().copy(w.axle);
    p.y-=meta.bodyToModelY+w.radius;
    return p;
  });
  for(const pitch of [0,.025,.045,.0825,.12]){
    rig.reset();
    rig.update(0,car,car.position,0,pitch);
    const eye=car.worldToLocal(camera.position.clone()),ray=new Raycaster();
    function occluded(point){
      ray.far=point.distanceTo(eye);
      ray.set(eye,point.clone().sub(eye).normalize());
      return ray.intersectObject(body,false).length>0;
    }
    let blocked=0,samples=0;
    for(const p of contacts){
      for(const offset of [-.06,-.03,0,.03,.06]){
        samples++;
        if(occluded(p.clone().add(new Vector3(offset,0,0))))blocked++;
      }
    }
    // Project the roof silhouette down to the level road, including
    // geometry on either side of the centre rather than looking through glass.
    const pos=body.geometry.attributes.position,v=new Vector3(),cam=camera.position;
    let far=0;
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(body.matrixWorld);
      if(v.y<1.3||Math.abs(v.x)>.55)continue;
      v.applyMatrix4(car.matrixWorld);
      const run=(cam.z-v.z)*cam.y/(cam.y-v.y);
      far=Math.max(far,run-(cam.z-car.position.z));
    }
    console.log({pitch,eyeAboveRoad:+cam.y.toFixed(2),blocked,samples,roofShadowMetres:+far.toFixed(1)});
  }
}finally{physics.dispose();}
