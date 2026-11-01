import assert from 'node:assert/strict';
import {createCloudNoise,CLOUD_NOISE_SIZE} from '../src/cloud-noise.js';
const started=performance.now(),a=createCloudNoise('evergreen'),b=createCloudNoise('evergreen'),c=createCloudNoise('coast');
assert.equal(a.size,CLOUD_NOISE_SIZE);assert.equal(a.data.byteLength,524288);
assert.deepEqual(a.data,b.data,'returning to the same world must preserve the cloud field');
assert.notDeepEqual(a.data,c.data,'different world seeds need different cloud banks');
// Seam neighbours must have the same continuity as ordinary voxel neighbours.
// Catch an unwrapped hash lattice or an off-by-one texture boundary.
const s=a.size,at=(x,y,z,ch)=>a.data[((z*s+y)*s+x)*2+ch];
const seams=[],interior=[];
for(let channel=0;channel<2;channel++)for(let axis=0;axis<3;axis++){
 let seam=0,inside=0,count=0,lo=255,hi=0;
 for(let x=0;x<s;x+=3)for(let y=0;y<s;y+=3){
  const p=axis===0?[0,x,y]:axis===1?[x,0,y]:[x,y,0];
  const first=at(...p,channel);p[axis]=s-1;seam+=Math.abs(first-at(...p,channel));
  for(let i=0;i<s-1;i++){p[axis]=i;const v=at(...p,channel);p[axis]=i+1;inside+=Math.abs(v-at(...p,channel));lo=Math.min(lo,v);hi=Math.max(hi,v);}
  count++;
 }
 seam/=count;inside/=count*(s-1);seams.push(seam);interior.push(inside);
 assert(seam<inside*1.45,'periodic wrap must not introduce a visible density seam');
 assert(hi-lo>90,'density and erosion need enough shape variation');
}
console.log({passed:true,bytes:a.data.byteLength,buildMs:(performance.now()-started)/3,seams,interior});
