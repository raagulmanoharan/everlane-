import {DataTexture,RedFormat,LinearFilter} from 'three';
import {avenueAt,ease} from './crosstown.js';
import {countyProfileWeight,countyCrossSectionRise} from './county-road-profile.js';

// One byte per surveyed cell, 1 m along the street by half a metre across.
// Mid-grey is neutral outside the street, including old world releases.
export const WATER_GRID={x:-8296,z:-21440,width:1024,height:160};
const {x:x0,z:z0,width,height}=WATER_GRID;
const pixels=new Uint8Array(width*height).fill(128);
export const drainageMap=new DataTexture(pixels,width,height,RedFormat);
drainageMap.minFilter=drainageMap.magFilter=LinearFilter;
drainageMap.needsUpdate=true;
let source;
export function prepareDrainage(atlas){
  if(source===atlas)return;
  source=atlas;
  pixels.fill(128);
  drainageMap.needsUpdate=true;
  if(!atlas?.manifest.crosstown)return;
  const {centres}=atlas.manifest.crosstown;
  // Walk the survey once. The same signed retention values drive tyre
  // displacement, audio, asphalt, paint, rain ripples and reflection eligibility.
  let s=0;
  for(let i=0;i<width;i++){
    const x=x0+i+.5;
    for(let n=0;n<2;n++)s+=x-avenueAt(atlas,s).x;
    if(s<0){s=0;continue;}
    if(s>1000)break;
    const a=avenueAt(atlas,s),road=atlas.roads.get(a.road);
    const slope=Math.abs(avenueAt(atlas,s+2).y-avenueAt(atlas,s-2).y)/4;
    const crown=countyProfileWeight(road,a.station),grade=ease(.006,.056,slope);
    const drains=Math.max(...centres.map(p=>1-ease(1.4,6,Math.abs(Math.abs(x-p.x)-19))));
    for(let j=Math.floor((a.z-z0-9)*2);j<Math.ceil((a.z-z0+9)*2);j++){
      const d=Math.abs(z0+(j+.5)*.5-a.z)*a.tx,u=d/(road.width*.5);
      if(u>=1.13)continue;
      const rise=countyCrossSectionRise(road.width,road.surface,u,crown);
      const gutter=ease(.74,.94,u),inlet=drains*gutter;
      const trough=.56+.26*Math.sin(s*.24)+.18*Math.cos(s*.71);
      const depth=(gutter*trough*1.17-rise*2.2-grade*.51-inlet*.67)*(1-ease(.99,1.13,u))*ease(0,7,Math.min(s,1000-s));
      pixels[j*width+i]=Math.round(128+127*Math.max(-1,Math.min(1,depth)));
    }
  }
}
export function retention(x,z){
  if(!(x>=x0&&x<x0+width&&z>=z0&&z<z0+height/2))return 0;
  const u=x-x0-.5,v=(z-z0)*2-.5,i=Math.floor(u),j=Math.floor(v),k=i+j*width;
  if(i<0||j<0||i+1>=width||j+1>=height)return 0;
  const along=k=>pixels[k]+(pixels[k+1]-pixels[k])*(u-i);
  return (along(k)*(1-v+j)+along(k+width)*(v-j)-128)/127;
}
