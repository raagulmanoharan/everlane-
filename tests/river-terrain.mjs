import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {readAtlas} from '../tools/world/read-atlas.mjs';import {loadCountyAtlas} from '../src/county-atlas.js';import {createMeasuredTerrain,sampleElevationGrid} from '../src/measured-terrain.js';
const root=process.env.COUNTY_ATLAS_ROOT,atlas=readAtlas(),m=atlas.manifest.measuredTerrain;assert(m,'Run against the terrain candidate');
const baseline=readAtlas('public/world/releases/63bc37b932ad1624abb430546993cb4457db8c8feba5b764c7f0f8712dae89d2');
assert.deepEqual(atlas.points,baseline.points,'Every road and paved junction byte retained');assert.deepEqual(atlas.sites,baseline.sites);
for(const k of ['roads','graph','nodes','districtLots','access','clues','lakes','rivers','riverOfHills'])assert.deepEqual(atlas.manifest[k],baseline.manifest[k],k+' preserved');
const sourceRoot='docs/world/river-of-hills/terrain/',source=JSON.parse(fs.readFileSync(sourceRoot+'source.json')),checkpoints=JSON.parse(fs.readFileSync(sourceRoot+'checkpoints.json'));
const hash=b=>createHash('sha256').update(b).digest('hex'),floats=f=>{const b=gunzipSync(fs.readFileSync(f));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
assert.equal(hash(fs.readFileSync(sourceRoot+'source.json')),m.sourceSha256);
const release=root||('public'+(await import('../src/county-config.js')).COUNTY.assetRoot),buffers=m.layers.map(l=>floats(path.join(release,l.file))),field=createMeasuredTerrain(m,buffers);
const grids=source.layers.map(l=>({...l,data:floats(sourceRoot+l.file)}));for(let i=0;i<2;i++)assert.deepEqual(buffers[i],grids[i].data,'DEM bytes are original source samples');
let maxCheckpointError=0;assert.equal(checkpoints.response.samples.length,7);
for(const q of checkpoints.response.samples){const east=q.location.x-m.sourceAnchor.easting,north=q.location.y-m.sourceAnchor.northing,g=grids[Math.max(Math.abs(east),Math.abs(north))<1600?1:0],error=Math.abs(sampleElevationGrid(g,east,north)-Number(q.value));maxCheckpointError=Math.max(maxCheckpointError,error);assert(error<(g.step===8?.15:4),'Independent USGS point query agrees within resampling tolerance');}
// Pixel centres, north/south orientation and metres: a known plane must sample
// analytically, rather than comparing the sampler against a copy of itself.
const plane={count:3,step:4,size:8,data:Float32Array.from([10,14,18,2,6,10,-6,-2,2])};
for(const [e,n]of [[-4,4],[4,-4],[0,0],[1,2],[-3,-1]])assert(Math.abs(sampleElevationGrid(plane,e,n)-(6+e+2*n))<1e-8);
assert.equal(createMeasuredTerrain()(12,13,42),42);assert.throws(()=>createMeasuredTerrain(m),/mismatch/);
assert.throws(()=>createMeasuredTerrain(m,[buffers[0].subarray(1),...buffers.slice(1)]),/mismatch/);
const corrupt=buffers[0].slice();corrupt[4]=NaN;assert.throws(()=>createMeasuredTerrain(m,[corrupt,...buffers.slice(1)]),/mismatch/);
assert.throws(()=>createMeasuredTerrain({...m,matrix:[1,0,0,1]},buffers),/mismatch/);
const world=(e,n)=>[m.worldAnchor[0]+m.matrix[0]*e+m.matrix[1]*n,m.worldAnchor[1]+m.matrix[2]*e+m.matrix[3]*n];
for(const [e,n]of [[6000,0],[-6000,0],[0,6000],[0,-6000],[8000,8000]])assert.equal(field(...world(e,n),91),91);
let maxSeamStep=0;for(const limit of [1600,2000,4500,6000])for(const sign of [-1,1])for(let cross=-4000;cross<=4000;cross+=311){const a=field(...world(sign*limit-.001,cross),91),b=field(...world(sign*limit+.001,cross),91);maxSeamStep=Math.max(maxSeamStep,Math.abs(b-a));assert(Math.abs(a-b)<.02,'No step at resolution/outer boundary');}
let roads=0,protectedProbes=0;
for(const road of atlas.manifest.roads){if(road.id===atlas.manifest.riverOfHills.roadId)continue;let hit=false;
 for(let j=0;j<road.count;j+=Math.max(1,Math.floor(road.count/7))){const k=(road.start+j)*8,x=atlas.points[k],z=atlas.points[k+2];if(Math.hypot(x-m.worldAnchor[0],z-m.worldAnchor[1])>8500)continue;hit=true;
  for(const offset of [-112,-20,0,20,112]){const px=x+atlas.points[k+5]*offset,pz=z-atlas.points[k+4]*offset;assert.equal(atlas.terrainAt(px,pz),baseline.terrainAt(px,pz),'Existing receiving-road banks unchanged: '+road.id);protectedProbes++;}
 }if(hit)roads++;
}
for(const site of atlas.sites)for(const dx of [-site.width/2,0,site.width/2])for(const dz of [-site.depth/2,0,site.depth/2])assert.equal(atlas.terrainAt(site.x+dx,site.z+dz),baseline.terrainAt(site.x+dx,site.z+dz),'Frozen site terrain retained');
// Exercise browser decompression/loading, not only the Node atlas reader.
const browser=await loadCountyAtlas(async url=>{const file=path.join(release,url.split('/').at(-1));return fs.existsSync(file)?new Response(fs.readFileSync(file)):new Response('',{status:404});});
for(const [e,n]of [[0,0],[1024,512],[-1024,512],[3000,1000],[-3500,1700]]){const [x,z]=world(e,n);assert.equal(browser.terrainAt(x,z),atlas.terrainAt(x,z));}
await assert.rejects(()=>loadCountyAtlas(async url=>{const file=url.split('/').at(-1);return file===m.layers[0].file?new Response('',{status:404}):new Response(fs.readFileSync(path.join(release,file)));}),/County map unavailable/);
const report={passed:true,independentCheckpoints:7,maxCheckpointError,maxSeamStep,protectedRoads:roads,protectedProbes,rawBytes:buffers.reduce((s,a)=>s+a.byteLength,0),browserLoader:'pass including missing-file rejection',note:'Numeric geography/continuity checks; no rendered journey or hardware FPS claim'};
fs.mkdirSync('artifacts/river-terrain',{recursive:true});fs.writeFileSync('artifacts/river-terrain/geography-checks.json',JSON.stringify(report,null,2));console.log(report);
