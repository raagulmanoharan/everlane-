// Panels and their shared cutters live in the same immutable float stream.
// Keep the entire release available offline. Only expand the pages we touch.
// The page cache is shared by Jolt, road geometry and survey queries.
import { inflateSync } from 'three/addons/libs/fflate.module.js';

export const PAGE_BYTES = 32768;
export const PAGE_LIMIT = 128;
export const PAGE_MAGIC = 0x31505745; // EWP1, little endian

export function openPhonePavement(bytes, length, available) {
  const pages = Math.ceil(length * 4 / PAGE_BYTES);
  const headerSize = (pages + 3) * 4;
  if (!Number.isSafeInteger(length) || length<=0 || bytes.byteLength<headerSize)
    throw Error('Truncated phone pavement');
  const header = new DataView(bytes,0,headerSize);
  const offset = i => header.getUint32((2+i)*4,true);
  if (header.getUint32(0,true)!==PAGE_MAGIC || header.getUint32(4,true)!==length ||
      offset(0)!==headerSize || offset(pages)!==bytes.byteLength)
    throw Error('Phone pavement does not match this county');
  for (let i=0; i<pages; i++) if (offset(i+1)<=offset(i)) throw Error('Invalid pavement page');
  const cache = new Map();
  let last = -1, hot;
  function load(page) {
    if(available&&!available[page])throw Error("Pavement page not resident: "+page);
    let block = cache.get(page);
    if (block) cache.delete(page);
    else {
      // The consumer reads numbers, never retains a view. Reuse evicted
      // storage so a long trip doesn't generate a stream of ArrayBuffers.
      if (cache.size===PAGE_LIMIT) {
        const oldest = cache.keys().next().value;
        block = cache.get(oldest);
        cache.delete(oldest);
      } else block = new Float32Array(PAGE_BYTES/4);
      const input = new Uint8Array(bytes,offset(page),offset(page+1)-offset(page));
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
    get residentBytes() { return bytes.byteLength+cache.size*PAGE_BYTES; },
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
  const bytes=new Uint8Array(total),available=new Uint8Array(pages);
  bytes.set(new Uint8Array(packet,0,size));
  const reader=openPhonePavement(bytes.buffer,length,available);
  let cursor=size+4+n*4,prior=-1;
  for(let j=0;j<n;j++){
    const i=dir.getUint32(size+4+j*4,true);
    if(i<=prior||i>=pages)throw Error('Invalid departure page');
    const len=offset(i+1)-offset(i);
    if(cursor+len>packet.byteLength)throw Error('Incomplete departure page');
    bytes.set(new Uint8Array(packet,cursor,len),offset(i));
    available[i]=1;cursor+=len;prior=i;
  }
  if(cursor!==packet.byteLength)throw Error('Invalid departure size');
  const remaining=total-size-(cursor-size-4-n*4);
  reader.complete=tail=>{
    const data=tail instanceof ArrayBuffer?new Uint8Array(tail):tail;
    if(data.byteLength!==remaining)throw Error('Incomplete county roads');
    let pos=0;
    for(let i=0;i<pages;i++)if(!available[i]){
      const len=offset(i+1)-offset(i);
      bytes.set(data.subarray(pos,pos+len),offset(i));
      pos+=len;
    }
    available.fill(1);
    delete reader.complete;
  };
  return reader;
}
