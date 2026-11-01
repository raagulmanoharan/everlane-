import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNightLighting} from '../src/night-lighting.js';

let reads=0;
const data={streetLamps:[{id:'first',headX:0,headY:6,y:0,z:0}]};
const group={get userData(){reads++;return data;}};
const world={streamRevision:0,chunks:new Map([[0,{group}]])};
const scene=new THREE.Scene(),lighting=createNightLighting(scene,world);
const position=new THREE.Vector3(),weather={daylight:0,mist:.8,elapsed:12};
lighting.update(.21,position,weather);
const initialReads=reads;
for(let i=0;i<20;i++){position.x=i/10;lighting.update(.21,position,weather);}
assert.equal(reads,initialReads,'selection must reuse static fixtures while membership is unchanged');
const dust=lighting.dustSources;
assert.equal(lighting.dustSources,dust,'rendering must reuse the light pool array');
assert.equal(lighting.state.sources[0].id,'first');
data.streetLamps=[{id:'second',headX:0,headY:6,y:0,z:0}];
world.streamRevision++;
lighting.update(.01,position,weather);
assert.equal(lighting.state.sources[0].id,'second','new metadata must replace cached fixtures');
world.chunks.clear();world.streamRevision++;
lighting.update(.01,position,weather);
assert.equal(lighting.state.streetActive,0,'eviction must remove cached illumination immediately');
assert(dust.every(light=>light.intensity===0));
lighting.dispose();
assert.equal(scene.children.length,0);
// Selection must keep the original chunk order when two beacons are exactly
// equidistant, even after a different beacon was closer on an earlier update.
const beaconWorld={streamRevision:1,chunks:new Map([[0,{group:{userData:{localLights:[
  {id:'left',kind:'beacon',x:-10,y:5,z:0},
  {id:'right',kind:'beacon',x:10,y:5,z:0},
]}}}]])};
const beaconScene=new THREE.Scene(),beaconLighting=createNightLighting(beaconScene,beaconWorld);
beaconLighting.update(.21,new THREE.Vector3(5,0,0),weather);
assert.equal(beaconLighting.atmosphere.origin.x,10);
beaconLighting.update(.21,new THREE.Vector3(0,0,0),weather);
assert.equal(beaconLighting.atmosphere.origin.x,-10,'equal-distance ties follow chunk order');
beaconLighting.dispose();
console.log('Fixture cache passed: reuse, stable pool, replacement, eviction and disposal.');
