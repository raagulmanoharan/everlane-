import assert from 'node:assert/strict';import * as THREE from 'three';
import {createClimate} from '../src/climate.js';import {Environment} from '../src/environment.js';import {updateSurfaceWeather} from '../src/surfaces.js';
import {volumeTransmission} from '../src/volume-medium.js';
const climate=createClimate('gloomy');let minCloud=1,minMist=1;
for(let z=-100000;z<100000;z+=157){const c=climate.sample(z,z+100000,180);minCloud=Math.min(minCloud,c.cloudCover);minMist=Math.min(minMist,c.mist);assert(c.cloudCover>=.9);assert(c.mist>=.66);assert.equal(c.warmth,0);}
const environment=new Environment(new THREE.Scene());let minDensity=1;
for(const phase of [.5,1.5,2.5,3.5]){environment.setState({elapsed:phase*1800*7,mist:.1,cloudCover:0,warmth:1});const state=environment.state,w={};updateSurfaceWeather(w,state);assert(state.gloomy);assert(!['Spring','Summer','Autumn'].includes(state.season));assert(state.cloudCover>=.9&&state.mist>=.66);assert.equal(state.warmth,0);assert.equal(w.surfaceUniforms.surfaceAutumn.value,0);assert.equal(w.surfaceUniforms.surfaceSummer.value,0);minDensity=Math.min(minDensity,state.fogDensity);}
// The current volume uses continuous extinction, not the removed opaque
// 90–210 m wall. Test the shared attenuation law; layered density is GPU sampled.
const transmittance=d=>volumeTransmission(minDensity,d);
assert(transmittance(220)<.15);assert(transmittance(20)>.6,'near-road markings remain readable');
for(const d of [12,30,90,150,210,260])assert(Math.abs(transmittance(d+.001)-transmittance(d-.001))<.00005);
environment.dispose();console.log(JSON.stringify({passed:true,minCloud,minMist,minDensity,homogeneousTransmissionAt220m:transmittance(220)}));
