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

// The opening archive shares its directory and first tables with the
// full archive. Local parcel pages carry their original page numbers.
export async function openPhoneManifest(bytes,split=false) {
  if(bytes.byteLength<28)throw Error('Truncated mobile county');
  let view=new DataView(bytes),base=0;
  const lots=view.getUint32(4,true),blocks=view.getUint32(8,true);
  const offset=i=>view.getUint32(12+i*4,true);
  if(view.getUint32(0,true)!==PARCEL_MAGIC||blocks<3||bytes.byteLength<(4+blocks)*4||
     offset(0)!==(4+blocks)*4||(!split&&offset(blocks)!==bytes.byteLength)||offset(blocks)>64*1024*1024)
    throw Error('Invalid mobile county header');
  for(let i=0;i<blocks;i++)if(offset(i+1)<=offset(i))throw Error('Invalid mobile county block');
  const pages=Math.ceil(lots/PARCEL_PAGE),first=blocks-pages;
  let slots,complete,outer;
  if(split){
    if(first<3||offset(first)>bytes.byteLength)throw Error('Truncated county tables');
    slots=new Int32Array(pages).fill(-1);
    let pos=offset(first),last=-1,remaining=offset(blocks)-pos;
    while(pos<bytes.byteLength){
      const id=view.getUint32(pos,true);
      if(id>=pages||id<=last)throw Error('Invalid district page');
      const size=offset(first+id+1)-offset(first+id);
      slots[id]=pos+4;
      pos+=4+size;last=id;remaining-=size;
    }
    if(pos!==bytes.byteLength)throw Error('Truncated district page');
    // Keep the local records in their original order. Index the other
    // packet once at boot so publication during driving is a pointer swap.
    let cursor=0;
    for(let i=0;i<pages;i++)if(slots[i]<0){
      slots[i]=-cursor-1;
      cursor+=offset(first+i+1)-offset(first+i);
    }
    complete=tail=>{
      if(!(tail instanceof ArrayBuffer)||tail.byteLength!==remaining)throw Error('Incomplete county districts');
      outer=tail;
      complete=null;
    };
  }
  const block=i=>{
    const start=slots&&i>=first?slots[i-first]:offset(i);
    const size=offset(i+1)-offset(i);
    if(start<0){
      if(!outer)throw Error('District page not resident: '+(i-first));
      return new Uint8Array(outer,-start-1,size);
    }
    return new Uint8Array(bytes,start-base,size);
  };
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
  return {manifest,parcelAt,roadGrid,get complete(){return complete;},get retainedArchiveBytes(){return view.byteLength+bytes.byteLength+(slots?.byteLength??0)+(outer?.byteLength??0);},get cachedPages(){return cache.size;}};
}
