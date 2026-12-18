// A06 uses the regular left arm and the existing ignition barrel. The right
// hand must stay on the wheel, including after a skip on the starter frame.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {createDriver} from '../src/driver.js';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=readFileSync('public/assets/anonymous-driver/model.glb');
const asset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const {steering}=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const cabin=new Group(),barrel=new Group(),camera=new PerspectiveCamera();
cabin.add(barrel);barrel.position.set(.157,.831,-.66);
const driver=await createDriver({cabin,camera,steering,asset});
cabin.position.set(-30500,77,-44150);cabin.rotation.set(-.03,.85,.02);
cabin.updateMatrixWorld(true);
const local=bone=>cabin.worldToLocal(driver.root.getObjectByName('Bip01_'+bone).getWorldPosition(new Vector3()));
let maximum=0;
for(const steeringAngle of [0,.53,-.94]){
  driver.update(steeringAngle);
  const left=local('L_Hand'),right=local('R_Hand');
  for(const angle of [.43,.06,-.39,-.83,-.55,-.13]){
    barrel.rotation.z=angle;
    for(const weight of [.1,.3,.6,.85,1]){
      driver.update(steeringAngle,.016,null,barrel,weight);
      assert.ok(local('R_Hand').distanceTo(right)<.0001);
    }
    const grip=local('L_Finger02').lerp(local('L_Finger22'),.5);
    const error=grip.distanceTo(barrel.position.clone().add(new Vector3(0,0,.028)));
    maximum=Math.max(error,maximum);
    driver.update(steeringAngle);
    assert.ok(local('L_Hand').distanceTo(left)<.0001,'skip must release the barrel and restore the steering grip');
  }
}
console.log('A06 maximum left grip offset in mm',maximum*1000);
assert.ok(maximum<.006);
