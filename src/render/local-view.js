import {context,highpModelViewMatrix,highpModelNormalViewMatrix} from 'three/tsl';

/** Keep small rigid details steady tens of kilometres from the origin. Compose
 * view × model in JS double precision before uploading the small relative matrix.
 * This applies only to the owned vehicle, never the world's instance batches.
 * Skinned children must first have their palette rebased with localizeSkin(). */
export function configureLocalView(root){
 const seen=new Set();
 root.traverse(object=>{
  if(!object.isMesh||object.isInstancedMesh||object.isBatchedMesh)return;
  if(object.isSkinnedMesh&&!object.userData.localSkinAnchor)throw Error('Local view requires a local skin palette');
  for(const material of Array.isArray(object.material)?object.material:[object.material]){
   if(seen.has(material))continue;seen.add(material);
   material.contextNode=context({...material.contextNode?.value,modelViewMatrix:highpModelViewMatrix,modelNormalViewMatrix:highpModelNormalViewMatrix});
   material.needsUpdate=true;
  }
 });
 return seen.size;
}
