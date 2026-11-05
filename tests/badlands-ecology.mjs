import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {buildBadlandsEcology,deriveBadlandsEcology,sampleBadlandsEcology,BADLANDS_ECOLOGY_BYTES,BADLANDS_ECOLOGY_EXTRA_READS} from '../src/badlands-ecology.js';
import {planUndergrowth,UNDERGROWTH_LIMIT,undergrowthAllowed} from '../src/overgrowth.js';
import {terrainGrassSample} from '../src/grass-cover.js';
import {finishBuild} from '../src/cooperative.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';

const artifact='artifacts/fidelity-execution-2026-11-04/';
function stencil(fn,ox=0,oz=0){return Float32Array.from({length:81},(_,i)=>fn(ox+(i%9-4)*16,oz+(Math.floor(i/9)-4)*16));}
function habitat(fn){return sampleBadlandsEcology(deriveBadlandsEcology(stencil(fn),0,0),0,0,[]);}
const crest=habitat((x,z)=>-.012*(x*x+z*z)),channel=habitat((x,z)=>.012*x*x-z*.04),flat=habitat(()=>0);
assert.equal(crest[0],0,'convex crests cannot collect local downhill inflow');
assert(channel[0]>crest[0]+.35,'a receiving gully must collect more local inflow than an exposed crest');
assert.deepEqual(flat,[0,0],'a flat stencil must not invent runoff or terrain shelter');
const upwind=habitat((x,z)=>Math.max(0,-(x*.92+z*.39)-4)*.35),downwind=habitat((x,z)=>Math.max(0,x*.92+z*.39-4)*.35);
assert(upwind[1]>.8&&downwind[1]===0,'only an upwind terrain barrier shelters the root');

function terrain(fn,ox=0,oz=0,aridity=1){
 const g=new THREE.PlaneGeometry(64,64,16,16);g.rotateX(-Math.PI/2);
 const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,fn(ox+p.getX(i),oz+p.getZ(i)));
 g.setAttribute('aridity',new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(aridity),1));return g;
}
const rolling=(x,z)=>Math.sin(x*.037)*4+Math.cos(z*.029)*5+.008*(x-z);
let reads=0,maxReadsPerYield=0,lastReads=0;
const synthetic={county:{},size:64,heightAt:(x,z)=>{reads++;return rolling(x,z);}},g=terrain(rolling),task=buildBadlandsEcology(synthetic,g,0,0);let part;
do{part=task.next();maxReadsPerYield=Math.max(maxReadsPerYield,reads-lastReads);lastReads=reads;}while(!part.done);
const first=part.value;
assert.equal(reads,BADLANDS_ECOLOGY_EXTRA_READS);assert(maxReadsPerYield<=4);assert.equal(first.values.byteLength,BADLANDS_ECOLOGY_BYTES);
assert.deepEqual(first,finishBuild(buildBadlandsEcology(synthetic,g,0,0)),'revisits reproduce the field');
for(const [ox,oz] of [[64,0],[0,64]]){
 const ng=terrain(rolling,ox,oz),next=finishBuild(buildBadlandsEcology(synthetic,ng,ox,oz));
 for(let t=-32;t<=32;t+=2){const x=ox?32:t,z=oz?32:t;assert.deepEqual(sampleBadlandsEcology(first,x,z,[]),sampleBadlandsEcology(next,x,z,[]),'shared world-aligned tile edges must agree');}
 ng.dispose();
}
const nonBadlands=terrain(rolling,0,0,0),beforeSkip=reads;
assert.equal(finishBuild(buildBadlandsEcology(synthetic,nonBadlands,0,0)),null);assert.equal(reads,beforeSkip,'non-badlands must do no extra terrain queries');nonBadlands.dispose();g.dispose();

const dryField={ox:64,oz:0,values:new Float32Array(50)},wetField={...dryField,values:new Float32Array(50).fill(1)};
const planner={seed:42,size:64,county:{districts:{at:()=>({kind:'desert',weight:1}),localLots:()=>[]}},roadCenter:()=>-200,roadHalfWidth:()=>8,roadClearance:()=>100,forestAt:()=>0,nearbyLotsAt:()=>[],groundcoverExcludes:()=>false,neighborhoodLaneAt:()=>0,waterAt:()=>false,liminalExcludes:()=>false,branchExcludes:()=>false};
const original=finishBuild(planUndergrowth(planner,64,0)),exposed=finishBuild(planUndergrowth(planner,64,0,[],dryField)),receiving=finishBuild(planUndergrowth(planner,64,0,[],wetField)),roots=p=>p.map(({x,z})=>[x,z]);
assert.deepEqual(roots(receiving),roots(original));assert.deepEqual(roots(exposed),roots(original),'habitat changes cannot move or add roots');
assert(receiving.some(p=>p.kind==='fern')&&!exposed.some(p=>p.kind==='fern'),'receiving ground admits ferns; exposed ground stays hardy grass');
assert(receiving.some((p,i)=>p.kind==='shrub'&&p.size>exposed[i].size),'shelter increases stature of existing shrub colonies');
assert(receiving.length<=UNDERGROWTH_LIMIT&&receiving.filter(p=>p.kind==='shrub').length<=6);
const elsewhere={...planner,county:{districts:{at:()=>({kind:'village',weight:1}),localLots:()=>[]}}};
assert.deepEqual(finishBuild(planUndergrowth(elsewhere,64,0,[],wetField)),finishBuild(planUndergrowth(elsewhere,64,0)),'other districts remain byte-for-byte unchanged');

// Actual finite-county 08 evidence: final rendered terrain, real masks and
// real colony planner, without a browser or a simplified mock landscape.
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
const shot=JSON.parse(fs.readFileSync(artifact+'captures/final5-matched/capture-07-08-09-10.json')).shots.find(s=>s.id==='08-wet-badlands');
const [x,,z]=shot.snapshot.position,cx=Math.round(x/64),cz=Math.round(z/64),tiles=[],contacts=[];let maximumContactError=0;
const heightAt=world.heightAt.bind(world),normalSurface={y:0,normal:new THREE.Vector3()};
for(let dz=0;dz<2;dz++)for(let dx=0;dx<3;dx++){
 const ox=(cx+dx)*64,oz=(cz+dz)*64,geometry=world.terrainGeometry(ox,oz,64,16),start=performance.now();let calls=0;
 world.heightAt=(x,z)=>{calls++;return heightAt(x,z);};
 const field=finishBuild(buildBadlandsEcology(world,geometry,ox,oz)),elapsed=performance.now()-start;world.heightAt=heightAt;
 assert(field);assert.equal(calls,56);assert.equal(field.values.byteLength,200);
 const trees=world.treesAt(cx+dx,cz+dz),old=finishBuild(planUndergrowth(world,ox,oz,trees)),plants=finishBuild(planUndergrowth(world,ox,oz,trees,field));
 assert.deepEqual(roots(plants),roots(old));assert.deepEqual(plants,finishBuild(planUndergrowth(world,ox,oz,trees,field)));assert(plants.length<=192&&plants.filter(p=>p.kind==='shrub').length<=6);
 let accepted=0;for(const [i,p]of plants.entries()){
  assert(undergrowthAllowed(world,p.x,p.z,p.kind));const normal=world.groundNormalAt(p.x,p.z);if(normal.y<.68)continue;accepted++;
  terrainGrassSample(geometry,64,p.x-ox,p.z-oz,normalSurface);const rootY=world.groundHeightAt(p.x,p.z)-.035,error=Math.abs(rootY+.035-normalSurface.y);maximumContactError=Math.max(maximumContactError,error);
  assert(error<.00003,'production colony roots must meet the exact rendered terrain triangles');
  if(i%13===0)contacts.push({x:p.x,z:p.z,rootY,renderedY:normalSurface.y,error,normalY:normal.y,kind:p.kind,size:p.size,habitat:sampleBadlandsEcology(field,p.x,p.z,[])});
 }
 tiles.push({ox,oz,extraReads:calls,constructionMs:elapsed,bytes:field.values.byteLength,values:Array.from(field.values),planned:plants.length,accepted,species:plants.reduce((out,p)=>(out[p.kind]=(out[p.kind]||0)+1,out),{}),plants});geometry.dispose();
}
const result={passed:true,proxy:'one-hop local D8 convergence and prevailing-wind terrain horizon; not watershed hydrology',synthetic:{crest,channel,flat,upwind,downwind},maxReadsPerYield,bytesPerTile:200,actualView:shot.id,maximumContactError,unchangedRootPositions:true,unchangedOtherDistricts:true,tiles,contacts};
fs.writeFileSync(artifact+'agent-06-badlands-ecology.json',JSON.stringify(result,null,2));
const map=[];map.push('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="510" viewBox="0 0 1080 510"><rect width="1080" height="510" fill="#172028"/><g font-family="sans-serif" fill="#e2e8ed"><text x="24" y="30" font-size="18">View 08 — construction habitat masks and unchanged colony roots</text><text x="24" y="52" font-size="12">Diagnostic map, not a game render. Local runoff proxy and stable prevailing-wind shelter; no watershed simulation.</text>');
for(let channel=0;channel<2;channel++){
 const left=24+channel*530,top=100,scale=2.5,minX=cx*64-32,minZ=cz*64-32;
 map.push(`<text x="${left}" y="84" font-size="14">${channel?'Upwind terrain shelter':'Local rainfall convergence'} (dark = low; bright = high)</text>`);
 for(const tile of tiles){const field={...tile,values:tile.values};
  for(let z=tile.oz-32;z<tile.oz+32;z+=4)for(let x=tile.ox-32;x<tile.ox+32;x+=4){
   const v=sampleBadlandsEcology(field,x+2,z+2,[])[channel],rgb=channel?[40+v*38,48+v*91,46+v*34]:[46+v*40,45+v*82,42+v*130];
   map.push(`<rect x="${left+(x-minX)*scale}" y="${top+(z-minZ)*scale}" width="10" height="10" fill="rgb(${rgb.map(Math.round).join(',')})"/>`);
  }
  map.push(`<rect x="${left+(tile.ox-32-minX)*scale}" y="${top+(tile.oz-32-minZ)*scale}" width="160" height="160" fill="none" stroke="#b7c4ca" stroke-opacity=".22"/>`);
  for(const p of tile.plants)map.push(`<circle cx="${left+(p.x-minX)*scale}" cy="${top+(p.z-minZ)*scale}" r="${p.kind==='shrub'?2.3:p.kind==='fern'?2:1.2}" fill="${p.kind==='shrub'?'#e6a9e4':p.kind==='fern'?'#f4d275':'#becbac'}"/>`);
 }
}
map.push('<text x="24" y="449" font-size="12">Dots: pale = grass, gold = fern, pink = existing shrub. Each square is 64 m. Sampling field: 16 m.</text><text x="24" y="472" font-size="12">Root positions/caps/masks unchanged. Contact samples and exact values: agent-06-badlands-ecology.json</text></g></svg>');
fs.writeFileSync(artifact+'agent-06-badlands-ecology-mask.svg',map.join('\n'));
console.log(JSON.stringify({passed:true,synthetic:result.synthetic,maxReadsPerYield,maximumContactError,actualTiles:tiles.map(({ox,oz,constructionMs,planned,accepted,species})=>({ox,oz,constructionMs,planned,accepted,species})),contacts:contacts.length}));
