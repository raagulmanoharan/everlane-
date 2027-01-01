import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {deflateRawSync,gunzipSync,gzipSync} from 'node:zlib';
import {PARCEL_PAGE,PARCEL_MAGIC,TABLE_ROWS,TABLES} from '../../src/phone-manifest.js';
import {buildRoadGrid} from '../../src/county-road-grid.js';

// Run length encoding works because segment IDs follow each centreline.
// No tile may rearrange these indices, even around compound junctions.
function packGrid(table){
  const keys=[...table.keys()].sort((a,b)=>a-b);
  const offsets=[],runs=[];
  for(const key of keys){
    offsets.push(runs.length);
    const row=table.get(key);
    for(let i=0;i<row.length;i++){
      const first=row[i];
      while(i+1<row.length&&row[i+1]===row[i]+1)i++;
      runs.push(first,row[i]);
    }
  }
  offsets.push(runs.length);
  return Buffer.from(new Int32Array([keys.length,...keys,...offsets,...runs]).buffer);
}

function roadIndex(directory,manifest){
  const raw=Buffer.concat(manifest.buffers.roads.map(name=>{
    const file=readFileSync(join(directory,name));
    return name.endsWith('.gz')?gunzipSync(file):file;
  }));
  if(raw.length!==manifest.pointFloats*4)throw Error('Missing centreline data');
  const points=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
  const junctions=new Map(manifest.junctions.map(j=>[j.id,j]));
  const {grid,apronGrid}=buildRoadGrid(manifest.roads,points,junctions);
  return gzipSync(Buffer.concat([packGrid(grid),packGrid(apronGrid)]));
}

// The build creates the spatial directory. Phones expand the compact tables
// incrementally and decode a bounded number of nearby building records.
export function buildPhoneManifest(directory,departure=null) {
  const source=JSON.parse(gunzipSync(readFileSync(join(directory,'manifest.json.gz'))));
  const {pavementOffsets,districtLots,...core}=source;
  const offsets=new Int32Array(source.pointFloats/8).fill(-1);
  for(const key in pavementOffsets){
    const i=Number(key),value=pavementOffsets[key];
    if(!Number.isInteger(i)||i<0||i>=offsets.length||!Number.isInteger(value)||value<0||value>=source.pavementFloats)
      throw Error('Invalid phone pavement index');
    offsets[i]=value;
  }
  core.districtLots=districtLots.map(({id,countyDistrict,countyRoad,station,x,y,z,angle,width,depth,height,crosstown})=>
    ({id,countyDistrict,countyRoad,station,x,y,z,angle,width,depth,height,crosstown}));
  const tables=[],counts=[];
  for(const field of TABLES){
    const rows=core[field];
    counts.push(rows.length);
    for(let i=0;i<rows.length;i+=TABLE_ROWS)
      tables.push(deflateRawSync(JSON.stringify(rows.slice(i,i+TABLE_ROWS))));
    delete core[field];
  }
  const blocks=[gzipSync(JSON.stringify({core,counts})),gzipSync(Buffer.from(offsets.buffer)),roadIndex(directory,source),...tables];
  for(let i=0;i<districtLots.length;i+=PARCEL_PAGE)
    blocks.push(deflateRawSync(JSON.stringify(districtLots.slice(i,i+PARCEL_PAGE))));
  const header=Buffer.alloc((blocks.length+4)*4);
  header.writeUInt32LE(PARCEL_MAGIC);
  header.writeUInt32LE(districtLots.length,4);
  header.writeUInt32LE(blocks.length,8);
  let cursor=header.length;
  for(const [i,block] of blocks.entries()){
    header.writeUInt32LE(cursor,12+4*i);
    cursor+=block.length;
  }
  header.writeUInt32LE(cursor,12+4*blocks.length);
  const data=Buffer.concat([header,...blocks]);
  const hash=createHash('sha256').update(data).digest('hex').slice(0,24);
  const full={type:'asset',fileName:'world/transfer/'+hash+'.county.bin',source:data};
  if(!departure)return full;
  // Some street and village queries cover whole east-west bands. Include
  // each intersecting page in full, well beyond the skyline + drive reserve.
  const first=3+tables.length,local=[header,...blocks.slice(0,first)],rest=[];
  for(let k=first;k<blocks.length;k++){
    const i=(k-first)*PARCEL_PAGE;
    const needed=districtLots.slice(i,i+PARCEL_PAGE).some(l=>Math.abs(l.z-departure.z)<3400);
    if(needed)local.push(Buffer.from(new Uint32Array([k-first]).buffer),blocks[k]);
    else rest.push(blocks[k]);
  }
  const asset=parts=>{
    const source=Buffer.concat(parts);
    const id=createHash('sha256').update(source).digest('hex').slice(0,24);
    return {type:'asset',fileName:'world/transfer/'+id+'.districts.bin',source};
  };
  return {full,start:asset(local),tail:asset(rest)};
}
