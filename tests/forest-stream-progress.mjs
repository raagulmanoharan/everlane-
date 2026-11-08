import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createForestImpostors,FOREST_LIMITS} from '../src/forest-impostors.js';

const load=THREE.TextureLoader.prototype.loadAsync,now=performance.now;
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
let clock=0,tick=0,builds=0;performance.now=()=>clock+=tick;
const uniforms=Object.fromEntries(['vegTime','vegRevealTime','vegWind','vegRetention','vegWetness','vegSnow','vegAutumn','vegDaylight'].map(k=>[k,{value:0}]));
Object.assign(uniforms,{vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(110,150)},vegFadeRange:{value:new THREE.Vector2(170,210)}});
const world={scene:new THREE.Scene(),seed:42,vegetation:{uniforms},treeCache:new Map(),farGroveCache:new Map()};
// Isolate scheduling/caching from geographic generation; each tile has a
// stable identity, as in the immutable county. Far groves are deliberately empty.
for(let x=-90;x<=90;x++)for(let z=-90;z<=90;z++)world.farGroveCache.set(x+','+z,[]);
world.buildTreePlacements=function*(x,z){builds++;yield;return [{id:x+','+z,wx:x*64,y:4,wz:z*64,scale:1,rotation:0,forest:.7,conifers:.3}];};
const forest=createForestImpostors(world);await forest.ready;
try{
 forest.update(new THREE.Vector3(),true);const initial=builds;
 assert.equal(initial,441);assert.equal(forest.state.instances,441);
 forest.update(new THREE.Vector3(128,0,0),true);
 assert.equal(builds-initial,42,'only the two new columns need placement work');
 const previous=forest.state.rebuilds;
 tick=.02;forest.update(new THREE.Vector3(256,0,0));
 // Change the requested cell while construction is suspended. The completed
 // older reserve still surrounds the car and must publish, then catch up.
 for(let i=0;i<1200&&forest.state.rebuilds===previous;i++){clock+=16.67;forest.update(new THREE.Vector3(384,0,0));}
 assert.equal(forest.state.rebuilds,previous+1,'continuous movement cannot discard every completed reserve');
 assert.deepEqual(forest.state.origin,[256,0]);assert(forest.state.pending,'latest requested centre stays queued');
 tick=0;forest.update(new THREE.Vector3(384,0,0),true);assert.deepEqual(forest.state.origin,[384,0]);
 for(let x=512;x<=2048;x+=128){forest.update(new THREE.Vector3(x,0,0),true);assert(forest.state.placementCacheTiles<=625);assert(forest.state.instances<=FOREST_LIMITS.capacity);}
 const beforeTeleport=forest.state.rebuilds;
 tick=.02;forest.update(new THREE.Vector3(2176,0,0));
 // A remote result must be discarded, unlike the adjacent in-flight reserve.
 for(let i=0;i<1600&&forest.state.rebuilds===beforeTeleport;i++){clock+=16.67;forest.update(new THREE.Vector3(-2048,0,0));}
 assert.equal(forest.state.rebuilds,beforeTeleport+1);assert.deepEqual(forest.state.origin,[-2048,0]);
 tick=0;forest.update(new THREE.Vector3(),true);assert.equal(forest.state.instances,441);
 assert.equal(world.treeCache.size,0,'distant caching never expands the native tree cache');
 console.log('Forest progress: overlap reuse, adjacent movement, eventual latest reserve, teleport discard, fixed capacity and revisit passed.');
}finally{forest.dispose();assert.equal(forest.state.placementCacheTiles,0);performance.now=now;THREE.TextureLoader.prototype.loadAsync=load;}
