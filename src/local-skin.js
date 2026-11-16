import {DetachedBindMode,Matrix4,Vector4} from 'three';

/** Owned driver's palette in cabin coordinates. Default attached skinning packs
 * world translations into float32 bones, then subtracts the same large values
 * in the vertex shader. Relative matrices remove that cancellation before upload.
 * Bone hierarchy/IK stay in world space; no Three prototypes or physics change. */
export function localizeSkin(root,anchor){
 const skeletons=new Set();
 root.traverse(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  const skeleton=mesh.skeleton;
  if(!skeletons.has(skeleton)){
   skeletons.add(skeleton);
   const inverse=new Matrix4(),local=new Matrix4(),identity=new Matrix4();
   skeleton.update=function(){
    inverse.copy(anchor.matrixWorld).invert();
    for(let i=0;i<this.bones.length;i++){
     local.multiplyMatrices(inverse,this.bones[i]?.matrixWorld||identity).multiply(this.boneInverses[i]);
     local.toArray(this.boneMatrices,i*16);
    }
    if(this.boneTexture)this.boneTexture.needsUpdate=true;
   };
  }
  // The mesh has its own imported/seated transform below the cabin. Cancel
  // that transform in the palette basis too, otherwise it gets applied twice.
  mesh.bindMode=DetachedBindMode;
  const updateMatrixWorld=mesh.updateMatrixWorld,updateWorldMatrix=mesh.updateWorldMatrix;
  const refreshBind=()=>mesh.bindMatrixInverse.copy(mesh.matrixWorld).invert().multiply(anchor.matrixWorld);
  mesh.updateMatrixWorld=function(force){updateMatrixWorld.call(this,force);refreshBind();};
  mesh.updateWorldMatrix=function(parents,children){updateWorldMatrix.call(this,parents,children);refreshBind();};
  refreshBind();
  mesh.userData.localSkinAnchor=anchor.uuid;
  // Keep CPU bounds/raycast/getVertexPosition consistent with the GPU palette.
  const indices=new Vector4(),weights=new Vector4(),base=new Vector4(),v=new Vector4(),inverse=new Matrix4(),matrix=new Matrix4();
  mesh.applyBoneTransform=function(index,target){
   indices.fromBufferAttribute(this.geometry.attributes.skinIndex,index);weights.fromBufferAttribute(this.geometry.attributes.skinWeight,index);
   base.set(target.x,target.y,target.z,target.isVector4?target.w:1).applyMatrix4(this.bindMatrix);
   if(target.isVector4)target.set(0,0,0,0);else target.set(0,0,0);
   inverse.copy(anchor.matrixWorld).invert();
   for(let i=0;i<4;i++){
    const weight=weights.getComponent(i);if(!weight)continue;const bone=indices.getComponent(i);
    matrix.multiplyMatrices(inverse,this.skeleton.bones[bone].matrixWorld).multiply(this.skeleton.boneInverses[bone]);
    target.addScaledVector(v.copy(base).applyMatrix4(matrix),weight);
   }
   if(target.isVector4)target.w=base.w;
   return target.applyMatrix4(this.bindMatrixInverse);
  };
 });
 return skeletons.size;
}
