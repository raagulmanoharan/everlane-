// Run after vite build. Exercise the same loader and emitted buffers as the game.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {COUNTY} from '../src/county-config.js';
import {loadCountyAtlas} from '../src/county-atlas.js';
import {parcelIndex} from '../src/lot-pages.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {mapRoads,indexMapRoads} from '../src/map-roads.js';
import {crosstownIntro,DRIVE_STARTS,driveStartPose} from '../src/drive-starts.js';

const dir='dist'+COUNTY.assetRoot;
const files=readdirSync(dir);
const names=files.filter(f=>/^[a-f0-9]{64}\.json\.gz$/.test(f));
assert.equal(names.length,1);
const name=names[0];
const served=new Map();
const fetcher=async url=>{
  const b=readFileSync('dist'+url);
  const id=url.split('/').at(-1);
  if(/^[a-f0-9]{64}\./.test(id))assert.equal(createHash('sha256').update(b).digest('hex'),id.split('.')[0]);
  served.set(id,b.length);
  return new Response(b);
};
const compact=await loadCountyAtlas(fetcher,name);
assert(!served.has('manifest.json.gz'),'silent fallback to original');
const original=JSON.parse(gunzipSync(readFileSync(dir+'/manifest.json.gz')));
const originalLots=original.districtLots;
const meta=JSON.parse(gunzipSync(readFileSync(dir+'/'+name)));
assert(meta.lotPages.lengths.length>0);
assert(served.has(meta.lotPages.file));
assert(meta.lotPages.lengths.every(n=>n>0&&n<1024*1024));
const packedFiles=[...meta.buffers.roads,meta.buffers.terrain];
const sources=[...original.buffers.roads,original.buffers.terrain||'terrain.bin'];
for(const [i,target] of packedFiles.entries()){
  if(target===sources[i])continue;
  assert(target.endsWith('.df32.gz'));
  assert(served.has(target));
}

const lots=parcelIndex(compact.manifest).lots;
const cold=()=>lots.filter(l=>!Object.hasOwn(l,'colliders')).length;
assert.equal(cold(),originalLots.length);
const starts=[crosstownIntro(compact,new URLSearchParams()).pose,...DRIVE_STARTS.map(d=>driveStartPose(compact,d))];
assert(starts.every(Boolean));
const {x,z}=starts[0];
const nearby=compact.districts.within(x,z,220);
assert(nearby.length>0&&cold()>lots.length*.9);
const openingCold=cold();
assert(compact.districts.localLots(nearby[0].x,nearby[0].z).includes(nearby[0]));
assert(compact.districts.near(nearby[0].z,1).includes(nearby[0]));
const byId=new Map(originalLots.map(l=>[l.id,l]));
for(const lot of nearby)assert.deepEqual(lot,byId.get(lot.id));
assert.deepEqual(compact.districts.within(x,z,220),nearby);
const world=Object.assign(Object.create(World.prototype),{county:compact,size:64,seed:compact.manifest.seedNumber,route:createCountyRoute(compact)});
const paths=mapRoads(compact,world.authored().all()),index=indexMapRoads(paths);
const counts=[];
for(const {x,z} of [...starts,...original.nodes.filter((_,i)=>i%143===0)]){
  const check=({bounds:b})=>b[0]<=x+340&&b[2]>=x-340&&b[1]<=z+340&&b[3]>=z-340;
  const candidates=[...index.query(x,z,340)];
  counts.push(candidates.length);
  assert.deepEqual(candidates.filter(check).map(p=>p.r.id),paths.filter(check).map(p=>p.r.id));
}
assert.equal(compact.districts.lots,compact.manifest.districtLots);
assert.equal(cold(),0);
assert.deepEqual(compact.manifest.districtLots,originalLots);
const total=[...served.values()].reduce((a,b)=>a+b,0);
const rawNames=['manifest.json.gz','sites.json','regions.json','trunk.bin',...original.buffers.roads,
  ...original.buffers.pavement,...original.measuredTerrain.layers.map(l=>l.file),original.buffers.terrain||'terrain.bin'];
const previous=rawNames.reduce((s,f)=>s+readFileSync(dir+'/'+f).length,0);
assert(total<previous,'packed geography needs to be smaller than its source');
assert.equal(createHash('sha256').update(new Uint8Array(compact.points.buffer)).digest('hex'),original.sha256);
console.log({files:served.size,total,previous,openingCold,lots:lots.length,paths:paths.length,queries:counts.length,medianCandidates:counts.slice(0,11).sort((a,b)=>a-b)[5]});
