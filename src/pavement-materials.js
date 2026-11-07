import {configurePavement} from './render/pavement-nodes.js';
import {MeshPhysicalNodeMaterial} from './render/materials.js';

import * as THREE from 'three';
import Alea from 'alea';

/** Two reusable material sets; never regenerate maps per parcel or streamed chunk. */
export function createPavementMaterials(uniforms,{asphaltMaps=null,concreteMaps=null}={}){
 const textures=[],materials=[];
 const make=(kind)=>{
  const candidate=kind==='asphalt'?asphaltMaps:concreteMaps;
  const scanned=candidate?.color&&candidate?.normal&&candidate?.surface?candidate:null;
  const n=512,r=Alea('weathered-pavement-v2',kind),canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#a5a5a5';ctx.fillRect(0,0,n,n);
  // Shallow, irregular fractures. Keep ends inside the tile, so repeat seams cannot reveal them.
  for(let i=0;i<(kind==='concrete'?7:12);i++){
   let x=25+r()*460,y=25+r()*460,a=r()*6.28;ctx.strokeStyle=i%3?'#777777':'#454545';ctx.lineWidth=.5+r()*1.3;ctx.beginPath();ctx.moveTo(x,y);
   for(let j=0;j<9;j++){a+=(r()-.5)*1.5;x=Math.max(10,Math.min(502,x+Math.cos(a)*(4+r()*8)));y=Math.max(10,Math.min(502,y+Math.sin(a)*(4+r()*8)));ctx.lineTo(x,y);}ctx.stroke();
  }
  const height=ctx.getImageData(0,0,n,n).data,bump=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++)bump.set([height[i*4],height[i*4],height[i*4],255],i*4);
  let albedo=null,rough=null,normal=null;
  if(!scanned){
   albedo=new Uint8Array(n*n*4);rough=new Uint8Array(n*n*4);normal=new Uint8Array(n*n*4);
   const fine=new Float32Array(n*n),cells=128,stones=Float32Array.from({length:cells*cells},()=>r());
   // Correlated aggregate for the fallback/offline set; production asphalt
   // borrows the existing scanned set and skips all three map generations.
   const stoneAt=(x,y)=>{
    const px=x/4,py=y/4,ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const at=(a,b)=>stones[((b+cells)%cells)*cells+(a+cells)%cells];
    return (at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;
   };
   for(let i=0;i<n*n;i++){
    const grain=r(),stone=kind==='asphalt'?stoneAt(i%n,Math.floor(i/n)):grain,pit=r()<.035,crack=height[i*4]/255,base=kind==='concrete'?153:75;
    const v=Math.max(0,Math.min(255,base+(stone-.5)*(kind==='concrete'?32:66)+(grain-.5)*(kind==='asphalt'?17:0)-(1-crack/.647)*60-(pit?23:0)));
    albedo.set([v,v*.99,v*.94,255],i*4);
    const roughness=170+stone*67+grain*18;rough.set([roughness,roughness,roughness,255],i*4);fine[i]=kind==='asphalt'?stone*.30+grain*.12-(pit?.15:0):grain*.35-(pit?.15:0);
   }
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=fine[y*n+(x+1)%n]-fine[y*n+(x+n-1)%n],dy=fine[((y+1)%n)*n+x]-fine[((y+n-1)%n)*n+x],len=Math.hypot(dx,dy,1);
    normal.set([128-dx/len*127,128-dy/len*127,128+127/len,255],(y*n+x)*4);
   }
  }
  const texture=(bytes,color=false)=>{const t=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;textures.push(t);return t;};
  const m=new MeshPhysicalNodeMaterial({clearcoat:.48,clearcoatRoughness:.34,map:scanned?.color||texture(albedo,true),normalMap:scanned?.normal||texture(normal),normalScale:new THREE.Vector2(kind==='asphalt'?.85:.5,kind==='asphalt'?.85:.5),bumpMap:texture(bump),bumpScale:.024,roughnessMap:scanned?.surface||texture(rough),roughness:.98});
  m.userData.pavementKind=kind;
  m.userData.scannedPavement=!!scanned;
  if(scanned?.metresPerTile)m.userData.metresPerTile=scanned.metresPerTile;
  // Borrow the admitted highway set; its original owner alone disposes it.
  // Keep a dark neutral bitumen base rather than magnifying the photograph's
  // pale aggregate. Existing crack height and weathering remain separate.
  if(scanned&&kind==='asphalt')m.color.setRGB(.64,.65,.67);
  if(scanned&&kind==='concrete')m.color.setRGB(.70,.74,.76).multiplyScalar(scanned.albedoGain??1);
  m.defaultAttributeValues={pavingSpan:[0,0]};
  // Insert material weathering before snow's final covering, including its
  // roughness. Keep the original shared snow and wetness uniforms live.
  configurePavement(m,kind,uniforms);
  materials.push(m);return m;
 };
 return {concrete:make('concrete'),asphalt:make('asphalt'),dispose(){materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}};
}
