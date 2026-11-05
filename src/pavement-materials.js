import * as THREE from 'three';
import Alea from 'alea';
import {configureSnowMaterial} from './snow.js';
import {configureStructuralSampling} from './structural-material-sampling.js';

/** Two reusable material sets; never regenerate maps per parcel or streamed chunk. */
export function createPavementMaterials(uniforms){
 const textures=[],materials=[];
 const make=(kind)=>{
  const n=512,r=Alea('weathered-pavement-v2',kind),canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#a5a5a5';ctx.fillRect(0,0,n,n);
  // Shallow, irregular fractures. Keep ends inside the tile, so repeat seams cannot reveal them.
  for(let i=0;i<(kind==='concrete'?7:12);i++){
   let x=25+r()*460,y=25+r()*460,a=r()*6.28;ctx.strokeStyle=i%3?'#777777':'#454545';ctx.lineWidth=.5+r()*1.3;ctx.beginPath();ctx.moveTo(x,y);
   for(let j=0;j<9;j++){a+=(r()-.5)*1.5;x=Math.max(10,Math.min(502,x+Math.cos(a)*(4+r()*8)));y=Math.max(10,Math.min(502,y+Math.sin(a)*(4+r()*8)));ctx.lineTo(x,y);}ctx.stroke();
  }
  const height=ctx.getImageData(0,0,n,n).data,albedo=new Uint8Array(n*n*4),bump=new Uint8Array(n*n*4),rough=new Uint8Array(n*n*4),fine=new Float32Array(n*n);
  // Correlated aggregate survives mip filtering much better than isolated
  // one-pixel noise. These temporary CPU cells alter the existing maps only.
  const cells=128,stones=Float32Array.from({length:cells*cells},()=>r());
  const stoneAt=(x,y)=>{
   const px=x/4,py=y/4,ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
   const at=(a,b)=>stones[((b+cells)%cells)*cells+(a+cells)%cells];
   return (at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;
  };
  for(let i=0;i<n*n;i++){
   const grain=r(),stone=kind==='asphalt'?stoneAt(i%n,Math.floor(i/n)):grain,pit=r()<.035,crack=height[i*4]/255,base=kind==='concrete'?153:75;
   const v=Math.max(0,Math.min(255,base+(stone-.5)*(kind==='concrete'?32:66)+(grain-.5)*(kind==='asphalt'?17:0)-(1-crack/.647)*60-(pit?23:0)));
   albedo.set([v,v*.99,v*.94,255],i*4);bump.set([height[i*4],height[i*4],height[i*4],255],i*4);
   const roughness=170+stone*67+grain*18;rough.set([roughness,roughness,roughness,255],i*4);fine[i]=kind==='asphalt'?stone*.30+grain*.12-(pit?.15:0):grain*.35-(pit?.15:0);
  }
  const normal=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const dx=fine[y*n+(x+1)%n]-fine[y*n+(x+n-1)%n],dy=fine[((y+1)%n)*n+x]-fine[((y+n-1)%n)*n+x],len=Math.hypot(dx,dy,1);
   normal.set([128-dx/len*127,128-dy/len*127,128+127/len,255],(y*n+x)*4);
  }
  const texture=(bytes,color=false)=>{const t=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;textures.push(t);return t;};
  const m=new THREE.MeshPhysicalMaterial({clearcoat:.48,clearcoatRoughness:.34,map:texture(albedo,true),normalMap:texture(normal),normalScale:new THREE.Vector2(kind==='asphalt'?.85:.5,kind==='asphalt'?.85:.5),bumpMap:texture(bump),bumpScale:.024,roughnessMap:texture(rough),roughness:.98});
  m.userData.pavementKind=kind;
  m.defaultAttributeValues={pavingSpan:[0,0]};
  // Insert material weathering before snow's final covering, including its
  // roughness. Keep the original shared snow and wetness uniforms live.
  configureSnowMaterial(m,uniforms.surfaceSnow);const before=m.onBeforeCompile;
  m.onBeforeCompile=shader=>{
   before.call(m,shader);
   shader.uniforms.pavementWet=uniforms.surfaceWetness;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPavingWorld;varying vec3 vPavingNormal;attribute vec2 pavingSpan;varying vec2 vPavingSpan;').replace('#include <uv_vertex>',`#include <uv_vertex>
    vPavingSpan=pavingSpan;
    vec4 pavingPosition=vec4(position,1.);vec3 pavingLocalNormal=normal;
    #ifdef USE_INSTANCING
    pavingPosition=instanceMatrix*pavingPosition;pavingLocalNormal=mat3(instanceMatrix)*pavingLocalNormal;
    #endif
    vPavingWorld=(modelMatrix*pavingPosition).xyz;
    vPavingNormal=normalize(mat3(modelMatrix)*pavingLocalNormal);
    vec3 pavingN=abs(vPavingNormal);
    vec2 pavingUv=(pavingN.y>max(pavingN.x,pavingN.z)?vPavingWorld.xz:pavingN.x>pavingN.z?vPavingWorld.zy:vPavingWorld.xy)/4.;
    #ifdef USE_MAP
    vMapUv=pavingUv;
    #endif
    #ifdef USE_NORMALMAP
    vNormalMapUv=pavingUv;
    #endif
    #ifdef USE_BUMPMAP
    vBumpMapUv=pavingUv;
    #endif
    #ifdef USE_ROUGHNESSMAP
    vRoughnessMapUv=pavingUv;
    #endif`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vPavingWorld;varying vec3 vPavingNormal;varying vec2 vPavingSpan;uniform float pavementWet;
    float pavingHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float pavingNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(pavingHash(i),pavingHash(i+vec2(1.,0.)),f.x),mix(pavingHash(i+vec2(0.,1.)),pavingHash(i+1.),f.x),f.y);}
    vec3 pavingReliefNormal(vec3 n,vec3 eye,vec2 slope,float facing){
     vec3 dx=dFdx(eye),dy=dFdy(eye),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1)*facing;
     vec3 changed=abs(det)*n-sign(det)*(slope.x*r1+slope.y*r2);
     return dot(changed,changed)>1.e-12?normalize(changed):n;
    }`)
   // Concrete is broken, damp and wind-scoured. A full uniform white snow
   // replacement erased every dirt/crack intervention on village approaches.
   // Reuse the existing material fields; keep smooth shared weather uniforms.
   .replace('float settled=settledSnow*snowUp*snowPatch;',kind==='concrete'?`float pavingSnowHold=clamp(.48+.62*pavingAge-pavingDeposits*.42-pavingMoss*.14,.38,1.);
    float settled=settledSnow*snowUp*snowPatch*pavingSnowHold;`:'float settled=settledSnow*snowUp*snowPatch;')
   .replace('diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.86,.86),settled);',kind==='concrete'?`vec3 pavingSnowColor=vec3(.72,.75,.74)*mix(.82,1.,pavingAge);
    diffuseColor.rgb=mix(diffuseColor.rgb,pavingSnowColor,settled);`:'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.86,.86),settled);')
   .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
    #ifdef USE_CLEARCOAT
    material.clearcoat*=pavementWet*mix(.18,.70,pavingWater)${m.userData.seasonalSnow?'*(1.-settled)':''};
    material.clearcoatRoughness=clamp(mix(.34+(pavingMeso-.5)*.16*pavingMesoAA,.15+pavingMeso*.07,pavingWater),.13,.52);
    ${kind==='concrete'?`material.clearcoat*=1.-pavingOrganic*.98;
    material.clearcoatRoughness=mix(material.clearcoatRoughness,.68,pavingOrganic);`:''}
    #endif`)
   .replace('#include <map_fragment>',`#include <map_fragment>
    vec3 pavingFace=abs(normalize(vPavingNormal));
    // Concrete is shared with bridge beams/supports. A pavement XZ field on
    // a wall became constant in height: a repeated curtain of black stripes.
    vec2 pavingP=${kind==='concrete'?'(pavingFace.y>max(pavingFace.x,pavingFace.z)?vPavingWorld.xz:pavingFace.x>pavingFace.z?vPavingWorld.zy:vPavingWorld.xy)':'vPavingWorld.xz'};
    float pavingUp=smoothstep(.65,.93,vPavingNormal.y);
    float pavingAge=pavingNoise(pavingP*.24),pavingDamp=smoothstep(.4,.8,pavingNoise(pavingP*.53+41.));
    float pavingFootprint=max(length(dFdx(pavingP)),length(dFdy(pavingP)));
    float pavingGrainAA=1.-smoothstep(.015,.085,pavingFootprint),pavingMesoAA=1.-smoothstep(.04,.18,pavingFootprint);
    float pavingGrain=pavingNoise(pavingP*41.3),pavingMeso=pavingNoise(pavingP*23.4);
    float pavingWater=smoothstep(.66,.86,pavingNoise(pavingP*.42+vec2(pavingMeso*.3,13.7)))*smoothstep(.4,.95,pavementWet);
    float pavingJoint=0.,pavingRift=0.,pavingMoss=0.,pavingDeposits=0.,pavingOrganic=0.;
    ${kind==='concrete'?`// Irregular eroded joints retain metre scale, without a pristine grid.
    vec2 wornP=pavingP+vec2(pavingNoise(pavingP*.91),pavingNoise(pavingP*.83+16.))*.035;
    vec2 slab=fract(wornP/vec2(1.25,1.7));vec2 seam=min(slab,1.-slab)*vec2(1.25,1.7);
    float jointDistance=min(seam.x,seam.y),chipWidth=.018+.052*smoothstep(.48,.78,pavingNoise(pavingP*5.2));
    pavingJoint=(1.-smoothstep(.004,chipWidth,jointDistance))*pavingUp;
    float fracture=abs(fract(dot(pavingP,vec2(.63,.21))+pavingNoise(pavingP*.74)*.19)-.5);
    pavingRift=(1.-smoothstep(.002,.020,fracture))*smoothstep(.40,.62,pavingNoise(pavingP*.31+74.))*pavingUp;
    pavingMoss=(1.-smoothstep(.015,.11+pavingAge*.14,jointDistance))*smoothstep(.44,.70,pavingNoise(pavingP*.77+21.))*pavingUp;
    pavingMoss=max(pavingMoss,smoothstep(.42,.66,pavingNoise(pavingP*.37))*smoothstep(.30,.60,pavingAge)*.78*pavingUp);
    pavingDeposits=smoothstep(.39,.67,pavingNoise(pavingP*.53+vec2(61.,17.)))*(.35+.65*pavingAge)*pavingUp;
    // Saturated soil and moss absorb the wet film rather than inheriting a
    // polished slab's specular lobe. Reuse the same existing material fields.
    pavingOrganic=smoothstep(.12,.62,max(pavingMoss,pavingDeposits*.9));
    pavingWater*=1.-pavingOrganic*.94;`:''}
    diffuseColor.rgb*=mix(.74,1.12,pavingAge)*(1.-pavingJoint*.38);
    diffuseColor.rgb*=1.+(pavingMeso-.5)*.14*pavingMesoAA+(pavingGrain-.5)*.18*pavingGrainAA;
    diffuseColor.rgb*=1.-pavingRift*.66;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.31,.40,.21),pavingMoss*.74);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.28,.235,.175),pavingDeposits*.78);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.09,.052),pavingJoint*smoothstep(.5,.85,pavingAge)*.33);
    float pavingEdge=vPavingSpan.y>.01?1.-smoothstep(.015,.20+pavingNoise(pavingP*3.1)*.16,min(vPavingSpan.x,vPavingSpan.y-vPavingSpan.x)):0.;
    float pavingDirt=pavingEdge*(.22+.42*pavingNoise(pavingP*1.1));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.35,.38,.25),pavingDirt);
    diffuseColor.rgb*=1.-pavementWet*(.10+pavingDamp*.19);`)
   // Three selects normal OR bump by default. Explicitly layer crack relief over aggregate normals.
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float pavingRelief=-pavingJoint*.005-pavingRift*.006+pavingMoss*.002+pavingDeposits*.003+(pavingMeso-.5)*.0009*pavingMesoAA+(pavingGrain-.5)*.0012*pavingGrainAA;
    vec2 pavingSlope=vec2(dFdx(pavingRelief),dFdy(pavingRelief));
    #if defined(USE_BUMPMAP) && defined(USE_NORMALMAP)
    pavingSlope+=dHdxy_fwd();
    #endif
    normal=pavingReliefNormal(normal,-vViewPosition,pavingSlope*(1.-pavingWater*.65),faceDirection);`)
   .replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
    #ifdef USE_CLEARCOAT
    clearcoatNormal=normalize(mix(normal,nonPerturbedNormal,pavingWater*.25));
    #endif`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+(pavingMeso-.5)*.16*pavingMesoAA+(pavingGrain-.5)*.12*pavingGrainAA,.48,1.);
    roughnessFactor=mix(roughnessFactor,.15+pavingMeso*.08,pavingWater);
    // A worn asphalt boundary stays gritty even when the centre is wet.
    roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.84),pavingEdge);
    ${kind==='concrete'?`roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.90+pavingMeso*.06),pavingOrganic);`:''}`);
  };
  m.customProgramCacheKey=()=>`weathered-pavement-grit-v9:${kind}:snow${m.userData.seasonalSnow?1:0}`;
  if(kind==='concrete')configureStructuralSampling(m,{metresPerTile:4});
  materials.push(m);return m;
 };
 return {concrete:make('concrete'),asphalt:make('asphalt'),dispose(){materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}};
}
