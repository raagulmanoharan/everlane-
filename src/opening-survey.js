import {COUNTY} from './county-config.js';

// Store the final near-ground attributes by channel. The renderer
// still owns the planes, indices, normals and all physics surface queries.
export const channels={color:3,treeCover:1,fieldMask:1,aridity:1,surfaceRoad:2};

// The optional opening cache never supplies a road, collider, texture or
// scene object. It seeds the existing spatial caches at the survey origin.
export function readOpeningSurvey(buffer,seed,position){
 const n=new DataView(buffer).getUint32(0,true);
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
 const {release,origin,tiles,far,layers}=meta;
 if(release!==COUNTY.assetRoot||meta.seed!==seed||
    origin[0]!==128*Math.round(position.x/128)||origin[1]!==128*Math.round(position.z/128))
   throw Error('Wrong opening survey');
 let at=4+Math.ceil(n/4)*4;
 const heights=layers.map(([x,z,size])=>{
   const samples=new Float32Array(buffer,at,size);
   at+=size*4;
   if(!Number.isFinite(x+z)||!samples.every(Number.isFinite))throw Error('Invalid opening heights');
   return {x,z,samples};
 });
 const ground=new Map();
 for(const key of meta.ground??[]){
   const row=new Float32Array(buffer,at,17*17*9);
   if(ground.has(key)||!row.every(Number.isFinite))throw Error('Invalid opening terrain');
   at+=row.byteLength;
   ground.set(key,row);
 }
 if(at!==buffer.byteLength||heights.length!==3||tiles.length!==441||far.length>4096)
   throw Error('Incomplete opening survey');
 for(const table of [tiles,far])for(const [key,rows] of table){
   if(typeof key!=='string'||!Array.isArray(rows)||rows.some(t=>!Number.isFinite(t.wx+t.y+t.wz+t.scale+t.rotation)))
     throw Error('Invalid opening tree');
 }
 return {tiles,ground,far:new Map(far),heights};
}

export async function primeOpening(world,position,fetcher=fetch){
 // Only the original eastbound opening can use this survey. Custom
 // starting positions, returns and teleports retain live generation.
 if(world.treeCache.size||world.farGroveCache?.size)return false;
 try{
   const response=await fetcher(new URL('../assets/alder-opening.bin.gz',import.meta.url),{signal:AbortSignal.timeout(4500)});
   if(!response.ok)return false;
   let data=await response.arrayBuffer();
   if(new DataView(data).getUint16(0)===0x1f8b)
     data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const survey=readOpeningSurvey(data,world.seed,position);
   world.forestImpostors.seedTiles(survey.tiles);
   world.farGroveCache=survey.far;
   world.openingHeights=survey.heights;
   world.openingGround=survey.ground;
   return true;
 }catch{
   // Offline and older builds use the same deterministic generators.
   return false;
 }
}
