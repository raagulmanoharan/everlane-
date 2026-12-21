import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {deflateRawSync,gunzipSync,gzipSync} from 'node:zlib';
import {PARCEL_PAGE,PARCEL_MAGIC} from '../../src/phone-manifest.js';

// Keep the road network, grading footprints and sign addresses ready. The
// complete, unmodified building records are grouped by original ordinal so
// the spatial index can resolve one street without parsing the whole county.
export function buildPhoneManifest(directory) {
  const source=JSON.parse(gunzipSync(readFileSync(join(directory,'manifest.json.gz'))));
  const {pavementOffsets,districtLots,...core}=source;
  const offsets=new Int32Array(source.pointFloats/8).fill(-1);
  for(const key in pavementOffsets){
    const i=Number(key),value=pavementOffsets[key];
    if(!Number.isInteger(i)||i<0||i>=offsets.length||!Number.isInteger(value)||value<0||value>=source.pavementFloats)
      throw Error('Invalid phone pavement index');
    offsets[i]=value;
  }
  core.districtLots=districtLots.map(({id,countyDistrict,countyRoad,station,x,y,z,angle,width,depth})=>
    ({id,countyDistrict,countyRoad,station,x,y,z,angle,width,depth}));
  const pages=Math.ceil(districtLots.length/PARCEL_PAGE);
  const header=Buffer.alloc((6+pages)*4);
  const body=gzipSync(JSON.stringify(core)),index=gzipSync(Buffer.from(offsets.buffer));
  const parts=[header,body,index];
  header.writeUInt32LE(PARCEL_MAGIC);
  header.writeUInt32LE(districtLots.length,4);
  header.writeUInt32LE(PARCEL_PAGE,8);
  header.writeUInt32LE(header.length,12);
  header.writeUInt32LE(header.length+body.length,16);
  let cursor=header.length+body.length+index.length;
  for(let i=0;i<pages;i++){
    header.writeUInt32LE(cursor,20+i*4);
    const records=districtLots.slice(i*PARCEL_PAGE,(i+1)*PARCEL_PAGE);
    const page=deflateRawSync(JSON.stringify(records));
    parts.push(page);
    cursor+=page.length;
  }
  header.writeUInt32LE(cursor,20+pages*4);
  const data=Buffer.concat(parts);
  const hash=createHash('sha256').update(data).digest('hex').slice(0,24);
  return {type:'asset',fileName:'world/transfer/'+hash+'.county.bin',source:data};
}
