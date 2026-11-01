import assert from 'node:assert/strict';
import * as THREE from 'three';
import {weatherWind} from '../src/climate.js';
import {Environment} from '../src/environment.js';
import {deriveFilmSettings} from '../src/film-settings.js';
for(let t=0;t<120;t+=.1){assert(weatherWind(.2,.95,t)>weatherWind(.2,.1,t)+.4);assert(Math.abs(weatherWind(.2,.95,t+.1)-weatherWind(.2,.95,t))<.03);}
const scene=new THREE.Scene(),environment=new Environment(scene,'mood-test');
environment.setState({weatherAmount:.05,wind:.1,mist:.8,elapsed:1800*7.5});const dry=environment.state;
environment.setState({weatherAmount:.95,wind:.1,mist:.8,elapsed:1800*7.5});const rain=environment.state;
assert(rain.wind>dry.wind+.4);assert(rain.fogDensity>dry.fogDensity*1.1);
const before=environment.rainGeometry.attributes.position.array.slice();environment.update(.05,new THREE.Vector3());
const after=environment.rainGeometry.attributes.position.array;assert(after.some((v,i)=>i%3===0&&Math.abs(v-before[i])>.1),'rain travels sideways in the wind');
const f=deriveFilmSettings({mood:1,mist:1,daylight:0});assert.equal(f.saturation,.86-.18);assert.equal(f.chromatic,.35+.2);assert.equal(f.grain,.010+.004);assert.equal(f.exposure,1.02-.035);
environment.dispose();console.log('Mood/weather passed: rain-driven wind and fog, smooth gusts, sideways precipitation and visible bounded film settings.');
