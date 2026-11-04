import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';

const group=new THREE.Group();group.userData.ownedGeometries=[];
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county)});
const lake=world.landscape().lakesNear(-26368,-53952,48).find(l=>l.id==='lake:-26,-53');
assert(lake&&lake.level>23,'regression reproduces the rogue lake above the coastal bridge');
assert((county.waterLevelAt(lake.x,lake.z)??0)<1,'county hydrology has no raised water sheet here');
world.createLakes(-26368,-53952,group);
assert.equal(group.children.length,0,'county chunk must not render a legacy route lake over the deck');
assert.equal(group.userData.ownedGeometries.length,0,'no hidden discarded lake geometry allocation');

const fake=Object.assign(Object.create(World.prototype),{
  county:{candidates:()=>[]},authored:()=>({waterAt:()=>null,influence:()=>false}),
  boundary:()=>({waterLevelAt:()=>null}),heightAt:()=>-5,roadCenter:()=>0,
  landscape:()=>({lakeAt:()=>({distance:.1,lake:{level:23}})})
});
assert.equal(fake.waterLevelAt(20,20),null,'county physics cannot retain an invisible legacy reset lake');
fake.county=null;assert.equal(fake.waterLevelAt(20,20),23,'legacy world keeps its procedural lakes');
fake.county={candidates:()=>[]};fake.boundary=()=>({waterLevelAt:()=>2});
assert.equal(fake.waterLevelAt(20,20),2,'authoritative county water remains physical');
fake.authored=()=>({waterAt:()=>({level:7}),influence:()=>true});
assert.equal(fake.waterLevelAt(20,20),7,'authored landmark basins retain their independent level');
console.log(JSON.stringify({passed:true,rogueLake:lake.id,rejectedLevel:lake.level,countyLakeMeshesInChunk:0,legacyModePreserved:true}));
