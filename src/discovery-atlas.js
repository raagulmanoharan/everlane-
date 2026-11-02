import {configureMaterialRelief} from './material-relief.js';
import * as THREE from 'three';
import {wornSignFace} from './sign-wear.js';
export const ATLAS_COLUMNS=4,ATLAS_ROWS=6,ATLAS_TILES=ATLAS_COLUMNS*ATLAS_ROWS;
// Inset by more than the printed dividers to keep neighboring panels out of mips.
export function posterGeometry(width,height,index){
 const tile=((Math.floor(index)%ATLAS_TILES)+ATLAS_TILES)%ATLAS_TILES,column=tile%ATLAS_COLUMNS,row=Math.floor(tile/ATLAS_COLUMNS),pad=.003;
 const geometry=wornSignFace(width,height,tile+17),uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,column/ATLAS_COLUMNS+pad+uv.getX(i)*(1/ATLAS_COLUMNS-2*pad),1-(row+1)/ATLAS_ROWS+pad+uv.getY(i)*(1/ATLAS_ROWS-2*pad));
 return geometry;
}
export function createDiscoveryArt(texture){
 texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshStandardMaterial({map:texture,roughness:.94,metalness:0,color:0xbfc4b4,side:THREE.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   float posterWearHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float posterWearNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(posterWearHash(i),posterWearHash(i+vec2(1.,0.)),f.x),mix(posterWearHash(i+vec2(0.,1.)),posterWearHash(i+vec2(1.,1.)),f.x),f.y);}`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 posterUV=fract(vMapUv*vec2(${ATLAS_COLUMNS}.,${ATLAS_ROWS}.));
   float posterEdge=min(min(posterUV.x,1.-posterUV.x),min(posterUV.y,1.-posterUV.y));
   float posterNoise=posterWearNoise(posterUV*vec2(91.,73.))*.7+posterWearNoise(posterUV*vec2(287.,203.))*.3;
   float posterChips=(1.-smoothstep(.025,.085,posterEdge))*smoothstep(.48,.67,posterNoise);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.25,.15),posterChips*.56);
   float paperScuff=(1.-smoothstep(.04,.10,posterEdge))*smoothstep(.62,.77,posterNoise);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.54,.39),paperScuff*.48);`);
 };
 material.customProgramCacheKey=()=> 'county-poster-worn-edges-v1';
 configureMaterialRelief(material,'print');
 return material;
}
