import * as THREE from 'three';
import {applyArchitecturalSampling} from './render/surface-nodes.js';

// Provider dimensions in metres. Courses/grain remain continuous; only
// amorphous mineral finishes use blended offsets to hide repetition.
export const ARCHITECTURE_SURFACES=Object.freeze({
 concrete:{metresPerTile:1.15,normalStrength:.65,stochastic:true,albedoGain:2.2},
 plaster:{metresPerTile:1.8,normalStrength:.55,stochastic:true},
 brick:{metresPerTile:2.5,normalStrength:.85,stochastic:false},
 metal:{metresPerTile:1,normalStrength:.30,stochastic:true,colorSaturation:.22},
 slate:{metresPerTile:3,normalStrength:.75,stochastic:false},
 wood:{metresPerTile:2,normalStrength:.65,stochastic:false},
 stone:{metresPerTile:2.7,normalStrength:.65,stochastic:true},
});

/** One world-owned set, preloaded before driving. Existing wood/rock maps
 * are borrowed, never copied or disposed here. No chunk creates textures. */
export function loadArchitectureMaterials({wood,stone,loader=new THREE.TextureLoader()}={}){
 const owned=[],pending=[],surfaces={wood,stone};
 for(const family of ['concrete','plaster','brick','metal','slate']){
  const maps={metresPerTile:ARCHITECTURE_SURFACES[family].metresPerTile,albedoGain:ARCHITECTURE_SURFACES[family].albedoGain??1};
  for(const channel of ['color','normal','surface']){
   let resolve,reject;pending.push(new Promise((a,b)=>{resolve=a;reject=b;}));
   const map=loader.load(`/assets/architecture-pbr/${family}-${channel}.jpg`,resolve,undefined,reject);
   map.name=`architecture/${family}/${channel}`;
   map.colorSpace=channel==='color'?THREE.SRGBColorSpace:THREE.NoColorSpace;
   map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8;
   map.minFilter=THREE.LinearMipmapLinearFilter;
   maps[channel]=map;owned.push(map);
  }
  surfaces[family]=maps;
 }
 let disposed=false;
 return {surfaces,ready:Promise.all(pending),
  apply(material,family,options={}){
   const maps=surfaces[family],profile=ARCHITECTURE_SURFACES[family];
   if(!maps?.color||!maps.normal||!profile)throw Error(`Missing architectural surface: ${family}`);
   material.map=maps.color;material.normalMap=maps.normal;
   material.normalScale=new THREE.Vector2(profile.normalStrength,profile.normalStrength);
   material.roughnessMap=maps.surface||maps.roughness;
   material.metalnessMap=family==='metal'?maps.surface:null;
   material.bumpMap=null; // Colour photographs are not height maps.
   material.roughness=options.roughness??.92;
   material.metalness=family==='metal'?(options.metalness??.85):0;
   // Keep the authored palette without multiplying a scanned albedo by the
   // old, already-dark approximation of that albedo a second time.
   if(!material.userData.architecturalPBR)material.color.lerp(new THREE.Color(1,1,1),family==='metal'?.04:.35);
   material.userData.architecturalPBR={family,...profile,packedSurface:!!maps.surface,...options};
   applyArchitecturalSampling(material,material.userData.architecturalPBR);
   return material;
  },
  dispose(){if(disposed)return;disposed=true;owned.forEach(t=>t.dispose());},
 };
}
