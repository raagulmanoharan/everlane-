// CPU cost only. No simulated GPU timers. Run with a quiet machine.
import assert from 'node:assert/strict';
import * as T from 'three';
import {GROUND_DETAIL} from '../src/groundcover-profile.js';
import {installPlantVisibility} from '../src/render/plant-visibility.js';

const {capacity,forms,reserve}=GROUND_DETAIL;
const camera=new T.PerspectiveCamera(58,16/9,.04,12000);
camera.coordinateSystem=T.WebGPUCoordinateSystem;
camera.updateProjectionMatrix();
const geometry=new T.BoxGeometry(.75,.6,.75),material=new T.MeshBasicMaterial();
const rows=Array.from({length:forms},(_,form)=>{
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  const mat=new T.Matrix4(),tint=new T.Color();
  for(let i=0;i<capacity;i++){
    const distance=Math.sqrt((i+.5)/capacity)*reserve,angle=i*2.399963+form;
    mat.makeRotationY(angle).setPosition(Math.cos(angle)*distance,0,Math.sin(angle)*distance);
    mesh.setMatrixAt(i,mat);
    mesh.setColorAt(i,tint.setRGB(i/capacity,.23,.1));
  }
  installPlantVisibility(mesh);
  return {mesh,transforms:mesh.instanceMatrix.array.slice(),colors:mesh.instanceColor.array.slice()};
});

function sample(rebuild,index){
  camera.rotation.y=index*.005;
  camera.updateMatrixWorld();
  if(rebuild)for(const {mesh,transforms,colors} of rows){
    mesh.instanceMatrix.array.set(transforms);mesh.instanceColor.array.set(colors);
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  }
  const t=performance.now();
  let submitted=0;
  for(const {mesh} of rows){
    mesh.onBeforeRender(null,null,camera);submitted+=mesh.count;mesh.onAfterRender();
  }
  const ms=performance.now()-t;
  assert(submitted>0&&submitted<capacity*forms);
  return ms;
}
const publish=[],cached=[];
for(let i=0;i<600;i++){
 const first=sample(true,i*6);
 if(i>=100)publish.push(first);
 for(let k=1;k<6;k++){
  const reuse=sample(false,i*6+k);
  if(i>=100)cached.push(reuse);
 }
}
function stats(values){
 values.sort((a,b)=>a-b);
 return {samples:values.length,medianMs:values[values.length>>1],p95Ms:values[Math.ceil(.95*values.length)-1]};
}
console.log(JSON.stringify({node:process.version,forms,capacity,description:'Three full grass pools. CPU render hooks only. Source copies, matrix setup and GPU work excluded.',publish:stats(publish),cached:stats(cached)},null,2));
