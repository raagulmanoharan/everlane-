import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPreRainDust,gustGroundAt,GUST_DUST_BUDGET} from '../src/pre-rain-dust.js';
const world={seed:7,roadCenter:()=>0,roadHalfWidth:()=>8,roadSurfaceAt:()=>2,groundHeightAt:()=>1,ruralFieldAt:()=>({type:'barren'}),forestAt:()=>0};
assert.deepEqual(gustGroundAt(world,0,0),[2,0,1]);assert.deepEqual(gustGroundAt(world,10,0),[1,.8,1]);
assert.deepEqual(gustGroundAt(world,20,0),[1,.85,1]);
for(const key of ['waterAt','buildingInfluence','authoredExcludes'])assert.deepEqual(gustGroundAt({...world,[key]:()=>true},20,0),[0,0,0]);
assert.deepEqual(gustGroundAt({...world,authored:()=>({underpassAt:()=>true})},0,0),[0,0,0]);
assert.equal(gustGroundAt({...world,branchExcludes:()=>true},20,0)[1],0);
assert.equal(gustGroundAt({...world,neighborhoodLaneAt:()=>1},20,0)[1],0);
const scene=new THREE.Scene(),field=createPreRainDust(scene,world),anchor=new THREE.Vector3(0,0,0),weather={wind:.4,daylight:.3,gustFront:{intensity:.7,dust:.7,mist:.1}};
const roots=field.geometry.attributes.position,positions=roots.array,data=field.texture.image.data;
for(let i=0;i<64;i++)field.update(i/60,anchor,weather);
assert(field.state.complete);assert.equal(field.state.totalQueries,256);assert.equal(field.state.maxQueries,GUST_DUST_BUDGET.queries);
const version=roots.version,texVersion=field.texture.version;
for(let i=64;i<164;i++)field.update(i/60,anchor,weather);
assert.equal(field.state.queries,0);assert.equal(roots.version,version);assert.equal(field.texture.version,texVersion);
const before=positions.slice();anchor.x=6;
for(let i=164;i<170;i++)field.update(i/60,anchor,weather);
let moved=0;for(let i=0;i<256;i++)if(before[i*3]!==positions[i*3]||before[i*3+2]!==positions[i*3+2])moved++;
assert.equal(moved,16,'only newly entered ring cells may move; overlapping particles stay world anchored');
for(let i=170;i<500;i++){anchor.set(i*6,0,-i*5);field.update(i/60,anchor,weather);assert(field.state.queries<=4);}
assert.equal(roots.array,positions);assert.equal(field.texture.image.data,data);assert.equal(scene.children.length,1);assert.equal(field.state.capacity,256);
const flow=field.uniforms.gustFlow.value.clone();field.update(499/60,anchor,{...weather,wind:1});
assert(flow.equals(field.uniforms.gustFlow.value),'wind changes without time do not teleport wisps');
field.update(500/60,anchor,{});assert(!field.mesh.visible);assert.equal(field.state.drawCalls,0);
field.dispose();assert.equal(scene.children.length,0);
// County exclusion includes every road. Admit rolling leaves on asphalt, but
// never turn it into a source of dust or grass.
const avenue={...world,windAtlas:new THREE.Texture(),authoredExcludes:()=>true,
  county:{nearest:()=>({width:15.4,distance:0,surfaceY:2})}};
assert.deepEqual(gustGroundAt(avenue,0,0),[2,0,1]);
const breeze=createPreRainDust(scene,avenue),dry={wind:.92,daylight:1,wetness:.08};
anchor.set(0,2,0);
for(let i=0;i<=80;i++)breeze.update(i/60,anchor,dry);
const leaf=scene.getObjectByName('Windblown litter'),matrices=leaf.instanceMatrix.array;
const poses=matrices.slice();
assert(leaf.isInstancedMesh&&breeze.state.litter.count>0&&breeze.state.litter.count<=256);
assert(breeze.state.litter.airborne>0&&breeze.state.dust>0);
assert.equal(breeze.state.drawCalls,2);
breeze.update(81/60,anchor,dry);
assert.equal(breeze.state.queries,0);assert.notDeepEqual(poses,matrices);
for(let i=82;i<140;i++){
  anchor.x+=.3;
  breeze.update(i/60,anchor,dry);
  assert(breeze.state.queries<=4);assert.equal(leaf.instanceMatrix.array,matrices);
}
breeze.update(140/60,anchor,{...dry,wetness:.83});
assert(breeze.state.dust>0&&breeze.state.litter.count>0,'loose grit can move while the road is damp');
for(const bad of [{rainIntensity:1,wetness:1},{snowBlend:1},{wind:0}]){
  breeze.update(141/60,anchor,{...dry,...bad});assert.equal(breeze.state.drawCalls,0);
}
breeze.dispose();avenue.windAtlas.dispose();assert.equal(scene.children.length,0);
console.log('PASS: terrain exclusions, four-query cap, stable world roots, moving litter, storm suppression and disposal.');
