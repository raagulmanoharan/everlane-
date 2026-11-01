import * as THREE from 'three';
import Alea from 'alea';
import {configureSnowMaterial} from './snow.js';

/** Two reusable material sets; never regenerate maps per parcel or streamed chunk. */
export function createPavementMaterials(uniforms){
 const textures=[],materials=[];
 const make=(kind)=>{
  const n=512,r=Alea('weathered-pavement-v1',kind),canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#a5a5a5';ctx.fillRect(0,0,n,n);
  // Shallow, irregular fractures. Keep ends inside the tile, so repeat seams cannot reveal them.
  for(let i=0;i<(kind==='concrete'?7:12);i++){
   let x=25+r()*460,y=25+r()*460,a=r()*6.28;ctx.strokeStyle=i%3?'#777777':'#454545';ctx.lineWidth=.5+r()*1.3;ctx.beginPath();ctx.moveTo(x,y);
   for(let j=0;j<9;j++){a+=(r()-.5)*1.5;x=Math.max(10,Math.min(502,x+Math.cos(a)*(4+r()*8)));y=Math.max(10,Math.min(502,y+Math.sin(a)*(4+r()*8)));ctx.lineTo(x,y);}ctx.stroke();
  }
  const height=ctx.getImageData(0,0,n,n).data,albedo=new Uint8Array(n*n*4),bump=new Uint8Array(n*n*4),rough=new Uint8Array(n*n*4),fine=new Float32Array(n*n);
  for(let i=0;i<n*n;i++){
   const grain=r(),pit=r()<.035,crack=height[i*4]/255,base=kind==='concrete'?153:75;
   const v=Math.max(0,Math.min(255,base+(grain-.5)*(kind==='concrete'?32:48)-(1-crack/.647)*60-(pit?23:0)));
   albedo.set([v,v*.99,v*.94,255],i*4);bump.set([height[i*4],height[i*4],height[i*4],255],i*4);
   const roughness=185+grain*60;rough.set([roughness,roughness,roughness,255],i*4);fine[i]=grain*.35-(pit?.15:0);
  }
  const normal=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const dx=fine[y*n+(x+1)%n]-fine[y*n+(x+n-1)%n],dy=fine[((y+1)%n)*n+x]-fine[((y+n-1)%n)*n+x],len=Math.hypot(dx,dy,1);
   normal.set([128-dx/len*127,128-dy/len*127,128+127/len,255],(y*n+x)*4);
  }
  const texture=(bytes,color=false)=>{const t=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;textures.push(t);return t;};
  const m=new THREE.MeshPhysicalMaterial({clearcoat:.48,clearcoatRoughness:.17,map:texture(albedo,true),normalMap:texture(normal),normalScale:new THREE.Vector2(.5,.5),bumpMap:texture(bump),bumpScale:.024,roughnessMap:texture(rough),roughness:.98});
  m.userData.pavementKind=kind;
  m.defaultAttributeValues={pavingSpan:[0,0]};
  m.onBeforeCompile=shader=>{
   shader.uniforms.pavementWet=uniforms.surfaceWetness;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPavingWorld;attribute vec2 pavingSpan;varying vec2 vPavingSpan;').replace('#include <uv_vertex>',`#include <uv_vertex>
    vPavingSpan=pavingSpan;
    vPavingWorld=(modelMatrix*vec4(position,1.)).xyz;
    vec3 pavingN=abs(mat3(modelMatrix)*normal);
    vec2 pavingUv=(pavingN.y>.5?vPavingWorld.xz:pavingN.x>.5?vPavingWorld.zy:vPavingWorld.xy)/4.;
    vMapUv=pavingUv;vNormalMapUv=pavingUv;vBumpMapUv=pavingUv;vRoughnessMapUv=pavingUv;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vPavingWorld;varying vec2 vPavingSpan;uniform float pavementWet;
    float pavingHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float pavingNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(pavingHash(i),pavingHash(i+vec2(1.,0.)),f.x),mix(pavingHash(i+vec2(0.,1.)),pavingHash(i+1.),f.x),f.y);}`)
   .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>\nmaterial.clearcoat*=pavementWet;`)
   .replace('#include <map_fragment>',`#include <map_fragment>
    vec2 pavingP=vPavingWorld.xz;float pavingAge=pavingNoise(pavingP*.24),pavingDamp=smoothstep(.4,.8,pavingNoise(pavingP*.53+41.));
    float pavingJoint=0.;
    ${kind==='concrete'?`vec2 slab=fract(pavingP/vec2(1.25,1.7));vec2 seam=min(slab,1.-slab)*vec2(1.25,1.7);pavingJoint=1.-smoothstep(.004,.018,min(seam.x,seam.y));`:''}
    diffuseColor.rgb*=mix(.74,1.12,pavingAge)*(1.-pavingJoint*.38);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.09,.052),pavingJoint*smoothstep(.5,.85,pavingAge)*.33);
    float pavingEdge=vPavingSpan.y>.01?1.-smoothstep(.015,.20+pavingNoise(pavingP*3.1)*.16,min(vPavingSpan.x,vPavingSpan.y-vPavingSpan.x)):0.;
    float pavingDirt=pavingEdge*(.22+.42*pavingNoise(pavingP*1.1));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.35,.38,.25),pavingDirt);
    diffuseColor.rgb*=1.-pavementWet*(.10+pavingDamp*.19);`)
   // Three selects normal OR bump by default. Explicitly layer crack relief over aggregate normals.
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd()+vec2(dFdx(-pavingJoint*.003),dFdy(-pavingJoint*.003)),faceDirection);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.18,pavementWet*pavingDamp*.90);
    // A worn asphalt boundary stays gritty even when the centre is wet.
    roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.84),pavingEdge);`);
  };
  m.customProgramCacheKey=()=>`weathered-pavement-v3:${kind}`;configureSnowMaterial(m,uniforms.surfaceSnow);materials.push(m);return m;
 };
 return {concrete:make('concrete'),asphalt:make('asphalt'),dispose(){materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}};
}
