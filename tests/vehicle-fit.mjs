import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {fitVehicleMirrors,positionVehicleModel} from '../src/vehicle-fit.js';
import {mirrorApertures} from '../src/mirror-apertures.js';
import {createPhysics} from '../src/physics.js';

const source=JSON.parse(fs.readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url)));
const metadata=structuredClone(source),{anchor}=fitVehicleMirrors(metadata);
const wind=metadata.windshield,origin=new THREE.Vector3().fromArray(wind.center),out=new THREE.Vector3().fromArray(wind.normalOut);
const signed=p=>p.clone().sub(origin).dot(out);
assert(signed(anchor)<-.015,'the mount belongs inside the windshield');
const rear=metadata.surfaces.rearMirror,c=new THREE.Vector3().fromArray(rear.center),u=new THREE.Vector3().fromArray(rear.u),v=new THREE.Vector3().fromArray(rear.v),n=new THREE.Vector3().fromArray(rear.normal);
const distances=mirrorApertures.rearMirror.map(p=>signed(c.clone().addScaledVector(u,p[0]).addScaledVector(v,p[1]).addScaledVector(n,p[2])));
assert(Math.max(...distances)<-.01,'the complete reflective face must stay behind the glass');
for(const name of Object.keys(metadata.surfaces).filter(name=>name.endsWith('Mirror'))){
  const surface=metadata.surfaces[name],normal=new THREE.Vector3().fromArray(surface.normal),x=new THREE.Vector3().fromArray(surface.u),y=new THREE.Vector3().fromArray(surface.v);
  assert(Math.abs(normal.dot(x))<1e-8&&Math.abs(normal.dot(y))<1e-8&&Math.abs(x.dot(y))<1e-8);
}

const evidence=[];
for(const [a,b] of [[0,0],[.08,.15],[-.12,-.16]]){
  const heightAt=(x,z)=>a*x+b*z;
  const physics=await createPhysics({heightAt,roadSurfaceAt:heightAt,roadCenter:()=>0},0,0,source.vehicleConfig);
  try{
    for(let i=0;i<180;i++)physics.step(1/60,new Set(['brake']));
    const p=physics.body.translation(),q=physics.body.rotation(),body=new THREE.Vector3(p.x,p.y,p.z),rotation=new THREE.Quaternion(q.x,q.y,q.z,q.w);
    const model=positionVehicleModel(new THREE.Vector3(),body,rotation,source.bodyToModelY);
    const normal=new THREE.Vector3(-a,1,-b).normalize(),clearances=[];
    for(const w of physics.wheelState().wheels){
      assert(w.contact);
      const local=new THREE.Vector3(w.connection.x,w.connection.y-w.suspensionLength-source.bodyToModelY,w.connection.z);
      const rendered=local.applyQuaternion(rotation).add(model);
      const physical=new THREE.Vector3(w.connection.x,w.connection.y-w.suspensionLength,w.connection.z).applyQuaternion(rotation).add(body);
      assert(rendered.distanceTo(physical)<1e-7,'rendered and physical wheel centers must agree on slopes');
      const clearance=rendered.dot(normal)-w.radius;
      assert(Math.abs(clearance)<.025,'the visible tire must meet its contact plane');clearances.push(clearance);
    }
    evidence.push({slope:[a,b],clearances});
  }finally{physics.dispose();}
}
console.log({passed:true,mirrorClearance:Math.min(...distances.map(d=>-d)),evidence});
