import {Fn,vec3,float,positionWorld,dFdx,dFdy,cross,abs,pow,max,dot,length,smoothstep} from 'three/tsl';
import {surfaceLayer,detailFade,reliefNormal} from './render/surface-nodes.js';
import {surfaceNoise} from './render/terrain-sampling.js';
import {sourceMaterial} from './render/material-inputs.js';

/** Opt-in factory layer, replacing mutation of Three's global shader chunks. */
export function configureMaterialPatina(material){
 const p=positionWorld,face=cross(dFdx(p),dFdy(p)),weights=pow(abs(face).div(max(length(face),1e-10)),vec3(4)),w=weights.div(max(dot(weights,vec3(1)),.0001)),aa=detailFade(p,.012,.065),q=p.mul(38);
 const grit=dot(vec3(surfaceNoise(q.yz),surfaceNoise(q.zx),surfaceNoise(q.xy)),w),wearP=p.xz.add(p.y.mul(vec3(.37,.61,0).xy)),macro=surfaceNoise(wearP.mul(.42)),fine=surfaceNoise(wearP.mul(7.3)),wearAA=detailFade(wearP,.04,.3);
 const eligible=m=>m.fog&&!m.transparent&&m.opacity===1&&!m.map&&!m.defines?.MATERIAL_RELIEF;
 const channel=(s,kind)=>Fn(([],builder)=>{
  const m=sourceMaterial(builder);if(!eligible(m))return s[kind];
  const amount=smoothstep(.25,.7,s.roughness);
  if(kind==='color')return s.color.mul(macro.mul(.1).add(.92).add(fine.sub(.5).mul(.09).mul(wearAA)).add(grit.sub(.5).mul(.16).mul(aa).mul(amount)));
  if(kind==='roughness')return m.roughnessMap?s.roughness:s.roughness.add(fine.sub(.5).mul(.16).add(grit.sub(.5).mul(.20).mul(aa)).mul(amount)).clamp(.04,1);
  return m.normalMap||m.bumpMap||m.flatShading?s.normal:reliefNormal(s.normal,grit.sub(.5).mul(.0008).mul(aa).mul(amount));
 })();
 surfaceLayer(material,'unmapped-patina',5,s=>({color:channel(s,'color'),roughness:channel(s,'roughness'),normal:channel(s,'normal')}));
}
