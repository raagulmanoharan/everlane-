import {MeshPhysicalNodeMaterial} from './render/materials.js';

import * as THREE from 'three';
import {applyWaterSpectrum,applyWaterSky} from './render/water-nodes.js';

// One surface model for estuary, rivers, local lakes and landmark basins.
// Heights are normal-only: water queries/recovery and bridge clearance retain
// the authored level. Five waves and one shared tiny normal field add no scene
// pass. The irregular field prevents a small Fourier set reading as long combs.
export const WATER_WAVES=Object.freeze([
 Object.freeze({kx:.17,kz:.11,speed:-.31,amplitude:.075}),
 Object.freeze({kx:.53,kz:-.31,speed:.62,amplitude:.055}),
 Object.freeze({kx:1.87,kz:.63,speed:-1.04,amplitude:.022}),
 Object.freeze({kx:-4.3,kz:3.1,speed:1.61,amplitude:.009}),
 Object.freeze({kx:10.7,kz:2.6,speed:-2.38,amplitude:.0021}),
]);
export const WATER_BUDGET=Object.freeze({waves:WATER_WAVES.length,textures:1,textureSize:128,textureBytesWithMips:87380,sharedSkyCacheReads:2,additionalPasses:0,maximumHeight:WATER_WAVES.reduce((n,w)=>n+w.amplitude,0)*1.35});
const clamp=v=>Math.max(0,Math.min(1,v));
export function createWaterRippleNormals(size=WATER_BUDGET.textureSize){
 // Build the directional spectrum once, on the CPU. Integer wave vectors
 // close on the tile boundaries. Unlike lattice noise, their derivatives
 // have no preferred rows or columns. The two slopes share one scale.
 const field=new Float32Array(size*size*4),data=new Uint8Array(field.length);
 let seed=3917;
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const sine=Float32Array.from({length:size},(_,i)=>Math.sin(i*Math.PI*2/size));
 const cosine=Float32Array.from({length:size},(_,i)=>Math.cos(i*Math.PI*2/size));
 for(let wave=0;wave<80;wave++){
  const swell=wave<64;
  const bearing=.34+(random()-.5)*(swell?1.93:Math.PI);
  const cycles=swell?4*Math.pow(10,random()):1+random()*4;
  const kx=Math.round(Math.cos(bearing)*cycles),kz=Math.round(Math.sin(bearing)*cycles);
  const scale=1/Math.hypot(kx,kz),phase=Math.floor(random()*size);
  for(let z=0;z<size;z++){
   let j=((phase+z*kz)%size+size)%size;
   for(let x=0;x<size;x++,j=(j+kx+size)%size){
    const i=(z*size+x)*4;
    if(swell){
     const slope=cosine[j]*scale;
     field[i]+=kx*slope;field[i+1]+=kz*slope;
     field[i+2]+=sine[j]*scale;
    }else field[i+3]+=sine[j];
   }
  }
 }
 // RG = slope, B = corresponding signed height, A = slower gust envelope.
 // Linear filtering therefore flattens short waves without moving the mean.
 const energy=[0,0,0,0];
 for(let i=0;i<field.length;i++)energy[i%4]+=field[i]*field[i];
 energy[0]=energy[1]=Math.max(energy[0],energy[1]);
 const gain=energy.map(e=>.125*size/Math.sqrt(e));
 for(let i=0;i<field.length;i++)data[i]=Math.round(clamp(field[i]*gain[i%4]+.5)*255);
 const texture=new THREE.DataTexture(data,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;texture.name='Shared wind ripple gradients';return texture;
}
export function createWaterUniforms(){return{materials:new Set(),waterClock:{value:0},waterWind:{value:.3},waterRain:{value:0},waterRipple:{value:createWaterRippleNormals()},waterSkyEnabled:{value:0},waterSkyPrevious:{value:null},waterSkyCurrent:{value:null},waterSkyBlend:{value:1},waterSkySun:{value:new THREE.Vector3(0,1,0)},waterSkyFogColor:{value:new THREE.Color()},waterSkyWeather:{value:.3},waterSkyMist:{value:.8},waterSkyLightning:{value:0},waterSkyLightningDirection:{value:new THREE.Vector3(0,.5,-1)}};}
// Bind once before the first scene render. Shared uniform objects follow cache
// publication, weather and time without per-frame copies or new GPU resources.
export function bindWaterSky(uniforms,skyUniforms){
 for(const [water,sky] of [['Previous','previousCloud'],['Current','currentCloud'],['Blend','cloudBlend'],['Sun','sun'],['FogColor','fogColor'],['Weather','weather'],['Mist','mist'],['Lightning','lightning'],['LightningDirection','lightningDirection']])uniforms['waterSky'+water]=skyUniforms[sky];
 uniforms.panorama=skyUniforms.panorama;
 uniforms.waterSkyEnabled.value=1;
 for(const material of uniforms.materials)applyWaterSky(material,uniforms);
}
export function disposeWaterUniforms(uniforms){uniforms?.waterRipple?.value.dispose();}
export function updateWaterWeather(uniforms,state={}){
 uniforms.waterClock.value=Number.isFinite(state.elapsed)?state.elapsed:0;
 uniforms.waterWind.value=clamp(state.wind??.3);
 uniforms.waterRain.value=clamp(state.rainIntensity??0);
}

// Pure CPU reference for bounded-amplitude and temporal-continuity checks.
// Gameplay samples the equivalent spectrum entirely on the GPU.
export function sampleWaterWaves(x,z,time,wind=.3){
 const drift=Math.sin(x*.011+z*.007+time*.019)*1.7+Math.sin(-x*.004+z*.013-time*.011)*.8;
 const strength=.55+clamp(wind)*.8;let height=0,dx=0,dz=0;
 for(const w of WATER_WAVES){const phase=x*w.kx+z*w.kz+time*w.speed+drift,amplitude=w.amplitude*strength; height+=Math.sin(phase)*amplitude;dx+=Math.cos(phase)*amplitude*w.kx;dz+=Math.cos(phase)*amplitude*w.kz;}
 return{height,dx,dz};
}
export function createWaterMaterial(uniforms=createWaterUniforms(),{persistent=false}={}){
 const material=new MeshPhysicalNodeMaterial({color:0x233138,metalness:0,roughness:.27,ior:1.333,specularIntensity:1,envMapIntensity:1,transparent:false,depthWrite:true,defines:{MATERIAL_RELIEF:1,...(persistent?{PERSISTENT_SCENERY:1}:{})}});
 // The general wear layer installs a clearcoat node even when its weight is
 // zero. Water has just one interface. Skip the duplicate sky and BRDF work.
 material.clearcoatNode=null;
 material.userData.surfaceRelief='water';
 material.userData.water={...WATER_BUDGET,uniforms,ior:1.333};
 applyWaterSpectrum(material,uniforms,WATER_WAVES);
 uniforms.materials.add(material);
 material.addEventListener('dispose',()=>uniforms.materials.delete(material));
 if(uniforms.waterSkyEnabled.value)applyWaterSky(material,uniforms);
 return material;
}

/** Attach already-known bathymetry while constructing static water geometry.
 * The callback uses the geometry's local X/Y/Z; callers own world transforms. */
export function setWaterDepth(geometry,depth){
 const p=geometry.attributes.position,values=new Float32Array(p.count);
 for(let i=0;i<p.count;i++)values[i]=Math.max(0,Math.min(32,typeof depth==='function'?depth(p.getX(i),p.getY(i),p.getZ(i),i):depth[i]??8));
 geometry.setAttribute('waterDepth',new THREE.BufferAttribute(values,1));return geometry;
}

/** A few static radial stations keep shallow-margin interpolation local. A
 * single centre-to-rim triangle otherwise smears it across an entire lake. */
export function createBasinWaterGeometry(radiusX,radiusZ,segments=96){
 const positions=[0,0,0],depth=[8],indices=[],rings=[.72,.94,.985,1];
 for(let ring=0;ring<rings.length;ring++)for(let i=0;i<segments;i++){
  const a=i/segments*Math.PI*2,r=rings[ring];positions.push(Math.sin(a)*radiusX*r,0,Math.cos(a)*radiusZ*r);
  depth.push(Math.min(8,(1-r)*Math.min(radiusX,radiusZ)*.12));
  const next=(i+1)%segments,index=1+ring*segments+i,following=1+ring*segments+next;
  if(!ring)indices.push(0,index,following);
  else{const inner=index-segments,innerNext=following-segments;indices.push(inner,index,innerNext,index,following,innerNext);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();setWaterDepth(g,depth);return g;
}
