// Snapshot only deterministic CPU results. The renderer still generates the
// actual trees, normals, lighting, draw ranges and LOD transitions at runtime.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {channels} from '../../src/opening-survey.js';
import {chunkWindow} from '../../src/streaming.js';
import {readAtlas} from './read-atlas.mjs';
import {createCountyRoute} from '../../src/county-route.js';
import {World} from '../../src/world.js';
import {createForestImpostors} from '../../src/forest-impostors.js';
import {createWorldBackdrop} from '../../src/world-backdrop.js';
import {avenuePose} from '../../src/crosstown.js';
import {summerField,townAddresses,cinemaParking} from '../../src/narrative/v6-route.js';
import {COUNTY} from '../../src/county-config.js';

const county=readAtlas(),seed=county.manifest.seedNumber,scene=new T.Scene(),position=avenuePose(county);
const uniforms=Object.fromEntries('vegAnchor vegTime vegRevealTime vegWind vegSnow vegAutumn vegDaylight vegLodRange vegFadeRange vegWetness'.split(' ').map(k=>[k,{value:1}]));
const world=Object.assign(Object.create(World.prototype),{
 county,seed,scene,size:64,route:createCountyRoute(county),matrix:new T.Matrix4(),
 treeCache:new Map(),buildingCache:new Map(),vegetation:{uniforms},
 storyField:summerField(townAddresses(county).cinema),pictureField:cinemaParking(county),
 rockTexture:new T.Texture(),grassTexture:new T.Texture(),surfaceUniforms:{surfaceSnow:{value:0}},
 textureLoader:{loadAsync:async()=>new T.Texture()},
});
const forest=world.forestImpostors=createForestImpostors(world);
await forest.ready;
const backdrop=createWorldBackdrop(world);
const start=performance.now();
forest.update(position,true);
const tiles=[],[cx,cz]=forest.state.origin.map(x=>x/64);
for(let x=cx-10;x<=cx+10;x++)for(let z=cz-10;z<=cz+10;z++){
 const key=x+','+z,trees=forest.placements(key);
 assert(Array.isArray(trees));tiles.push([key,trees]);
}
console.log('Forest ms',Math.round(performance.now()-start),forest.state.instances);
const t=performance.now();
backdrop.update(position,{},true);
const rings=[];
scene.traverse(mesh=>{
 const index=mesh.userData.mountainLOD;
 if(!Number.isInteger(index))return;
 const p=mesh.geometry.attributes.position;
 const heights=Float32Array.from({length:p.count},(_,i)=>p.getY(i));
 rings[index]=[mesh.position.x,mesh.position.z,heights];
});
console.log('Backdrop ms',Math.round(performance.now()-t));
assert.equal(rings.length,3);
const ground=[],samples=[],expectedGround=[];
const plan=chunkWindow(position,{maxDistance:220});
for(const {x,z,key} of plan.wanted){
 const g=world.terrainGeometry(x*64,z*64,64,16);
 ground.push(key);
 expectedGround.push(g);
 const y=Float32Array.from({length:289},(_,i)=>g.attributes.position.getY(i));
 for(const a of [y,...Object.keys(channels).map(k=>g.attributes[k].array)])samples.push(Buffer.from(a.buffer));
}
const header=Buffer.from(JSON.stringify({release:COUNTY.assetRoot,seed,ground,origin:forest.state.origin,tiles,
 far:[...world.farGroveCache],layers:rings.map(([x,z,h])=>[x,z,h.length])}));
const n=Buffer.alloc(4);n.writeUInt32LE(header.length);
const data=Buffer.concat([n,header,Buffer.alloc((-header.length)&3),...rings.map(r=>Buffer.from(r[2].buffer)),...samples]);
const url=new URL('../../assets/alder-opening.bin.gz',import.meta.url);
if(process.argv.includes('--write'))writeFileSync(url,gzipSync(data,{level:9}));
const packed=readFileSync(url);
assert(gunzipSync(packed).equals(data),'Opening survey out of date. Regenerate with --write.');
console.log('Survey matches release',packed.length,'bytes');

// Replay the startup path in a second scene. Comparing the final vertex
// attributes catches changes to ordering, tint, LOD, normals or occlusion.
const {primeOpening}=await import('../../src/opening-survey.js');
const replay=Object.assign(Object.create(World.prototype),world,{
 scene:new T.Scene(),treeCache:new Map(),farGroveCache:new Map(),groveCache:new Map(),
});
const cached=replay.forestImpostors=createForestImpostors(replay);
await cached.ready;
const relief=createWorldBackdrop(replay);
assert(await primeOpening(replay,position,()=>new Response(packed)));
cached.update(position,true);
relief.update(position,{},true);
assert.equal(cached.state.instances,forest.state.instances);
const traits=f=>f.reflectionCards.find(m=>m.visible).geometry.attributes.treeRoot.data.array.slice(0,f.state.instances*9);
assert.deepEqual(traits(cached),traits(forest));
const mountains=s=>{const layers=[];s.traverse(m=>{if(Number.isInteger(m.userData.mountainLOD))layers[m.userData.mountainLOD]=m;});return layers;};
const expected=mountains(scene),actual=mountains(replay.scene);
assert.equal(expected.length,3);assert.equal(actual.length,3);
for(const [i,m] of expected.entries()){
 for(const key of ['position','normal','mountainConcavity']){
  assert.deepEqual(actual[i].geometry.attributes[key].array,m.geometry.attributes[key].array);
 }
}
console.log('Verified live and cached forest traits, mountain vertices, normals and concavity.');

assert.equal(replay.openingGround.size,ground.length);
for(const [i,{x,z}] of plan.wanted.entries()){
 const g=replay.terrainGeometry(x*64,z*64,64,16);
 for(const [k,attr] of Object.entries(expectedGround[i].attributes))assert.deepEqual(g.attributes[k].array,attr.array,k);
}
console.log('Identical opening terrain, including UVs and normals:',ground.length);
