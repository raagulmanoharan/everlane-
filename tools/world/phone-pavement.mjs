import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { deflateRawSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { PAGE_BYTES, PAGE_MAGIC } from '../../src/phone-pavement.js';

// No rebake or quantisation. Use the release's exact dictionary offsets,
// including the appended Crosstown and peninsula paving.
export function buildPhonePavement(directory) {
  const read = name => {
    const file = readFileSync(join(directory,name));
    return name.endsWith('.gz') ? gunzipSync(file) : file;
  };
  const manifest=JSON.parse(read('manifest.json.gz'));
  const bytes=Buffer.concat(manifest.buffers.pavement.map(read));
  if (bytes.length!==manifest.pavementFloats*4) throw Error('Missing pavement data');
  const pages=Math.ceil(bytes.length/PAGE_BYTES);
  const header=Buffer.alloc((3+pages)*4);
  header.writeUInt32LE(PAGE_MAGIC,0);
  header.writeUInt32LE(manifest.pavementFloats,4);
  const parts=[header];
  let cursor=header.length;
  for(let i=0;i<pages;i++){
    header.writeUInt32LE(cursor,(i+2)*4);
    const page=deflateRawSync(bytes.subarray(i*PAGE_BYTES,(i+1)*PAGE_BYTES));
    parts.push(page);
    cursor+=page.length;
  }
  header.writeUInt32LE(cursor,(pages+2)*4);
  const source=Buffer.concat(parts);
  const hash=createHash('sha256').update(source).digest('hex').slice(0,24);
  return {type:'asset',fileName:'world/transfer/'+hash+'.pavement.bin',source};
}

import { decodePavement } from '../../src/county-pavement.js';

// Walk the actual decoder so shared cutter dictionaries and records spanning
// page boundaries follow their panels. Include whole intersecting roads for
// junctions and continuous road texture coordinates.
export function splitDeparture(directory, archive) {
  const read = name => {
    const data=readFileSync(join(directory,name));
    return name.endsWith('.gz')?gunzipSync(data):data;
  };
  const m=JSON.parse(read('manifest.json.gz'));
  const floats=names=>{
    const b=Buffer.concat(names.map(read));
    return new Float32Array(b.buffer,b.byteOffset,b.length/4);
  };
  const roads=floats(m.buffers.roads),data=floats(m.buffers.pavement);
  const {source}=archive, count=Math.ceil(data.byteLength/PAGE_BYTES);
  const page=i=>Math.floor(i*4/PAGE_BYTES);
  // County-wide setup reads eight additional pages outside the opening
  // roads. These page IDs were recorded with the live startup decoder.
  // This trace is tied to the immutable release. Unknown releases fall
  // back to the normal full archive until their planner has been surveyed.
  if(basename(directory)!=='ce803dcbd44a9d757043f4217e30551102ee00362cc6b7102e99669c6a3109e3')return null;
  const selected=new Set([0,3,4,556,570,1456,1525,1526,1527]);
  const reader={read(i){selected.add(page(i));return data[i];}};
  const x=-8294,z=-21377,radius=3400;
  for(const {start,count} of m.roads){
    let near=false;
    for(let i=start;i<start+count;i++){
      if(Math.abs(roads[i*8]-x)<=radius&&Math.abs(roads[i*8+2]-z)<=radius){near=true;break;}
    }
    if(!near)continue;
    for(let i=start;i<start+count-1;i++){
      const offset=m.pavementOffsets[i];
      if(offset==null||offset<0)continue;
      const base=offset>=m.peninsula?.pavingOrigin?m.peninsula.pavingOrigin:m.crosstown?.origin;
      decodePavement(reader,offset,offset>=base?base:0);
    }
  }
  for(let i=page(m.crosstown.origin);i<count;i++)selected.add(i);
  const ids=Buffer.alloc(4+4*selected.size);
  ids.writeUInt32LE(selected.size,0);
  const offset=i=>source.readUInt32LE((i+2)*4);
  const opening=[source.subarray(0,offset(0)),ids],rest=[];
  let cursor=4;
  for(let i=0;i<count;i++){
    if(selected.has(i)){ids.writeUInt32LE(i,cursor);cursor+=4;}
    (selected.has(i)?opening:rest).push(source.subarray(offset(i),offset(i+1)));
  }
  if(cursor!==ids.length||!rest.length)throw Error('Invalid departure selection');
  function asset(parts){
    const source=Buffer.concat(parts);
    const hash=createHash('sha256').update(source).digest('hex').slice(0,24);
    return {type:'asset',fileName:'world/transfer/'+hash+'.roads.bin',source};
  }
  return {start:asset(opening),tail:asset(rest),x,z};
}
