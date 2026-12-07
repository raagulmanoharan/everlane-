// Read-only inventory of the selected release. Run before proposing a spatial
// split: parcels participate in grading/collision as well as visual placement.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname,basename} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {COUNTY} from '../src/county-config.js';

const output=process.argv[2];
if(!output||process.argv.length!==3)throw Error('Usage: node tools/profile-county-payload.mjs OUTPUT.json');
const root=resolve('public'+COUNTY.assetRoot),sha=data=>createHash('sha256').update(data).digest('hex');
const raw=await readFile(resolve(root,'manifest.json.gz')),decoded=gunzipSync(raw),manifest=JSON.parse(decoded);
const components=Object.entries(manifest).map(([key,value])=>({key,jsonBytes:Buffer.byteLength(JSON.stringify(value)),records:Array.isArray(value)?value.length:null})).sort((a,b)=>b.jsonBytes-a.jsonBytes);
const files=[],names=['manifest.json.gz','trunk.bin','sites.json','regions.json',...manifest.buffers.roads,...manifest.buffers.pavement,manifest.buffers.terrain||'terrain.bin',...(manifest.measuredTerrain?.layers||[]).map(l=>l.file)];
for(const name of new Set(names)){
  if(basename(name)!==name)throw Error('Release file must be local: '+name);
  const bytes=name==='manifest.json.gz'?raw:await readFile(resolve(root,name));
  files.push({name,encodedBytes:bytes.length,sha256:sha(bytes)});
}
const parcelFields=new Map(),ids=new Set();
for(const lot of manifest.districtLots||[]){
  if(typeof lot.id!=='string'||ids.has(lot.id))throw Error('Missing/duplicate parcel identity');ids.add(lot.id);
  for(const [key,value] of Object.entries(lot))parcelFields.set(key,(parcelFields.get(key)||0)+Buffer.byteLength(JSON.stringify(value)));
}
const report={kind:'Read-only released county payload inventory; not a regional loader or performance result',release:COUNTY.assetRoot,
  manifest:{encodedBytes:raw.length,decodedBytes:decoded.length,sha256:sha(raw),components},
  safetyWarning:'Do not omit districtLots or ordinal road/pavement buffers from the runtime. Parcel footprints/heights/colliders affect grading and driving support. Regional delivery needs explicit safety descriptors and parity tests.',
  parcelIdentity:{count:ids.size,orderedIdsAndAppearanceSha256:sha(JSON.stringify((manifest.districtLots||[]).map(l=>[l.id,l.index,l.variant,l.facadeTone,l.decay,l.roofRise,l.colliders])))},
  parcelFieldValueBytes:[...parcelFields].map(([key,jsonValueBytes])=>({key,jsonValueBytes})).sort((a,b)=>b.jsonValueBytes-a.jsonValueBytes),
  countyEncodedBytes:files.reduce((n,f)=>n+f.encodedBytes,0),files};
await mkdir(dirname(resolve(output)),{recursive:true});await writeFile(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({output,release:report.release,countyEncodedBytes:report.countyEncodedBytes,manifestDecodedBytes:decoded.length,parcels:ids.size,largestComponents:components.slice(0,6)}));
