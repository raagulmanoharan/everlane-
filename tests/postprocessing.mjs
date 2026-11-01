import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPostProcessing, deriveFilmSettings } from '../src/postprocessing.js';

const checks = [];
for (const mood of [0, .25, .5, .75, 1]) for (const mist of [0, .5, 1]) {
  const settings = deriveFilmSettings({ mood, mist, warmth: 1, weatherAmount: 1 }, true);
  for (const value of Object.values(settings)) assert(Number.isFinite(value));
  assert(settings.saturation >= .54 && settings.saturation <= .76);
  assert(settings.exposure >= .914, 'grade must preserve readable cabin/road exposure');
  assert(settings.grain >= .017 && settings.grain <= .023, 'grain is visible but bounded');
  assert(settings.bloomThreshold > 1, 'ordinary cloud colours must not bloom');
}
const invalid = deriveFilmSettings({ mood: NaN, mist: Infinity, weatherAmount: -5, warmth: 5 });
assert(Object.values(invalid).every(Number.isFinite));
assert.equal(invalid.warmth, 1);
checks.push('bounded, finite effect targets including invalid inputs and extreme climates');

let ratio = 1.5;
const renderer = { getPixelRatio: () => ratio, getSize: target => target.set(844, 390) };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 844 / 390, .05, 1900);
const post = createPostProcessing(renderer, scene, camera, { width: 844, height: 390 });
assert.equal(post.ao.enabled, true);
assert(!post.composer.passes.some(pass => pass.constructor.name === 'SSAOPass'));
assert.deepEqual(post.composer.passes.map(pass => pass.constructor.name), ['RenderPass','SoftOcclusionPass','ShaderPass','UnrealBloomPass','ShaderPass','OutputPass','ShaderPass','ShaderPass']);
assert.deepEqual(post.state.order, ['scene', 'soft-contact-occlusion', 'focus-motion', 'hdr-bloom', 'linear-grade', 'aces-srgb', 'fxaa', 'halation-fringe-grain']);
assert.equal(post.state.depthOfField.enabled,true);assert(post.composer.renderTarget1.depthTexture,'pipeline has a depth texture for distant focus');assert(post.composer.passes[2].uniforms.tDepth,'depth focus uses the scene depth in the existing atmosphere pass');
checks.push('one shared pipeline retains HDR grade, optical film and depth-aware motion');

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
assert.deepEqual(post.state.softOcclusion.resolution,[960,540]);assert.equal(post.state.softOcclusion.bytes,8294400);
assert.equal(post.state.softOcclusion.geometryPasses,0);assert.equal(post.state.softOcclusion.samples,12);
assert.equal(post.state.softOcclusion.contactSamples+post.state.softOcclusion.worldSamples,12,'two spatial scales share the existing sample budget');
assert.deepEqual(post.state.softOcclusion.fade,[65,180]);
assert.deepEqual(post.state.bloomResolution,[640,360], 'highlight pyramid remains bounded on large high-DPI viewports');
ratio = 1;
post.resize(800, 400);
assert.deepEqual(post.composer.passes[2].uniforms.resolution.value.toArray(), [800, 400]);
assert.deepEqual(post.composer.passes[6].uniforms.resolution.value.toArray(), [1 / 800, 1 / 400]);
checks.push('resizing preserves bounded bloom and physical-pixel grain/AA resolution');

post.setOcclusion(false);assert.equal(post.ao.enabled,false);post.setEnabled(false);post.setEnabled(true);assert.equal(post.ao.enabled,false,'global toggle preserves AO preference');post.setOcclusion(true);
post.setEnabled(false);
assert.equal(post.composer.passes[2].enabled, false);
assert(post.composer.passes.find(pass => pass.constructor.name === 'OutputPass').enabled);
post.setEnabled(true);
assert.equal(post.composer.passes[2].enabled, true);
let disposedTargets=0;for(const t of [post.ao.raw,post.ao.filtered])t.addEventListener('dispose',()=>disposedTargets++);
post.dispose();assert.equal(disposedTargets,2,'AO owns and releases exactly two render targets');
checks.push('effect comparison preserves output conversion and disposal');

const desktop = createPostProcessing(renderer, scene, camera, { width: 800, height: 400 });
assert.equal(desktop.ao.enabled, true);
assert(!desktop.composer.passes.some(pass => pass.constructor.name === 'SSAOPass'), 'use the bounded shared-depth implementation, not a second scene pass');
assert.deepEqual(desktop.state.order, ['scene', 'soft-contact-occlusion', 'focus-motion', 'hdr-bloom', 'linear-grade', 'aces-srgb', 'fxaa', 'halation-fringe-grain']);
const film=desktop.composer.passes.at(-1),mask=film.uniforms.lensDirt.value;
assert.equal(film.uniforms.lightBloom.value,desktop.bloom.renderTargetsHorizontal[0].texture,'dirt must sample thresholded bloom rather than the unlit scene');
desktop.update(0,{daylight:0,elapsed:100});assert(desktop.state.lightDust.lensAmount>0);
desktop.setLightDust(false);assert.equal(desktop.state.lightDust.lensAmount,0);assert.equal(desktop.composer.passes[2].uniforms.dustTextureAmount.value,0);
desktop.setLightDust(true);desktop.update(0,{daylight:1});assert.equal(desktop.state.lightDust.lensAmount,0,'daylight must not reveal a dirt overlay');
let maskDisposed=false;mask.addEventListener('dispose',()=>{maskDisposed=true;});
desktop.dispose();assert(maskDisposed,'shared lens texture must be released');
checks.push('lens dirt follows highlight bloom, switches off in daylight and releases its texture');
checks.push('desktop uses bounded contact occlusion and retains bloom, grading, anti-aliasing and grain');
const softwareRenderer={...renderer,getContext:()=>({getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=> 'ANGLE (SwiftShader)'})};
const fallback=createPostProcessing(softwareRenderer,scene,camera,{mobile:false,width:800,height:400});
assert.equal(fallback.composer.passes[2].enabled,true,'WebGL2 keeps depth motion and focus available for software validation');
assert.equal(fallback.composer.passes[3].enabled,true,'software fallback retains bloom');
fallback.setEnabled(false);fallback.setEnabled(true);assert.equal(fallback.composer.passes[2].enabled,true);fallback.dispose();checks.push('WebGL2 retains depth focus and motion on the validation renderer');
console.log(JSON.stringify({ passed: true, checks }, null, 2));
