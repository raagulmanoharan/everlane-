import * as THREE from 'three';

/** The model datum is an offset in the chassis frame, including on slopes. */
export function positionVehicleModel(target,position,rotation,bodyToModelY){
  return target.set(0,bodyToModelY,0).applyQuaternion(rotation).add(position);
}

/** Aim the uploaded mirror housings without moving the cabin mirror outside. */
export function fitVehicleMirrors(metadata){
  const fits=['rearMirror','leftMirror','rightMirror'].map(name=>{
    const def=metadata.surfaces[name],oldCenter=new THREE.Vector3().fromArray(def.center),center=oldCenter.clone();
    const toEye=new THREE.Vector3().fromArray(metadata.driverEye).sub(center).normalize();
    const behind=new THREE.Vector3(name==='leftMirror'?-.20:name==='rightMirror'?.20:0,-.015,1).normalize();
    const normal=toEye.add(behind).normalize(),rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3().fromArray(def.normal),normal);
    def.normal=normal.toArray();def.u=new THREE.Vector3().fromArray(def.u).applyQuaternion(rotation).toArray();def.v=new THREE.Vector3().fromArray(def.v).applyQuaternion(rotation).toArray();
    return {name,oldCenter,center,rotation};
  });
  const wind=metadata.windshield;
  // Follow the actual upper windshield edge, with the pad on its cabin side.
  const anchor=new THREE.Vector3().fromArray(wind.center)
    .addScaledVector(new THREE.Vector3().fromArray(wind.v),wind.height*.5-.04)
    .addScaledVector(new THREE.Vector3().fromArray(wind.normalOut),-.018);
  return {fits,anchor};
}
