import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {buildCountyDelivery,packCountyFile} from '../tools/world/county-delivery.mjs';
import {COUNTY} from '../src/county-config.js';
import {loadCountyAtlas} from '../src/county-atlas.js';
import {decodeCountyFloatsAsync} from '../src/county-float-codec.js';

const root='public'+COUNTY.assetRoot;
const {paths,assets}=buildCountyDelivery(root);
const files=new Map(assets.map(f=>['/'+f.fileName,f.source]));
assert.equal(files.size,assets.length);
const report={release:COUNTY.assetRoot,original:0,transfer:0,files:[]};
const sha=b=>createHash('sha256').update(b).digest('hex');
for(const [name,url] of Object.entries(paths)){
 const before=readFileSync(root+'/'+name),packed=files.get(url);
 assert(packed.length<before.length);
 assert.equal(url,'/world/transfer/'+sha(packed).slice(0,24)+'.df32.gz');
 const raw=name.endsWith('.gz')?gunzipSync(before):before;
 const decoded=await decodeCountyFloatsAsync(gunzipSync(packed),{packed:true});
 assert(raw.equals(Buffer.from(decoded.buffer,decoded.byteOffset,decoded.byteLength)),name);
 report.original+=before.length;report.transfer+=packed.length;
 report.files.push({name,url,original:before.length,transfer:packed.length,decoded:raw.length,decodedSHA256:sha(raw)});
}
assert.equal(packCountyFile('future.df32.gz',Buffer.alloc(0),8),null);
assert.equal(packCountyFile('tiny.bin',Buffer.alloc(4),1),null);

// Exercise the shipping reader, including CDNs that strip the gzip layer.
// An absent buffer must fail rather than load different geography.
const requested=new Set();
let hostDecoded=0;
const load=async url=>{
 assert(!requested.has(url),'repeated request '+url);
 requested.add(url);
 const packed=files.get(url);
 if(packed)return new Response(hostDecoded++%2?gunzipSync(packed):packed);
 assert(url.startsWith(COUNTY.assetRoot+'/'));
 assert(!Object.hasOwn(paths,url.split('/').at(-1)),'original requested as well as compressed data');
 return new Response(readFileSync('public'+url));
};
const atlas=await loadCountyAtlas(load,paths);
assert.equal(sha(Buffer.from(atlas.points.buffer)),atlas.manifest.sha256);
for(const url of files.keys())assert(requested.has(url));
assert(Number.isFinite(atlas.terrainAt(-30502,-43084)));
if(files.size){
 const failed=files.keys().next().value;
 await assert.rejects(loadCountyAtlas(async url=>url===failed?new Response('',{status:404}):
   new Response(files.get(url)??readFileSync('public'+url)),paths),/County map unavailable/);
}
report.saved=report.original-report.transfer;
report.requests=requested.size;
console.log(JSON.stringify(report,null,2));
