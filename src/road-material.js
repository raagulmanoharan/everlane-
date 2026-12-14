import * as THREE from 'three';

/** One admitted 2K set shared by every highway chunk; never loaded on streaming. */
export function loadRoadMaterial({loader=new THREE.TextureLoader()}={}){
 const pending=[],maps={};
 for(const [key,file,color] of [['color','color.webp',true],['normal','normal.webp',false],['surface','surface.webp',false]]){
  let ready,failed;pending.push(new Promise((resolve,reject)=>{ready=resolve;failed=reject;}));
  const texture=loader.load('/assets/road-pbr/'+file,ready,undefined,failed);
  texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=16;
  texture.minFilter=THREE.LinearMipmapLinearFilter;maps[key]=texture;
 }
 return {...maps,ready:Promise.all(pending),dispose(){Object.values(maps).forEach(t=>t.dispose());}};
}
