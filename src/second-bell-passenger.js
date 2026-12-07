import {AnimationMixer,Group,Matrix4,Plane,Vector3} from 'three';
import {ClippingGroup} from 'three/webgpu';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {localizeSkin} from './local-skin.js';
import {configureLocalView} from './render/local-view.js';
const asset='/assets/second-bell/character/june.glb';
export const JUNE_SEAT=Object.freeze({x:-.390,y:.202,z:.653,scale:.0084,floor:.326,lookYaw:2.30,lookPitch:.015});
export function checkJuneStock(gltf){
 let skins=0,triangles=0;gltf?.scene?.traverse(node=>{if(node.isSkinnedMesh){skins++;triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;}});
 const clip=gltf?.animations?.find(a=>a.name==='Armature'&&a.duration>=9&&a.tracks?.length>0);
 if(!clip||skins!==2||triangles>4500)throw Error('The licensed seated passenger asset is incomplete');
 return {clip,skins,triangles};
}
export function createJunePassenger({scene,cabin,poseSource,bench,load=()=>new GLTFLoader().loadAsync(asset)}){
 const waiting=new Group(),rear=new ClippingGroup(),seatFloor=new Plane(new Vector3(0,1,0),-JUNE_SEAT.floor),worldFloor=seatFloor.clone(),pose=new Matrix4();
 waiting.position.set(bench.x,bench.y,bench.z);waiting.rotation.y=bench.yaw;scene.add(waiting);
 rear.position.set(JUNE_SEAT.x,JUNE_SEAT.y,JUNE_SEAT.z);rear.rotation.y=Math.PI;rear.clippingPlanes=[worldFloor];cabin.add(rear);
 let loading,mixer,root,action,failed=false,destroyed=false,seat='none',triangles=0,skins=0;
 const mount=(parent,actual)=>{if(seat===actual||!root)return;seat=actual;if(parent)parent.add(root);else root.removeFromParent();};
 return {
  warm(){
   if(!loading&&!destroyed)loading=load().then(gltf=>{
    if(destroyed)return;const checked=checkJuneStock(gltf);
    root=gltf.scene;root.name='June: CDmir stock seated passenger';root.scale.setScalar(JUNE_SEAT.scale);root.updateMatrixWorld(true);
    localizeSkin(root,root);configureLocalView(root);
    root.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;}});
    skins=checked.skins;triangles=checked.triangles;mixer=new AnimationMixer(root);action=mixer.clipAction(checked.clip);action.play();mixer.setTime(.08);
   }).catch(()=>{failed=true;});
   return loading;
  },
  update(dt,{riding,close,left}){
   if(destroyed)return;
   if(close||riding)this.warm();
   if(!root)return;
   if(riding){
    mount(rear,'rear-left');
    pose.compose(poseSource.position,poseSource.quaternion,poseSource.scale);
    worldFloor.copy(seatFloor).applyMatrix4(pose);
   }else if(close&&!left){mount(waiting,'turnout-bench');}
   else mount(null,'none');
   if(seat!=='none'&&dt>0)mixer.update(Math.min(dt,.1));
  },
  dispose(){
   destroyed=true;if(action)action.stop();if(root){mixer?.uncacheRoot(root);root.removeFromParent();root.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){m.map?.dispose();m.normalMap?.dispose();m.dispose();}});}
   waiting.removeFromParent();rear.removeFromParent();
  },
  get state(){return {ready:!!mixer,failed,seat,triangles,skins};}
 };
}
