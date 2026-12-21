import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {Environment} from '../src/environment.js';
import {isFogTown} from '../src/settlement-style.js';
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const w=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,treeCache:new Map(),buildingCache:new Map()});
const z=w.settlementStart(),v=w.regions.villageCentersNear(z,200)[0];
assert(isFogTown(v,w.seed));const lots=w.settlementLots(v);assert.equal(lots.length,16);assert(lots.every(l=>l.fogTown));assert(new Set(lots.map(l=>l.signVariant)).size>6);assert(new Set(lots.map(l=>l.floors)).size>=2);
const remembered=JSON.stringify(lots);w.settlementCache.clear();assert.equal(JSON.stringify(w.settlementLots(v)),remembered);
assert(w.fogTownAt(v.z)>.9);assert.equal(w.fogTownAt(v.z+900),0);
let maxStep=0;for(let q=v.z-700;q<v.z+700;q+=1)maxStep=Math.max(maxStep,Math.abs(w.fogTownAt(q+1)-w.fogTownAt(q)));assert(maxStep<.02);
const scene=new THREE.Scene(),env=new Environment(scene,'test');env.townFog=1;const p=new THREE.Vector3(0,10,0),before=env.state.townFog;
env.update(0,p);assert.equal(env.state.townFog,before);
for(let i=0;i<1000;i++)env.update(.1,p);
assert(env.state.townFog>.99);assert(env.state.mist>.9);
// The seeded day can be dry. Check the actual town contribution with
// identical weather, then keep the dense-weather floor under explicit rain.
const clear=new Environment(new THREE.Scene(),'test');
for(let i=0;i<1000;i++)clear.update(.1,p);
assert(env.state.fogDensity>clear.state.fogDensity+.0019);
clear.dispose();
env.setState({weatherAmount:.8});
assert(env.state.fogDensity>.014);
const density=env.state.fogDensity;env.townFog=0;env.update(0,p);assert.equal(env.state.fogDensity,density);
for(let i=0;i<1000;i++)env.update(.1,p);assert(env.state.townFog<.001);env.dispose();
console.log(JSON.stringify({passed:true,buildings:lots.length,signVariants:new Set(lots.map(l=>l.signVariant)).size,stableAfterEviction:true,districtMaxStep:maxStep,gradualAtmosphere:true}));
