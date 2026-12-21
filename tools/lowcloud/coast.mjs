// Extract only four connected Greywater edges. Metres, +Y forward.
import {readAtlas} from '../world/read-atlas.mjs';
import fs from 'node:fs';
const {points,roads}=readAtlas(),out='artifacts/lowcloud';
const p=[];
for(const id of ['88-2','89-1','89-2','90-1']){
  const road=roads.get('greywater-coast/part-'+id);
  if(!road)throw new Error('Missing Greywater segment '+id);
  for(let i=0;i<road.count;i++){
    const k=8*(road.start+i),[x,h,z]=points.subarray(k,k+3),prev=p.at(-1);
    const d=prev?Math.hypot(x-prev.x,z-prev.z):0;
    if(prev&&d<.01)continue;
    p.push({id,x,z,h,s:(prev?.s||0)+d,width:road.width});
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(out+'/coast.json',JSON.stringify(p));
