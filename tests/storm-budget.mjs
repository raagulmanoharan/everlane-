import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Environment,SOLAR_CLOCK_RATE} from '../src/environment.js';
const scene=new THREE.Scene(),e=new Environment(scene,'storm-budget');const count=scene.children.length,buffer=e.streakGeometry.attributes.position.array;
e.setState({elapsed:1800*7.88,weatherAmount:.65,wetness:.9});const light=e.streakGeometry.drawRange.count,opacity=e.streakMaterial.opacity;
e.setState({weatherAmount:1});assert(e.streakGeometry.drawRange.count>=light);assert(e.streakMaterial.opacity>opacity);assert.equal(e.streakGeometry.attributes.position.count,4800);
for(let i=0;i<100;i++)e.update(.1,new THREE.Vector3());assert.equal(e.streakGeometry.attributes.position.array,buffer);assert.equal(scene.children.length,count);
const pos=e.streakGeometry.attributes.position;for(let i=0;i<pos.count;i+=2)assert(Math.hypot(pos.getX(i),pos.getZ(i))>=3.199,'rain stays outside the cabin');
assert.equal(SOLAR_CLOCK_RATE,1);e.dispose();assert.equal(scene.children.length,0);console.log('Storm budget passed: fixed rain buffers, dry cabin, no new scene objects, denser heavy rain and gradual clock.');
