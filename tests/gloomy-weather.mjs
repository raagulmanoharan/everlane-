import assert from 'node:assert/strict';import * as THREE from 'three';
import {createClimate} from '../src/climate.js';import {Environment} from '../src/environment.js';import {updateSurfaceWeather} from '../src/surfaces.js';
const climate=createClimate('gloomy');let minCloud=1,minMist=1;
for(let z=-100000;z<100000;z+=157){const c=climate.sample(z,z+100000,180);minCloud=Math.min(minCloud,c.cloudCover);minMist=Math.min(minMist,c.mist);assert(c.cloudCover>=.9);assert(c.mist>=.66);assert.equal(c.warmth,0);}
const environment=new Environment(new THREE.Scene());let minDensity=1;
for(const phase of [.5,1.5,2.5,3.5]){environment.setState({elapsed:phase*1800*7,mist:.1,cloudCover:0,warmth:1});const state=environment.state,w={};updateSurfaceWeather(w,state);assert(state.gloomy);assert(!['Spring','Summer','Autumn'].includes(state.season));assert(state.cloudCover>=.9&&state.mist>=.66);assert.equal(state.warmth,0);assert.equal(w.surfaceUniforms.surfaceAutumn.value,0);assert.equal(w.surfaceUniforms.surfaceSummer.value,0);minDensity=Math.min(minDensity,state.fogDensity);}
// Same analytic extinction used by the fog shader. Terrain streaming starts
// outside this local opaque range; no abrupt clipping plane is introduced.
const smooth=(a,b,x)=>{let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const transmittance=d=>Math.exp(-d*minDensity-3.6*smooth(90,210,d));
assert(transmittance(220)<.002);assert(transmittance(20)>.6,'near-road markings remain readable');environment.dispose();console.log(JSON.stringify({passed:true,minCloud,minMist,minDensity,streamBoundaryTransmittance:transmittance(220)}));
