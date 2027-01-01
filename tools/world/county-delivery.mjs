import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {encodeRoadFloats,encodeCountyFloats,decodeCountyFloats} from '../../src/county-float-codec.js';

// Both candidate bakes and static delivery use the existing float format.
// Refuse a smaller representation unless every bit survives a round trip.
export function packCountyFile(name,original,stride){
 if(name.endsWith('.df32.gz'))return null;
 const raw=name.endsWith('.gz')?gunzipSync(original):original;
 const floats=decodeCountyFloats(raw);
 const encoded=gzipSync(stride===8&&floats.length%8===0?
   encodeRoadFloats(floats):encodeCountyFloats(floats,stride),{level:9});
 if(encoded.length>=original.length)return null;
 const checked=decodeCountyFloats(gunzipSync(encoded),{packed:true});
 if(!raw.equals(new Uint8Array(checked.buffer,checked.byteOffset,checked.byteLength)))
  throw Error('Transport changed values: '+name);
 return {raw,encoded};
}

// A compact alternative encoding for the installed release. Never edit or
// re-seal the county. Old bundles keep their immutable URLs. Only the new
// build requests these content-addressed files, one request per buffer.
export function buildCountyDelivery(directory){
 const load=name=>readFileSync(join(directory,name));
 const {buffers,measuredTerrain}=JSON.parse(gunzipSync(load('manifest.json.gz')));
 const paths={},assets=[];
 function add(name,stride){
  if(!/^[\w.-]+$/.test(name))throw Error('Invalid county file '+name);
  const data=packCountyFile(name,load(name),stride);
  if(!data)return;
  const hash=createHash('sha256').update(data.encoded).digest('hex').slice(0,24);
  const fileName='world/transfer/'+hash+'.df32.gz';
  paths[name]='/'+fileName;
  assets.push({type:'asset',fileName,source:data.encoded});
 }
 for(const road of buffers.roads)add(road,8);
 add(buffers.terrain||'terrain.bin',1);
 return {paths,assets,early:Object.values(paths),layers:(measuredTerrain?.layers??[]).map(layer=>layer.file)};
}
