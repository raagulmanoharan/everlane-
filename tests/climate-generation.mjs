import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createClimate } from '../src/climate.js';
import { Environment } from '../src/environment.js';

const climate = createClimate('evergreen'), alternate = createClimate('another-road');
const keys = ['weatherAmount', 'wetness', 'mist', 'cloudCover', 'warmth', 'mood', 'wind'];
let maxMetreChange = 0, maxSecondChange = 0, minimumWeather = 1, maximumWeather = 0;
const remembered = climate.sample(-850.2, 731.4, 19);
for (let z = -50000; z <= 50000; z += 17) {
  const a = climate.sample(z, 1200, 16), b = climate.sample(z + 1, 1200, 16);
  for (const key of keys) {
    assert(a[key] >= 0 && a[key] <= 1, `${key} is bounded`);
    maxMetreChange = Math.max(maxMetreChange, Math.abs(a[key] - b[key]));
  }
  minimumWeather = Math.min(minimumWeather, a.weatherAmount);
  maximumWeather = Math.max(maximumWeather, a.weatherAmount);
}
for (let seconds = 0; seconds < 20000; seconds += 7) {
  const a = climate.sample(-1200, seconds, 14), b = climate.sample(-1200, seconds + 1, 14);
  for (const key of keys) maxSecondChange = Math.max(maxSecondChange, Math.abs(a[key] - b[key]));
}
assert(maxMetreChange < .006, 'regional fronts must not produce spatial steps');
assert(maxSecondChange < .004, 'stationary weather must change gradually');
assert(minimumWeather < .15 && maximumWeather > .85, 'the procedural field must contain rainless and rainy regions, both with wet ground');
assert.equal(climate.cacheSize, 256, 'control-point cache remains bounded');
assert.deepEqual(climate.sample(-850.2, 731.4, 19), remembered, 'cache eviction and random access preserve the climate');
assert.notDeepEqual(alternate.sample(-850.2, 731.4, 19), remembered, 'world seed changes the climate');
// Test derivatives across one known noise-knot boundary; other channels remain
// arbitrary smooth fields, so finite differences should still agree.
const epsilon = .01, z = -1250;
const left = climate.sample(z - epsilon, 0), middle = climate.sample(z, 0), right = climate.sample(z + epsilon, 0);
for (const key of keys) assert(Math.abs((middle[key] - left[key]) / epsilon - (right[key] - middle[key]) / epsilon) < .00001, `${key} derivative joins smoothly`);

const scene = new THREE.Scene(), environment = new Environment(scene);
environment.setState({ weatherAmount: .9, wetness: .87, mist: .91, cloudCover: .97, mood: .88, warmth: .05 });
assert.equal(environment.state.weatherAmount, .9);
assert.equal(environment.state.wetness, .87);
assert.equal(environment.state.mist, .91);
assert.equal(environment.state.weather, 'Rain');
assert(environment.streaks.visible && scene.fog.isFogExp2);
const before = environment.state, beforeFog = scene.fog.density;
environment.update(0, new THREE.Vector3(0, 16, -9000));
assert.equal(environment.state.weatherAmount, before.weatherAmount, 'entering another region does not snap the weather');
assert.equal(scene.fog.density, beforeFog, 'entering another region does not snap the fog');
let maxFrameChange = 0;
for (let i = 0; i < 1200; i++) {
  const previous = environment.state;
  environment.update(1 / 30, new THREE.Vector3(0, 16, -9000 - i * .5));
  const next = environment.state;
  for (const key of keys) maxFrameChange = Math.max(maxFrameChange, Math.abs(next[key] - previous[key]));
}
assert(maxFrameChange < .002, 'rendered climate is damped across regional changes');
environment.update(0,new THREE.Vector3(0,16,180));
environment.setState({ weatherAmount: .9, elapsed: 1800 * 21.36 });
assert.equal(environment.state.seasonIndex, 3);
assert.equal(environment.state.weather, 'Snow');
assert.equal(environment.rainMaterial.size, .16);
environment.setState({ weatherAmount: 0, wetness: 0 });
assert.equal(environment.rain.visible, false);assert.equal(environment.streaks.visible, false);
assert.equal(environment.state.wetness, 0);
const season0=environment.state.seasonPhase;environment.update(0,new THREE.Vector3(0,16,-3820));assert(Math.abs(environment.state.seasonPhase-season0-1)<.001,'one season per 4 km');
environment.dispose();
assert.equal(scene.children.length, 0, 'atmosphere disposes owned scene objects');

function drive(rate) {
  const env = new Environment(new THREE.Scene());
  for (let step = 1; step <= rate * 240; step++) {
    const t = step / rate;
    env.update(1 / rate, new THREE.Vector3(0, 16 + Math.sin(t * .01) * 4, 180 - t * 16));
  }
  const state = env.state;
  env.dispose();
  return state;
}
const slow = drive(20), fast = drive(60);
let maxFrameRateDifference = 0;
for (const key of [...keys, 'wetness', 'fogDensity']) maxFrameRateDifference = Math.max(maxFrameRateDifference, Math.abs(slow[key] - fast[key]));
assert(maxFrameRateDifference < .001, 'the same drive has practically identical weather at different frame rates');
const result = {
  passed: true,
  checks: ['100 km bounded spatial field', '20,000 seconds of smooth time variation', 'seed and cache-order determinism', 'continuous knot derivatives', 'no climate/fog snap after relocation', 'damped regional transitions', 'QA weather and winter compatibility', 'frame-rate consistency', 'owned-object disposal'],
  weatherRange: [minimumWeather, maximumWeather], maxMetreChange, maxSecondChange, maxFrameChange, maxFrameRateDifference,
};
fs.mkdirSync('artifacts', { recursive: true });
fs.writeFileSync('artifacts/climate-generation-results.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
