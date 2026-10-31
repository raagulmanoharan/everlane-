import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPostProcessing, deriveFilmSettings } from '../src/postprocessing.js';

const checks = [];
for (const mood of [0, .25, .5, .75, 1]) for (const mist of [0, .5, 1]) {
  const settings = deriveFilmSettings({ mood, mist, warmth: 1, weatherAmount: 1 }, true);
  for (const value of Object.values(settings)) assert(Number.isFinite(value));
  assert(settings.saturation >= .70 && settings.saturation <= .92);
  assert(settings.exposure > .91, 'grade must preserve readable cabin/road exposure');
  assert(settings.grain <= .011, 'fine grain must remain below three display levels');
  assert(settings.bloomThreshold > 1, 'ordinary cloud colours must not bloom');
}
const invalid = deriveFilmSettings({ mood: NaN, mist: Infinity, weatherAmount: -5, warmth: 5 });
assert(Object.values(invalid).every(Number.isFinite));
assert.equal(invalid.warmth, 1);
checks.push('bounded, finite effect targets including invalid inputs and extreme climates');

const overcast={mood:.86,mist:.78,cloudCover:.96,weatherAmount:.3,warmth:0};
const day=deriveFilmSettings({...overcast,daylight:1}),night=deriveFilmSettings({...overcast,daylight:0});
assert(day.contrast<1.06&&day.saturation>.86,'overcast daylight retains midtone and colour separation');
assert.equal(day.exposure,night.exposure,'daylight correction must not raise global exposure');
assert(day.shadowTint<night.shadowTint*.4&&day.vignette<night.vignette*.6,'daylight should not receive a second dusk treatment');
for(const [key,value]of Object.entries({contrast:1.1702,saturation:.731,exposure:.9213,shadowTint:.86,grain:.01229,vignette:.1309}))assert(Math.abs(night[key]-value)<1e-8,`${key}: retain the established night grade`);
checks.push('readable overcast grade, fixed global exposure and unchanged night treatment');

let ratio = 1.5;
const renderer = { getPixelRatio: () => ratio, getSize: target => target.set(844, 390) };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 844 / 390, .05, 1900);
const post = createPostProcessing(renderer, scene, camera, { mobile: true, width: 844, height: 390 });
assert.equal(post.ao.enabled, false);
assert(!post.composer.passes.some(pass => pass.constructor.name === 'SSAOPass'));
assert.deepEqual(post.composer.passes.map(pass => pass.constructor.name), ['RenderPass', 'ShaderPass', 'OutputPass', 'ShaderPass']);
assert.deepEqual(post.state.order, ['scene', 'mobile-atmosphere', 'aces-srgb', 'fxaa']);
assert.equal(post.state.depthOfField.enabled,true);assert(post.composer.renderTarget1.depthTexture,'mobile has a depth texture for distant focus');assert(post.composer.passes[1].uniforms.tDepth,'mobile focus uses the scene depth in the existing atmosphere pass');
checks.push('mobile combines atmospheric grade, halo and grain before tone mapping and FXAA, without AO targets');

post.update(0, { mood: 0, mist: 0 });
const before = post.state;
post.update(.1, { mood: 1, mist: 1 });
const after = post.state;
assert(after.mood > 0 && after.mood < .05, 'changing climate must not snap film settings');
assert(after.bloomStrength > before.bloomStrength);
post.update(0, { mood: 1, mist: 1 });
assert.equal(post.state.mood, after.mood, 'paused render must not advance a transition');
assert.equal(after.grainFrame, 2);
checks.push('climate grade blends over time and grain advances at 24 Hz');

post.resize(1920, 1080);
assert.deepEqual(post.state.bloomResolution,[0,0], 'mobile uses combined atmosphere instead of bloom targets');
ratio = 1;
post.resize(800, 400);
assert.deepEqual(post.composer.passes[1].uniforms.resolution.value.toArray(), [800, 400]);
assert.deepEqual(post.composer.passes.at(-1).uniforms.resolution.value.toArray(), [1 / 800, 1 / 400]);
checks.push('resizing preserves bounded bloom and physical-pixel grain/AA resolution');

post.setEnabled(false);
assert.equal(post.composer.passes[1].enabled, false);
assert(post.composer.passes.find(pass => pass.constructor.name === 'OutputPass').enabled);
post.setEnabled(true);
assert.equal(post.composer.passes[1].enabled, true);
post.dispose();
checks.push('effect comparison preserves output conversion and disposal');

const desktop = createPostProcessing(renderer, scene, camera, { mobile: false, width: 800, height: 400 });
assert.equal(desktop.ao.enabled, false);
assert(!desktop.composer.passes.some(pass => pass.constructor.name === 'SSAOPass'), 'desktop must not allocate or render screen-space occlusion');
assert.deepEqual(desktop.state.order, ['scene', 'focus-motion', 'hdr-bloom', 'linear-grade', 'aces-srgb', 'fxaa', 'halation-fringe-grain']);
const film=desktop.composer.passes.at(-1),mask=film.uniforms.lensDirt.value;
assert.equal(film.uniforms.lightBloom.value,desktop.bloom.renderTargetsHorizontal[0].texture,'dirt must sample thresholded bloom rather than the unlit scene');
desktop.update(0,{daylight:0,elapsed:100});assert(desktop.state.lightDust.lensAmount>0);
desktop.setLightDust(false);assert.equal(desktop.state.lightDust.lensAmount,0);assert.equal(desktop.composer.passes[1].uniforms.dustTextureAmount.value,0);
desktop.setLightDust(true);desktop.update(0,{daylight:1});assert.equal(desktop.state.lightDust.lensAmount,0,'daylight must not reveal a dirt overlay');
let maskDisposed=false;mask.addEventListener('dispose',()=>{maskDisposed=true;});
desktop.dispose();assert(maskDisposed,'shared lens texture must be released');
checks.push('lens dirt follows highlight bloom, switches off in daylight and releases its texture');
checks.push('desktop avoids screen-space occlusion and retains bloom, grading, anti-aliasing and grain');
const softwareRenderer={...renderer,getContext:()=>({getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=> 'ANGLE (SwiftShader)'})};
const fallback=createPostProcessing(softwareRenderer,scene,camera,{mobile:false,width:800,height:400});
assert.equal(fallback.composer.passes[1].enabled,true,'WebGL2 keeps depth motion and focus available for software validation');
assert.equal(fallback.composer.passes[2].enabled,true,'software fallback retains bloom');
fallback.setEnabled(false);fallback.setEnabled(true);assert.equal(fallback.composer.passes[1].enabled,true);fallback.dispose();checks.push('WebGL2 retains depth focus and motion on the validation renderer');
console.log(JSON.stringify({ passed: true, checks }, null, 2));
