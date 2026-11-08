// Compare actual deterministic terrain/grass generation across two checkouts.
// No renderer, synthetic geometry substitution, timings or FPS claims.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as THREE from 'three';

const baseline=process.argv[2],output=process.argv[3]||'artifacts/groundcover-output-parity.json';
if(!baseline)throw Error('Usage: node tools/compare-groundcover-output.mjs BASELINE_CHECKOUT [REPORT]');
const finish=task=>{let r;do{r=task.next();}while(!r.done);return r.value;};
function hashParts(parts){const h=createHash('sha256');for(const p of parts)h.update(ArrayBuffer.isView(p)?new Uint8Array(p.buffer,p.byteOffset,p.byteLength):String(p));return h.digest('hex');}
async function capture(root){
 const load=file=>import(pathToFileURL(join(root,file)).href);
 const [{World},{readAtlas},{buildGrassCover},{createForestImpostors}]=await Promise.all([load('src/world.js'),load('tools/world/read-atlas.mjs'),load('src/grass-cover.js'),load('src/forest-impostors.js')]);
 const county=readAtlas(),geometry=new THREE.PlaneGeometry(),material=new THREE.MeshBasicMaterial();
 const world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,size:64,matrix:new THREE.Matrix4(),treeCache:new Map(),buildingCache:new Map(),grass:{geometry,material}});
 const tiles=[[-110,-374],[-114,-369],[-116,-367]];
 for(const id of ['keeper_pier','north_observatory','sad_hill']){
  const p=world.authored().plan(id);assert(p,`Missing released destination ${id}`);
  tiles.push([Math.round((p.x+p.width*.35)/64),Math.round(p.z/64)]);
 }
 const road=county.roads.get(county.manifest.riverOfHills.roadId),k=(road.start+Math.floor(road.count/2))*8;
 tiles.push([Math.round((county.points[k]+25)/64),Math.round(county.points[k+2]/64)]);
 const samples=[];
 for(const [cx,cz]of tiles){
  const terrain=world.terrainGeometry(cx*64,cz*64,64,16),grass=finish(buildGrassCover(world,terrain,cx,cz)),count=grass?.count||0;
  const terrainParts=[];for(const [name,a]of Object.entries(terrain.attributes).sort(([a],[b])=>a.localeCompare(b)))terrainParts.push(name,a.array);
  terrainParts.push(terrain.index.array);
  samples.push({tile:[cx,cz],terrain:hashParts(terrainParts),grassCount:count,
   grass:hashParts(grass?[grass.instanceMatrix.array.subarray(0,count*16),grass.instanceColor.array.subarray(0,count*3),grass.userData.detailVariants.subarray(0,count)]:[]),
   trees:hashParts([JSON.stringify(world.treesAt(cx,cz))])});
  if(grass)world.recycleGrass(grass);terrain.dispose();
 }
 const forestSamples=[],textureLoad=THREE.TextureLoader.prototype.loadAsync;
 // No GPU/asset substitute enters the game. The CPU identity comparison needs
 // only empty texture handles for the forest material's unused atlas bindings.
 THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
 let forest;
 try{
  world.scene=new THREE.Scene();world.vegetation={uniforms:Object.fromEntries(['vegTime','vegRevealTime','vegWind','vegRetention','vegWetness','vegSnow','vegAutumn','vegDaylight'].map(k=>[k,{value:0}]))};
  Object.assign(world.vegetation.uniforms,{vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(110,150)},vegFadeRange:{value:new THREE.Vector2(170,210)}});
  forest=createForestImpostors(world);await forest.ready;
  for(let i=0;i<3;i++){
   const position=new THREE.Vector3(-7030.6178-i*64,36.9,-23958.7937+i*96);forest.update(position,true);
   const mesh=world.scene.children.find(m=>m.name==='Instanced four-view forest'&&m.visible),g=mesh.geometry,parts=[];
   for(const [name,a]of Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b))){
    if(a.isInterleavedBufferAttribute)parts.push(name,a.data.array.subarray(0,g.instanceCount*a.data.stride));
    else if(a.isInstancedBufferAttribute)parts.push(name,a.array.subarray(0,g.instanceCount*a.itemSize));
   }
   forestSamples.push({position:position.toArray(),instances:g.instanceCount,traits:hashParts(parts)});
  }
 }finally{forest?.dispose();THREE.TextureLoader.prototype.loadAsync=textureLoad;}
 const limits={atlas:county.queryIndexState||null,surface:world.surfaceContext().state};
 for(const list of world.grassPool?.values()||[])for(const mesh of list)mesh.dispose();geometry.dispose();material.dispose();
 return {root,samples,forestSamples,limits};
}
const before=await capture(resolve(baseline)),after=await capture(process.cwd());
assert.deepEqual(after.samples,before.samples,'actual terrain attributes, grass transforms/colors/variants and tree identities must match exactly');
assert.deepEqual(after.forestSamples,before.forestSamples,'all near and distant forest-card traits must match across reserve shifts');
assert(after.limits.atlas.bytes<=after.limits.atlas.maximumBytes);
assert(after.limits.surface.indexBytes<=after.limits.surface.maximumIndexBytes);
const report={passed:true,scope:'Exact deterministic output at seven released city, destination and River of Hills tiles, plus three real county forest reserves; no rendering or hardware timing',before,after};
mkdirSync(resolve(output,'..'),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
