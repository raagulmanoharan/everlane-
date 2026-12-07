import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// One static, sealed 5,414-triangle figure; no live rig, new lights or AI loop.
export function createSecondBellFigure(scene,world,anchors){
 let root=null,pending=null,disposed=false,error=null;
 const release=asset=>{const geometries=new Set(),materials=new Set(),textures=new Set();asset.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});asset.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());};
 function prepare(){
  if(pending||disposed)return;
  pending=new GLTFLoader().loadAsync('/assets/june/model.glb?v=1.0.0').then(asset=>{
   if(disposed){release(asset.scene);return;}
   root=asset.scene;root.name='June — Return Crossing';
   const p=anchors.figure;root.position.set(p.x,world.groundHeightAt(p.x,p.z),p.z);
   root.rotation.y=Math.atan2(p.x-anchors.bay.x,p.z-anchors.bay.z);
   root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;}});
   root.updateMatrixWorld(true);root.visible=false;scene.add(root);
  }).catch(e=>{error=e.message;});
 }
 return {update(position,story){
  const distance=Math.hypot(position.x-anchors.bay.x,position.z-anchors.bay.z);
  if(distance<650&&!story.riding&&!story.quiet)prepare();
  if(root)root.visible=distance<360&&!story.riding&&!story.quiet;
 },get state(){return {ready:!!root,visible:!!root?.visible,position:root?.position.toArray()??null,triangles:5414,error};},
 dispose(){disposed=true;if(root)release(root);root=null;}};
}
