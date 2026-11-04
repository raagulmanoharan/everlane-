import * as THREE from 'three';
import {SKY_RADIANCE_GLSL} from './sky-radiance.js';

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
 const field=new Float32Array(size*size*2),data=new Uint8Array(size*size*4),wrap=(v,p)=>((v%p)+p)%p;
 const hash=(x,z,p,salt)=>{let h=Math.imul(wrap(x,p),374761393)^Math.imul(wrap(z,p),668265263)^salt;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;};
 const noise=(x,z,period,salt)=>{const ix=Math.floor(x),iz=Math.floor(z);let u=x-ix,v=z-iz;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=hash(ix,iz,period,salt),b=hash(ix+1,iz,period,salt),c=hash(ix,iz+1,period,salt),d=hash(ix+1,iz+1,period,salt);return(a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;};
 for(let z=0;z<size;z++)for(let x=0;x<size;x++)for(let channel=0;channel<2;channel++){
  let h=0;for(const [period,weight]of [[4,.52],[8,.29],[16,.14],[32,.05]])h+=noise((x+.5)/size*period,(z+.5)/size*period,period,3917+channel*15137)*weight;
  field[(z*size+x)*2+channel]=h;
 }
 const at=(x,z,c)=>field[(wrap(z,size)*size+wrap(x,size))*2+c];
 for(let z=0;z<size;z++)for(let x=0;x<size;x++)for(let c=0;c<2;c++){
  const dx=(at(x+1,z,c)-at(x-1,z,c))*5,dz=(at(x,z+1,c)-at(x,z-1,c))*5,i=(z*size+x)*4+c*2;
  data[i]=Math.round(clamp(dx*.5+.5)*255);data[i+1]=Math.round(clamp(dz*.5+.5)*255);
 }
 const texture=new THREE.DataTexture(data,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;texture.name='Shared wind ripple gradients';return texture;
}
export function createWaterUniforms(){return{waterClock:{value:0},waterWind:{value:.3},waterRain:{value:0},waterRipple:{value:createWaterRippleNormals()},waterSkyEnabled:{value:0},waterSkyPrevious:{value:null},waterSkyCurrent:{value:null},waterSkyBlend:{value:1},waterSkySun:{value:new THREE.Vector3(0,1,0)},waterSkyFogColor:{value:new THREE.Color()},waterSkyWeather:{value:.3},waterSkyMist:{value:.8},waterSkyLightning:{value:0},waterSkyLightningDirection:{value:new THREE.Vector3(0,.5,-1)}};}
// Bind once before the first scene render. Shared uniform objects follow cache
// publication, weather and time without per-frame copies or new GPU resources.
export function bindWaterSky(uniforms,skyUniforms){
 for(const [water,sky] of [['Previous','previousCloud'],['Current','currentCloud'],['Blend','cloudBlend'],['Sun','sun'],['FogColor','fogColor'],['Weather','weather'],['Mist','mist'],['Lightning','lightning'],['LightningDirection','lightningDirection']])uniforms['waterSky'+water]=skyUniforms[sky];
 uniforms.waterSkyEnabled.value=1;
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
function spectrumGLSL(){return WATER_WAVES.map(w=>`waterWave(p,vec2(${w.kx.toFixed(4)},${w.kz.toFixed(4)}),${w.speed.toFixed(4)},${w.amplitude.toFixed(4)},drift)`).join('+');}

export function createWaterMaterial(uniforms=createWaterUniforms(),{persistent=false}={}){
 const material=new THREE.MeshPhysicalMaterial({color:0x233138,metalness:0,roughness:.27,ior:1.333,specularIntensity:1,envMapIntensity:1,transparent:false,depthWrite:true,defines:{MATERIAL_RELIEF:1,...(persistent?{PERSISTENT_SCENERY:1}:{})}});
 // Some small authored pools need no shallow margin. The renderer's normal
 // default-attribute contract supplies deep water instead of stale vertex data.
 material.defaultAttributeValues={waterDepth:[8]};
 material.userData.surfaceRelief='water';
 material.userData.water={...WATER_BUDGET,uniforms,ior:1.333};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nattribute float waterDepth;varying float vWaterDepth;varying vec3 vWaterWorld;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvWaterWorld=(modelMatrix*vec4(position,1.)).xyz;vWaterDepth=waterDepth;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 vWaterWorld;varying float vWaterDepth;
   uniform float waterClock,waterWind,waterRain;uniform sampler2D waterRipple;
   uniform sampler2D waterSkyPrevious,waterSkyCurrent;
   uniform float waterSkyEnabled,waterSkyBlend,waterSkyWeather,waterSkyMist,waterSkyLightning;
   uniform vec3 waterSkySun,waterSkyFogColor,waterSkyLightningDirection;
   ${SKY_RADIANCE_GLSL}
   vec2 waterWave(vec2 p,vec2 k,float speed,float amplitude,float drift){
    float phase=dot(p,k)+waterClock*speed+drift;
    // Remove only sub-pixel waves, so grazing water stays stable in motion.
    float resolved=1.-smoothstep(.65,2.8,fwidth(phase));
    return k*cos(phase)*amplitude*resolved;
   }`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    float waterShallow=exp(-max(vWaterDepth,0.)*.85);
    // Slight suspended-earth colour, never a bright uniform foam outline.
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.027,.022),waterShallow*.32);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 p=vWaterWorld.xz;
    float drift=sin(dot(p,vec2(.011,.007))+waterClock*.019)*1.7+sin(dot(p,vec2(-.004,.013))-waterClock*.011)*.8;
    vec2 gradient=(${spectrumGLSL()})*(.55+waterWind*.8)*.30;
    mat2 turn=mat2(.8,-.6,.6,.8);
    vec2 rippleA=texture2D(waterRipple,p*.039+vec2(waterClock*.009,-waterClock*.004)).rg*2.-1.;
    vec2 rippleB=texture2D(waterRipple,turn*p*.071+vec2(-waterClock*.006,waterClock*.012)).ba*2.-1.;
    gradient+=(rippleA+turn*rippleB*.72)*(.27+waterWind*.13+waterRain*.035);
    gradient*=.45+.55*smoothstep(0.,1.4,max(vWaterDepth,0.));
    normal=normalize(normal-mat3(viewMatrix)*vec3(gradient.x,0.,gradient.y));
   `)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(.22+waterWind*.075+waterRain*.045+waterShallow*.055,.22,.40);
   `)
   .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
    if(waterSkyEnabled>.5){
     // Replace only the water's incoming specular sky radiance. Three's GGX
     // environment BRDF below still applies IOR=1.333 Fresnel and roughness;
     // no emissive/albedo lift or added ambient light enters the scene.
     vec3 waterReflection=reflect(-geometryViewDir,geometryNormal);
     waterReflection=normalize(mix(waterReflection,geometryNormal,material.roughness*material.roughness));
     vec3 waterSkyDirection=inverseTransformDirection(waterReflection,viewMatrix);
     vec2 waterSkyUv=vec2(atan(waterSkyDirection.x,-waterSkyDirection.z)/6.28318530718+.5,asin(clamp(waterSkyDirection.y,0.,1.))/1.57079632679);
     vec4 waterSkyField=mix(texture2D(waterSkyPrevious,waterSkyUv),texture2D(waterSkyCurrent,waterSkyUv),waterSkyBlend);
     radiance=scenicSkyRadiance(waterSkyDirection,normalize(waterSkySun),waterSkyFogColor,waterSkyField,waterSkyWeather,waterSkyMist,waterSkyLightning,waterSkyLightningDirection);
    }
   `);
 };
 material.customProgramCacheKey=()=>`county-dielectric-water-v2:${persistent?1:0}`;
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
