import assert from 'node:assert/strict';
import * as THREE from 'three';
import {weatherWind} from '../src/climate.js';
import {Environment} from '../src/environment.js';
import {deriveFilmSettings} from '../src/film-settings.js';
for(let t=0;t<120;t+=.1){assert(weatherWind(.2,.95,t)>weatherWind(.2,.1,t)+.4);assert(Math.abs(weatherWind(.2,.95,t+.1)-weatherWind(.2,.95,t))<.03);}
const breeze=Array.from({length:1200},(_,i)=>weatherWind(.2,.1,.1*i));
assert(Math.max(...breeze)-Math.min(...breeze)>.08,'dry grasses should move in passing gusts');
assert(breeze.every((v,i)=>!i||Math.abs(v-breeze[i-1])<.015),'no dry wind steps');
const scene=new THREE.Scene(),environment=new Environment(scene,'mood-test');
environment.setState({weatherAmount:.05,wind:.1,mist:.8,elapsed:1800*7.5});const dry=environment.state;
environment.setState({weatherAmount:.95,wind:.1,mist:.8,elapsed:1800*7.5});const rain=environment.state;
assert(rain.wind>dry.wind+.4);assert(rain.fogDensity>dry.fogDensity*1.1);
// The current renderer integrates wind into a wrapping GPU drift uniform.
const {rainDrift,rainTime}=environment.gpuRain.uniforms;
const before=rainDrift.value.x,time=rainTime.value;
environment.update(.05,new THREE.Vector3());
const dx=(rainDrift.value.x-before+30)%30;
assert(rainTime.value>time&&dx>.1&&dx<=.21,'rain travels sideways in the wind');
const f=deriveFilmSettings({mood:1,mist:1,daylight:0});
const day=deriveFilmSettings({mood:1,mist:1,daylight:1});
assert.equal(f.exposure,1,'the AgX renderer owns exposure');
assert.equal(f.exposure,day.exposure,'headlamp visibility must not need a global night lift');
assert(Math.abs(f.saturation-.90)<1e-8);
assert(f.chromatic>day.chromatic&&f.chromatic<.65);
assert(f.grain>day.grain&&f.grain<.015);
assert(f.dust>day.dust&&day.dust>0);
assert(f.bloomStrength>day.bloomStrength&&f.bloomThreshold<day.bloomThreshold);
environment.dispose();console.log('Mood/weather passed: rain-driven wind and fog, smooth gusts, sideways precipitation and visible bounded film settings.');
