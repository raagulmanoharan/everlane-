import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {World} from '../src/world.js';
import {createForestImpostors,FOREST_LIMITS} from '../src/forest-impostors.js';
import {botanicalAppearance,botanicalPlan} from '../src/botanical-plan.js';

// The shader rejects a 12px guard band to prevent coarse mip streaks.
// Leave a further four pixels between this guard and opaque branches.
const atlas=PNG.sync.read(readFileSync('public/assets/forest-impostors.png'));
assert.equal(atlas.width,8*192);assert.equal(atlas.height,12*192);
for(let y=0;y<atlas.height;y++)for(let x=0;x<atlas.width;x++){
  if(atlas.data[(y*atlas.width+x)*4+3]<.29*255)continue;
  const u=x%192,v=y%192;
  assert.ok(u>=16&&u<176&&v>=16&&v<176,'crown touches the atlas margin');
}

// Production placement/reserve code, with only the GPU texture load replaced.
const load=THREE.TextureLoader.prototype.loadAsync;
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,scene:new THREE.Scene(),vegetation:{uniforms:Object.fromEntries(['vegTime','vegRevealTime','vegWind','vegRetention','vegWetness','vegSnow'].map(k=>[k,{value:0}]))},treeCache:new Map()});
Object.assign(world.vegetation.uniforms,{vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(90,130)},vegFadeRange:{value:new THREE.Vector2(150,210)},vegAutumn:{value:0},vegDaylight:{value:1}});
const forest=createForestImpostors(world);await forest.ready;
try{
 const position=new THREE.Vector3(world.roadCenter(180),50,180);forest.update(position,true);
 const original=forest.state;assert(original.instances>1000&&original.instances<FOREST_LIMITS.capacity);
 const meshes=world.scene.children.filter(m=>m.name==='Instanced four-view forest');assert.equal(meshes.length,2);
 const geometries=meshes.map(m=>m.geometry.uuid).sort();
 const t=Array.from({length:9},(_,i)=>world.treesAt(i-4,3)).flat()[0],plan=botanicalPlan(t,world.seed);assert.deepEqual({...botanicalAppearance(t,world.seed),options:plan.options},plan);
 const geometry=meshes.find(m=>m.visible).geometry,root=geometry.attributes.treeRoot;let index=-1;
 for(let i=0;i<geometry.instanceCount;i++)if(Math.abs(root.getX(i)-t.wx)<.001&&Math.abs(root.getZ(i)-t.wz)<.001){index=i;break;}
 assert(index>=0,'the distant tree must share the nearby tree root');assert(Math.abs(geometry.attributes.treeShape.getX(index)-plan.height)<.001);
 for(const flags of [1,3,2,0]){forest.setReady(t.id,flags);assert.equal(geometry.attributes.treeReady.getX(index),flags,'native LOD readiness updates the matching impostor');}
 forest.setReady(t.id,3,12.5,17.25);
 assert.equal(geometry.attributes.treeBorn.getX(index),12.5);assert.equal(geometry.attributes.treeBorn.getY(index),17.25);
 for(let i=1;i<=4;i++){forest.update(new THREE.Vector3(world.roadCenter(i*-2000),50,i*-2000),true);assert(forest.state.instances<=FOREST_LIMITS.capacity);assert.deepEqual(meshes.map(m=>m.geometry.uuid).sort(),geometries);assert(world.treeCache.size<=25,'far reserve never fills the near tree cache');}
 forest.update(new THREE.Vector3(5000,100,180),true);assert.equal(forest.state.instances,0,'off-corridor exploration cannot expand the forest');
 forest.update(position,true);assert.equal(forest.state.instances,original.instances,'revisits reproduce the forest');
 const revisited=meshes.find(m=>m.visible).geometry,roots=revisited.attributes.treeRoot;let revisitedIndex=-1;
 for(let i=0;i<revisited.instanceCount;i++)if(Math.abs(roots.getX(i)-t.wx)<.001&&Math.abs(roots.getZ(i)-t.wz)<.001){revisitedIndex=i;break;}
 assert(revisitedIndex>=0);assert.equal(revisited.attributes.treeReady.getX(revisitedIndex),3);
 assert.equal(revisited.attributes.treeBorn.getX(revisitedIndex),12.5);assert.equal(revisited.attributes.treeBorn.getY(revisitedIndex),17.25,'handoff timing survives reserve rebuilds');
 console.log(JSON.stringify({passed:true,instances:original.instances,buffers:meshes.length,capacity:FOREST_LIMITS.capacity,sharedRoots:true,readyTransitions:true}));
}finally{forest.dispose();THREE.TextureLoader.prototype.loadAsync=load;}
