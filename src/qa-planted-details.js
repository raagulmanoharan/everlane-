import * as THREE from 'three';

/** QA-only coordinates from rendered plant geometry, for honest side/root views.
 * No placement overrides: these are the roots already present in the scene.
 */
export function surveyPlantedDetails(scene,camera,limit=48){
 scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const records=[];
 scene.traverseVisible(object=>{
  if(!object.isMesh||object.isInstancedMesh)return;
  for(const root of object.geometry?.userData.reclaimedRoots||[]){
   if(!Array.isArray(root.position))continue;
   const position=new THREE.Vector3().fromArray(root.position).applyMatrix4(object.matrixWorld),ndc=position.clone().project(camera);
   records.push({kind:root.kind,form:root.form,height:root.height,position:position.toArray(),distance:position.distanceTo(camera.position),
    normal:root.normal?new THREE.Vector3().fromArray(root.normal).transformDirection(object.matrixWorld).toArray():undefined,
    projected:ndc.toArray(),inFrame:Math.abs(ndc.x)<=1&&Math.abs(ndc.y)<=1&&ndc.z>=-1&&ndc.z<=1,
    name:object.name,material:object.material?.type,alphaTest:object.material?.alphaTest,map:!!object.material?.map,
    triangles:object.geometry.index?object.geometry.index.count/3:object.geometry.attributes.position.count/3});
  }
 });
 records.sort((a,b)=>Number(b.inFrame)-Number(a.inFrame)||a.distance-b.distance);
 return {total:records.length,visibleRoots:records.filter(r=>r.inFrame).length,roots:records.slice(0,Math.max(0,Math.min(200,limit)))};
}
