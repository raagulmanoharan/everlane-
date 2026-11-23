import fs from 'node:fs';
import path from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {candidatePaths} from './candidate-paths.mjs';
import {encodeCountyFloats,decodeCountyFloats} from '../../src/county-float-codec.js';
const p=candidatePaths(),manifestFile=path.join(p.atlas,'manifest.json.gz');
const manifest=JSON.parse(gunzipSync(fs.readFileSync(manifestFile))),files=[];
if(manifest.floatTransport)throw Error('Transport already packed; use a fresh unsealed candidate');
const digest=b=>createHash('sha256').update(b).digest('hex');
function pack(name,stride){
 if(name.endsWith('.df32.gz'))return name;
 const file=path.join(p.atlas,name),original=fs.readFileSync(file),raw=name.endsWith('.gz')?gunzipSync(original):original;
 const floats=decodeCountyFloats(raw),encoded=gzipSync(encodeCountyFloats(floats,stride),{level:9});
 if(encoded.length>=original.length)return name;
 const check=decodeCountyFloats(gunzipSync(encoded),{packed:true}),sha256=digest(raw);
 if(digest(new Uint8Array(check.buffer))!==sha256)throw Error('Transport changed values: '+name);
 const next=name.replace(/\.bin(?:\.gz)?$/,'.df32.gz');
 if(next===name)throw Error('Unexpected float filename: '+name);
 fs.writeFileSync(path.join(p.atlas,next),encoded);
 files.push({from:name,to:next,originalBytes:original.length,transferBytes:encoded.length,decodedBytes:raw.length,decodedSha256:sha256,stride});
 return next;
}
manifest.buffers.roads=manifest.buffers.roads.map(name=>pack(name,8));
manifest.buffers.terrain=pack(manifest.buffers.terrain||'terrain.bin',1);
manifest.floatTransport={version:1,method:'lossless-component-bit-delta-byte-planes-gzip',files};
fs.writeFileSync(manifestFile,gzipSync(JSON.stringify(manifest),{level:9}));
// This directory is an isolated candidate. Never mutate an installed release.
for(const f of files)fs.rmSync(path.join(p.atlas,f.from));
fs.rmSync(path.join(p.root,'validated.json'),{force:true});
const report={files,savedBytes:files.reduce((n,f)=>n+f.originalBytes-f.transferBytes,0)};
fs.writeFileSync(path.join(p.root,'transport.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
