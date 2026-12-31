import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readOpeningSurvey,primeOpening} from '../src/opening-survey.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {avenuePose} from '../src/crosstown.js';

const county=readAtlas(),seed=county.manifest.seedNumber,position=avenuePose(county);
const packed=readFileSync(new URL('../assets/alder-opening.bin.gz',import.meta.url));
const raw=Uint8Array.from(gunzipSync(packed)).buffer;
const valid=readOpeningSurvey(raw,seed,position);
assert.equal(valid.tiles.length,441);
assert.equal(new Set(valid.tiles.map(([key])=>key)).size,441);
assert.equal(valid.heights.reduce((sum,h)=>sum+h.samples.length,0),169347);
assert.throws(()=>readOpeningSurvey(raw,seed+1,position));
assert.throws(()=>readOpeningSurvey(raw,seed,{...position,x:position.x+256}));
assert.throws(()=>readOpeningSurvey(raw.slice(0,-4),seed,position));
const world={seed,treeCache:new Map(),forestImpostors:{seedTiles(rows){world.rows=rows;}}};
for(const fetcher of [()=>Promise.reject(Error('offline')),()=>new Response('missing',{status:404}),
 ()=>new Response(packed.subarray(0,200)),()=>new Response('not found')]){
 assert.equal(await primeOpening(world,position,fetcher),false);
 assert(!world.rows&&!world.openingHeights&&!world.farGroveCache);
}
for(const bytes of [packed,raw]){
 world.farGroveCache=null;
 assert(await primeOpening(world,position,()=>new Response(bytes)));
 assert.deepEqual(world.rows,valid.tiles);
 assert.deepEqual(world.openingHeights,valid.heights);
 assert.deepEqual(world.farGroveCache,valid.far);
 let fetched=false;
 assert.equal(await primeOpening(world,position,()=>{fetched=true;}),false);
 assert(!fetched);
}
console.log('Opening survey loaded, decoded and rejected safely on stale or missing inputs.');
