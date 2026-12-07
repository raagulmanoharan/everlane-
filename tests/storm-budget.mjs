import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Environment} from '../src/environment.js';
const scene=new THREE.Scene(),e=new Environment(scene,'storm-budget'),count=scene.children.length,g=e.streakGeometry;
const buffers=Object.fromEntries(Object.entries(g.attributes).map(([k,v])=>[k,{array:v.array,version:v.version}]));
e.setState({elapsed:1800*7.88,weatherAmount:.65,wetness:.9});const opacity=e.streakMaterial.opacity;
e.setState({weatherAmount:1});assert(e.streakMaterial.opacity>opacity);assert.equal(g.instanceCount,2400);assert.equal(g.index.count/3*g.instanceCount,4800);
for(let i=0;i<100;i++)e.update(.1,new THREE.Vector3());
for(const [k,v]of Object.entries(buffers)){assert.equal(g.attributes[k].array,v.array);assert.equal(g.attributes[k].version,v.version);assert([...v.array].every(Number.isFinite));}
assert.equal(scene.children.length,count);assert(e.streakMaterial.transparent&&!e.streakMaterial.depthWrite);
e.dispose();assert.equal(scene.children.length,0);console.log('Storm budget passed: 2,400 instanced exposure ribbons, immutable GPU inputs, brighter heavy rain, no per-frame buffers or scene objects.');
