// Panels and their shared cutters live in the same immutable float stream.
// Keep the entire release available offline. Only expand the pages we touch.
// The page cache is shared by Jolt, road geometry and survey queries.
import { inflateSync } from 'three/addons/libs/fflate.module.js';

export const PAGE_BYTES = 32768;
export const PAGE_LIMIT = 128;
export const PAGE_MAGIC = 0x31505745; // EWP1, little endian

export function openPhonePavement(bytes, length) {
  return pavementReader(bytes,length);
}

function pavementReader(bytes,length,split=null) {
  const pages = Math.ceil(length * 4 / PAGE_BYTES);
  const headerSize = (pages + 3) * 4;
  if (!Number.isSafeInteger(length) || length<=0 || bytes.byteLength<headerSize)
    throw Error('Truncated phone pavement');
  const header = new DataView(bytes,0,headerSize);
  const offset = i => header.getUint32((2+i)*4,true);
  if (header.getUint32(0,true)!==PAGE_MAGIC || header.getUint32(4,true)!==length ||
      offset(0)!==headerSize || offset(pages)!==(split?.total??bytes.byteLength))
    throw Error('Phone pavement does not match this county');
  for (let i=0; i<pages; i++) if (offset(i+1)<=offset(i)) throw Error('Invalid pavement page');
  const cache = new Map();
  let last = -1, hot;
  function load(page) {

    let block = cache.get(page);
    if (block) cache.delete(page);
    else {
      // Resolve the page before touching the LRU, including on a failed
      // lookup while the next part of the county is still downloading.
      const size=offset(page+1)-offset(page);
      const input=split?split.page(page,size):new Uint8Array(bytes,offset(page),size);
      // The consumer reads numbers, never retains a view. Reuse evicted
      // storage so a long trip doesn't generate a stream of ArrayBuffers.
      if (cache.size===PAGE_LIMIT) {
        const oldest = cache.keys().next().value;
        block = cache.get(oldest);
        cache.delete(oldest);
      } else block = new Float32Array(PAGE_BYTES/4);
      const raw = inflateSync(input,{out:new Uint8Array(block.buffer)});
      if (raw.byteLength!==Math.min(PAGE_BYTES,length*4-page*PAGE_BYTES)) throw Error('Incomplete pavement page');
    }
    cache.set(page,block);
    last=page;
    hot=block;
  }
  return {
    length,
    read(i) {
      const page = Math.floor(i/(PAGE_BYTES/4));
      if (page!==last) load(page);
      return hot[i%(PAGE_BYTES/4)];
    },
    get residentBytes() { return bytes.byteLength+(split?.extraBytes??0)+cache.size*PAGE_BYTES; },
  };
}

// Keep the original offsets and LRU. Validate each complete packet before
// making its pages available. Never substitute blank geometry.
export function openDeparture(packet,length){
  const pages=Math.ceil(length*4/PAGE_BYTES),size=(pages+3)*4;
  if(packet.byteLength<size+4)throw Error('Incomplete departure directory');
  const dir=new DataView(packet),offset=i=>dir.getUint32((2+i)*4,true);
  const total=offset(pages),n=dir.getUint32(size,true);
  if(n>=pages||!n||total>length*5+size||packet.byteLength<size+4+n*4)
    throw Error('Invalid departure directory');
  // Nonnegative offsets point into the departure packet. Negative ones
  // encode -(offset + 1) into the outer packet, including its first byte.
  const slots=new Int32Array(pages);
  let outer;
  const reader=pavementReader(packet,length,{
    total,
    get extraBytes(){return slots.byteLength+(outer?.byteLength??0);},
    page(i,size){
      const slot=slots[i];
      if(slot>=0)return new Uint8Array(packet,slot,size);
      if(!outer)throw Error('Pavement page not resident: '+i);
      return outer.subarray(-slot-1,-slot-1+size);
    }
  });
  let cursor=size+4+n*4,prior=-1;
  for(let j=0;j<n;j++){
    const i=dir.getUint32(size+4+j*4,true);
    if(i<=prior||i>=pages)throw Error('Invalid departure page');
    const len=offset(i+1)-offset(i);
    if(cursor+len>packet.byteLength)throw Error('Incomplete departure page');
    slots[i]=cursor;cursor+=len;prior=i;
  }
  if(cursor!==packet.byteLength)throw Error('Invalid departure size');
  let remaining=0;
  for(let i=0;i<pages;i++)if(!slots[i]){
    slots[i]=-remaining-1;
    remaining+=offset(i+1)-offset(i);
  }
  reader.complete=tail=>{
    const data=tail instanceof ArrayBuffer?new Uint8Array(tail):tail;
    if(!(data instanceof Uint8Array)||data.byteLength!==remaining)throw Error('Incomplete county roads');
    outer=data;
    delete reader.complete;
  };
  return reader;
}
