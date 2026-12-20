import * as THREE from 'three';

/** Admit a single shared set before driving. No map swaps during streaming. */
export function loadRoadMaterial({loader=new THREE.TextureLoader(),compact=false}={}){
 const pending=[],maps={};
 for(const [key,file,color] of [['color','color.webp',true],['normal','normal.webp',false],['surface','surface.webp',false]]){
  let ready,failed;pending.push(new Promise((resolve,reject)=>{ready=resolve;failed=reject;}));
  const texture=loader.load('/assets/road-pbr/'+(compact?'drive/':'')+file,ready,undefined,failed);
  texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=16;
  texture.minFilter=THREE.LinearMipmapLinearFilter;maps[key]=texture;
 }
 return {...maps,ready:Promise.all(pending),dispose(){Object.values(maps).forEach(t=>t.dispose());}};
}
