import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {PASSES} from '../../src/upland-passes.js';
import {encodeCountyFloats} from '../../src/county-float-codec.js';
import {candidatePaths} from './candidate-paths.mjs';
import {readAtlas} from './read-atlas.mjs';

// Shape the inside of an isolated 208 m curve between two original
// surveyed stations. Cubic Hermite interpolation keeps both endpoint
// tangents. The extra lateral/vertical arc has zero velocity and curvature
// at both joins. The same stations feed the map, collision, paint and rails.
function shapeBend(points,first,bend,pavementOffsets){
  const segments=26,a=first*8,b=a+segments*8;
  for(let k=first-1;k<=first+segments;k++){
    if((points[k*8+6]&60)||pavementOffsets?.[k]!=null)throw Error('Junction or paved crossing inside bend');
  }
  const run=points[b+3]-points[a+3];
  if(run<180||run>235)throw Error('Unexpected station spacing');
  for(let i=1;i<segments;i++){
    const k=a+i*8,t=i/segments,u=1-t;
    const arc=64*(t*u)**3;
    for(let j=0;j<=2;j++){
      const start=j===1?(points[a+1]-points[a-7])*segments:run*points[a+4+j/2];
      const end=j===1?(points[b+9]-points[b+1])*segments:run*points[b+4+j/2];
      points[k+j]=points[a+j]*u*u*(1+2*t)+points[b+j]*t*t*(1+2*u)
        +start*t*u*u-end*u*t*t+arc*(j===0?bend:j===1?-1.65:0);
    }
  }
  for(let k=a+8;k<b;k+=8){
    const dx=points[k+8]-points[k-8],dz=points[k+10]-points[k-6],distance=Math.hypot(dx,dz);
    points[k+4]=dx/distance;
    points[k+5]=dz/distance;
  }
}


const {atlas:root}=candidatePaths();
const {points,manifest,roads}=readAtlas(root);
const digest=()=>createHash('sha256').update(new Uint8Array(points.buffer)).digest('hex');
if(manifest.sha256!==digest()||manifest.uplandBends)throw Error('Expected a clean source release');
const ranges=[];
for(const {road,index,bend} of PASSES){
  const r=roads.get(road);
  if(!r||index+27>=r.count)throw Error('Missing pass road '+road);
  const first=r.start+index;
  shapeBend(points,first,bend,manifest.pavementOffsets);
  ranges.push([first*8,(first+26)*8]);
}
let offset=0;
for(const name of manifest.buffers.roads){
  const file=path.join(root,name),packed=name.endsWith('.df32.gz');
  const original=gunzipSync(fs.readFileSync(file));
  const end=offset+(original.length-(packed?16:0))/4;
  if(ranges.some(([lo,hi])=>lo<end&&hi>offset)){
    const data=points.slice(offset,end);
    const bytes=packed?encodeCountyFloats(data,original.readUInt32LE(12)):new Uint8Array(data.buffer);
    fs.writeFileSync(file,gzipSync(bytes,{level:9}));
  }
  offset=end;
}
if(offset!==points.length)throw Error('Road segment length mismatch');
manifest.uplandBends=PASSES.map(({road,index,bend})=>({road,index,bend}));
manifest.sha256=digest();
fs.writeFileSync(path.join(root,'manifest.json.gz'),gzipSync(JSON.stringify(manifest),{level:9}));
console.log(manifest.sha256);
