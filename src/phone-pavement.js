// Panels and their shared cutters live in the same immutable float stream.
// Keep the entire release available offline. Only expand the pages we touch.
// The page cache is shared by Jolt, road geometry and survey queries.
import { inflateSync } from 'three/addons/libs/fflate.module.js';

export const PAGE_BYTES = 32768;
export const PAGE_LIMIT = 128;
export const PAGE_MAGIC = 0x31505745; // EWP1, little endian

export function openPhonePavement(bytes, length) {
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
