import {inflateSync} from 'three/addons/libs/fflate.module.js';
import {openRoadGrid} from './county-road-grid.js';

export const PARCEL_MAGIC=0x324c5745; // EWL2
export const PARCEL_PAGE=32;
export const PARCEL_CACHE=32;
export const TABLE_ROWS=1024;
export const TABLES=['roads','graph','nodes','districtLots','movements'];

// JSON encodes each link by name, including the same long identifiers at
// both ends of every edge. Share their storage before building the world.
// The temporary dictionary can die as soon as the tables are linked.
function linkNames({nodes,roads,graph,districtLots}){
  const names=new Map();
  function share(value){
    if(!value)return value;
    const existing=names.get(value);
    if(existing!==undefined)return existing;
    names.set(value,value);
    return value;
  }
  for(const node of nodes)share(node.id);
  for(const road of roads){
    road.id=share(road.id);
    road.parent=share(road.parent);
    road.name=share(road.name);
    for(const end of road.connections)end.node=share(end.node);
  }
  for(const edge of graph){
    edge.from=share(edge.from);
    edge.to=share(edge.to);
    edge.road=share(edge.road);
  }
  for(const lot of districtLots){
    lot.countyRoad=share(lot.countyRoad);
    lot.countyDistrict=share(lot.countyDistrict);
  }
}

// One immutable file. Loading a parcel later cannot introduce a network
// dependency, delayed collision proxy or a change of building identity.
export async function openPhoneManifest(bytes) {
  if(bytes.byteLength<28)throw Error('Truncated mobile county');
  let view=new DataView(bytes),base=0;
  const lots=view.getUint32(4,true),blocks=view.getUint32(8,true);
  const offset=i=>view.getUint32(12+i*4,true);
  if(view.getUint32(0,true)!==PARCEL_MAGIC||blocks<3||bytes.byteLength<(4+blocks)*4||
     offset(0)!==(4+blocks)*4||offset(blocks)!==bytes.byteLength)
    throw Error('Invalid mobile county header');
  for(let i=0;i<blocks;i++)if(offset(i+1)<=offset(i))throw Error('Invalid mobile county block');
  const block=i=>new Uint8Array(bytes,offset(i)-base,offset(i+1)-offset(i));
  const unpack=i=>new Response(new Blob([block(i)]).stream().pipeThrough(new DecompressionStream('gzip')));
  const {core:manifest,counts}=await unpack(0).json();
  if(counts.length!==TABLES.length||counts.some(n=>!Number.isSafeInteger(n)||n<0)||
     counts[TABLES.indexOf('districtLots')]!==lots||
     3+counts.reduce((sum,n)=>sum+Math.ceil(n/TABLE_ROWS),0)+Math.ceil(lots/PARCEL_PAGE)!==blocks)
    throw Error('Mobile county record count mismatch');
  const [index,grid]=await Promise.all([unpack(1).arrayBuffer(),unpack(2).arrayBuffer()]);
  if(index.byteLength!==manifest.pointFloats/2)throw Error('Invalid pavement index');
  manifest.pavementOffsets=new Int32Array(index);
  const roadGrid=openRoadGrid(grid,manifest.pointFloats/8);
  const cache=new Map(),decoder=new TextDecoder();
  const decode=i=>JSON.parse(decoder.decode(inflateSync(block(i))));
  // A single 32 MB JSON string and its intermediate copies previously
  // overlapped the car decode. Only one table page is transient here.
  let cursor=3,firstDeferred;
  for(const [i,field] of TABLES.entries()){
    const count=counts[i],start=cursor;
    cursor+=Math.ceil(count/TABLE_ROWS);
    function read(){
      const rows=[];
      for(let k=0;k<count;k+=TABLE_ROWS){
        const page=decode(start+k/TABLE_ROWS);
        if(page.length!==Math.min(TABLE_ROWS,count-k))throw Error('Invalid county table');
        rows.push(...page);
      }
      return rows;
    }
    // Authoring metadata is retained for inspection but unused by a drive.
    if(field==='movements'){
      firstDeferred=start;
      Object.defineProperty(manifest,field,{enumerable:true,configurable:true,get(){
        const value=read();
        Object.defineProperty(manifest,field,{enumerable:true,value});
        return value;
      }});
    }else manifest[field]=read();
  }
  linkNames(manifest);
  // Neither the header view nor a delayed parcel read should pin the
  // transferred copy of the road data after it has been unpacked.
  view=new DataView(bytes.slice(0,offset(0)));
  base=offset(firstDeferred??cursor);
  bytes=bytes.slice(base);
  function parcelAt(i){
    if(!Number.isInteger(i)||i<0||i>=lots)throw RangeError('Invalid mobile parcel');
    const page=Math.floor(i/PARCEL_PAGE);
    let records=cache.get(page);
    if(records)cache.delete(page);
    else{
      records=decode(cursor+page);
      const first=page*PARCEL_PAGE;
      if(records.length!==Math.min(PARCEL_PAGE,lots-first)||
         records.some((record,n)=>record.id!==manifest.districtLots[first+n].id))
        throw Error('Mobile county parcel mismatch');
      if(cache.size>=PARCEL_CACHE)cache.delete(cache.keys().next().value);
    }
    cache.set(page,records);
    return records[i%PARCEL_PAGE];
  }
  return {manifest,parcelAt,roadGrid,retainedArchiveBytes:view.byteLength+bytes.byteLength,get cachedPages(){return cache.size;}};
}
