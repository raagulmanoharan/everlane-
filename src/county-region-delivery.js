import {COUNTY_REGION_FORMAT,validateCountyRegion} from './county-region-package.js';
export const REGION_DELIVERY_BUDGET=Object.freeze({requests:2,regions:24,encodedBytes:4*1024*1024,decodedBytes:2*1024*1024,residentBytes:12*1024*1024,timeoutMs:15000});
// Read under the immutable manifest's bound, cancelling before buffering an
// oversized response. Content-Length alone cannot protect chunked responses.
export async function readCountyRegionResponse(response,entry){
 const limit=entry.encodedBytes;
 if(!Number.isSafeInteger(limit)||limit<1||limit>REGION_DELIVERY_BUDGET.encodedBytes)throw Error('Invalid regional encoded byte limit');
 const header=response.headers.get('content-length');
 if(header!==null&&Number(header)!==limit){await response.body?.cancel();throw Error('Regional encoded length mismatch');}
 if(!response.body)throw Error('Regional response has no body');
 const reader=response.body.getReader(),pieces=[];let length=0;
 try{
  for(;;){const{done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit)throw Error('Regional response exceeded byte budget');pieces.push(value);}
 }catch(error){await reader.cancel(error);throw error;}finally{reader.releaseLock();}
 if(length!==limit)throw Error('Regional encoded length mismatch');
 const bytes=new Uint8Array(length);let offset=0;for(const piece of pieces){bytes.set(piece,offset);offset+=piece.byteLength;}return bytes;
}
export async function decodeCountyRegion(bytes,entry,{release,key,parcels}){
 if(bytes.byteLength!==entry.encodedBytes||bytes.byteLength>REGION_DELIVERY_BUDGET.encodedBytes||entry.decodedBytes>REGION_DELIVERY_BUDGET.decodedBytes)throw Error('Regional package byte budget mismatch');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(hash!==entry.sha256)throw Error('Regional package hash mismatch');
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),reader=stream.getReader(),pieces=[];let length=0;
 try{for(;;){const{done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>entry.decodedBytes||length>REGION_DELIVERY_BUDGET.decodedBytes)throw Error('Regional decompression exceeded budget');pieces.push(value);}}catch(error){await reader.cancel(error);throw error;}finally{reader.releaseLock();}
 if(length!==entry.decodedBytes)throw Error('Regional decoded length mismatch');const data=new Uint8Array(length);let offset=0;for(const piece of pieces){data.set(piece,offset);offset+=piece.length;}
 return validateCountyRegion(JSON.parse(new TextDecoder().decode(data)),{release,key,parcels});
}
// No physical state is mutated here. Consumers publish detail only after get()
// returns a verified record. Missing/failed detail retains the safety-core proxy.
export function createCountyRegionDelivery(index,{root,parcels,fetcher=fetch,load,retire=()=>{}}){
 if(index.version!==COUNTY_REGION_FORMAT||!index.release||!index.entries)throw Error('Regional index version mismatch');
 for(const entry of Object.values(index.entries))if(!Number.isSafeInteger(entry.decodedBytes)||entry.decodedBytes<1||entry.decodedBytes>REGION_DELIVERY_BUDGET.decodedBytes)throw Error('Invalid regional byte limit');
 const records=new Map(),active=new Map();let desired=new Set(),closed=false,residentBytes=0,peakBytes=0,completed=0,cancelled=0,failed=0,peakRequests=0;
 const loadEntry=load||(async(key,entry,signal)=>{
  if(!/^[a-zA-Z0-9_.-]+$/.test(entry.file)||!entry.file.includes(entry.sha256))throw Error('Regional filename is not immutable');
  const response=await fetcher(root+'/'+entry.file,{signal:AbortSignal.any([signal,AbortSignal.timeout(REGION_DELIVERY_BUDGET.timeoutMs)])});if(!response.ok)throw Error('Regional request failed: '+response.status);
  // The publisher must serve .gz as application/octet-stream, not HTTP
  // Content-Encoding; the encoded content hash is the delivery contract.
  return decodeCountyRegion(await readCountyRegionResponse(response,entry),entry,{release:index.release,key,parcels});
 });
 function evict(key){const record=records.get(key);if(record?.status==='ready'){residentBytes-=record.bytes;retire(record.value);}records.delete(key);}
 async function start(key,entry){
  const controller=new AbortController(),job={controller};active.set(key,job);peakRequests=Math.max(peakRequests,active.size);records.set(key,{status:'loading'});
  try{
   const value=await loadEntry(key,entry,controller.signal);
   if(closed||controller.signal.aborted||!desired.has(key)){retire(value);return;}
   while(residentBytes+entry.decodedBytes>REGION_DELIVERY_BUDGET.residentBytes){const victim=[...records.keys()].find(k=>!desired.has(k)&&records.get(k).status==='ready');if(!victim)throw Error('Regional resident byte budget exhausted');evict(victim);}
   residentBytes+=entry.decodedBytes;peakBytes=Math.max(peakBytes,residentBytes);records.set(key,{status:'ready',value,bytes:entry.decodedBytes});completed++;
  }catch(error){if(!closed&&!controller.signal.aborted){failed++;records.set(key,{status:'failed',reason:String(error.message||error).slice(0,160)});}}
  finally{active.delete(key);if(controller.signal.aborted)records.delete(key);pump();}
 }
 function pump(){if(closed)return;for(const key of desired){if(active.size>=REGION_DELIVERY_BUDGET.requests)break;if(records.has(key)||active.has(key))continue;void start(key,index.entries[key]);}}
 return{
  setDesired(keys){
   if(closed)throw Error('Regional delivery is disposed');const next=new Set(keys);
   if(next.size>REGION_DELIVERY_BUDGET.regions||[...next].some(k=>!index.entries[k]))throw Error('Invalid regional request window');
   if([...next].reduce((n,k)=>n+index.entries[k].decodedBytes,0)>REGION_DELIVERY_BUDGET.residentBytes)throw Error('Regional desired byte budget exceeded');
   desired=next;
   for(const[key,job]of active)if(!desired.has(key)&&!job.controller.signal.aborted){job.controller.abort();cancelled++;}
   for(const key of records.keys())if(!desired.has(key)&&!active.has(key))evict(key);
   pump();
  },
  get:key=>records.get(key)?.status==='ready'?records.get(key).value:null,
  retry(key){if(desired.has(key)&&records.get(key)?.status==='failed'){records.delete(key);pump();}},
  get state(){return{closed,desired:desired.size,active:active.size,ready:[...records.values()].filter(v=>v.status==='ready').length,residentBytes,peakBytes,peakRequests,completed,cancelled,failed,failures:[...records].filter(([,r])=>r.status==='failed').map(([key,r])=>({key,reason:r.reason}))};},
  dispose(){if(closed)return;closed=true;desired.clear();for(const job of active.values())job.controller.abort();for(const key of records.keys())evict(key);},
 };
}
