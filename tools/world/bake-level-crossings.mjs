import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {candidatePaths} from './candidate-paths.mjs';
import {readAtlas} from './read-atlas.mjs';
import {decodeCountyFloats,encodeCountyFloats} from '../../src/county-float-codec.js';

// Surveyed stations (metres) on the peninsula release. These are accidental
// at-grade overlaps between two otherwise independent roads. The signed
// grades must meet *before* any terrain, tyres, meshes or LODs query them.
const landings = [
  [141.46, ['cross-1-1/part-2-1',1449,1475], ['detour-1--1/part-1-2',1815,1847]],
  [31.38, ['greywater-coast/part-29-1',133,293], ['coast-feeder-28',585,739]],
  [95.35, ['cross-1-5/part-3-2',2991,3057], ['detour-1-1/part-2-2',713,779]],
];

function alignCrossings(roads, points) {
  const profiles=new Map();
  for(const [level,first,second] of landings){
    if(!roads.has(first[0])||!roads.has(second[0]))continue;
    for(const spec of [first,second]){
      const [id,from,to]=spec, r=roads.get(id);
      if(to+48>=r.length)continue;
      profiles.set(r,{from,to,main:roads.get(first[0])});
      const station=i=>points[i*8+3], height=i=>points[i*8+1];
      let a=r.start, b=r.start+r.count-1;
      while(station(a+1)<from)a++;
      while(station(b-1)>to)b--;
      // Hermite run-ins match the incoming grade and level out at the pad.
      for(const [join,dir] of [[a,-1],[b,1]]){
        let outer=join;
        while(outer>r.start+1 && outer<r.start+r.count-2 && Math.abs(station(outer)-station(join))<110)outer+=dir;
        const run=station(outer)-station(join), y=height(outer);
        const slope=(height(outer+dir)-y)/(station(outer+dir)-station(outer));
        for(let i=join+dir;i!==outer;i+=dir){
          const t=(station(i)-station(join))/run;
          points[i*8+1]=level+(y-level)*t*t*(3-2*t)+slope*run*t*t*(t-1);
        }
      }
      for(let i=a;i<=b;i++)points[i*8+1]=level;
    }
  }
  return profiles;
}


const root=candidatePaths().atlas;
const {manifest,points,roads}=readAtlas(root);
if(manifest.sha256!=='d28991aa9ccb7cb9dc47e4183907d981ee29c1ff060cde29d854a7338c79d310')throw Error('Expected the peninsula survey before grade repairs');
const profiles=alignCrossings(roads,points);
if(profiles.size!==6)throw Error('Incomplete set of crossing approaches');
manifest.levelCrossings=landings;
let cursor=0;
for(const name of manifest.buffers.roads){
  const dest=path.join(root,name), original=gunzipSync(fs.readFileSync(dest)),packed=name.endsWith('.df32.gz');
  const old=decodeCountyFloats(original,{packed});
  const part=points.subarray(cursor,cursor+old.length);
  if(!old.every((v,i)=>v===part[i])){
    const bytes=packed?encodeCountyFloats(part,8):Buffer.from(part.buffer,part.byteOffset,part.byteLength);
    fs.writeFileSync(dest,gzipSync(bytes,{level:9}));
  }
  cursor+=old.length;
}
if(cursor!==points.length)throw Error('Incomplete road stream');
manifest.sha256=createHash('sha256').update(new Uint8Array(points.buffer)).digest('hex');
fs.writeFileSync(path.join(root,'manifest.json.gz'),gzipSync(JSON.stringify(manifest),{level:9}));
console.log('Baked three crossings',manifest.sha256);
