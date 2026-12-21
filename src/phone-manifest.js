import {inflateSync} from 'three/addons/libs/fflate.module.js';

export const PARCEL_MAGIC=0x314c5745; // EWL1
export const PARCEL_PAGE=32;
export const PARCEL_CACHE=32;

// One immutable file. Loading a parcel later cannot introduce a network
// dependency, delayed collision proxy or a change of building identity.
export async function openPhoneManifest(bytes) {
  if(bytes.byteLength<24)throw Error('Truncated mobile county');
  const view=new DataView(bytes);
  const lots=view.getUint32(4,true),pages=Math.ceil(lots/PARCEL_PAGE);
  const offset=i=>view.getUint32(12+i*4,true);
  if(view.getUint32(0,true)!==PARCEL_MAGIC||view.getUint32(8,true)!==PARCEL_PAGE||
     bytes.byteLength<(6+pages)*4||offset(0)!==(6+pages)*4||offset(2+pages)!==bytes.byteLength)
    throw Error('Invalid mobile county header');
  for(let i=0;i<pages+2;i++)if(offset(i+1)<=offset(i))throw Error('Invalid mobile county block');
  const block=i=>new Uint8Array(bytes,offset(i),offset(i+1)-offset(i));
  const unpack=i=>new Response(new Blob([block(i)]).stream().pipeThrough(new DecompressionStream('gzip')));
  const [manifest,index]=await Promise.all([unpack(0).json(),unpack(1).arrayBuffer()]);
  if(manifest.districtLots.length!==lots||index.byteLength!==manifest.pointFloats/2)
    throw Error('Mobile county record count mismatch');
  manifest.pavementOffsets=new Int32Array(index);
  const cache=new Map(),decoder=new TextDecoder();
  function parcelAt(i){
    if(!Number.isInteger(i)||i<0||i>=lots)throw RangeError('Invalid mobile parcel');
    const page=Math.floor(i/PARCEL_PAGE);
    let records=cache.get(page);
    if(records)cache.delete(page);
    else{
      records=JSON.parse(decoder.decode(inflateSync(block(2+page))));
      const first=page*PARCEL_PAGE;
      if(records.length!==Math.min(PARCEL_PAGE,lots-first)||
         records.some((record,n)=>record.id!==manifest.districtLots[first+n].id))
        throw Error('Mobile county parcel mismatch');
      if(cache.size>=PARCEL_CACHE)cache.delete(cache.keys().next().value);
    }
    cache.set(page,records);
    return records[i%PARCEL_PAGE];
  }
  return {manifest,parcelAt,get cachedPages(){return cache.size;}};
}
