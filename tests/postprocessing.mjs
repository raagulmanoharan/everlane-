import assert from 'node:assert/strict';
import * as THREE from 'three';
import {focusShader,gradeShader} from '../src/postprocessing-shaders.js';
import { createPostProcessing, deriveFilmSettings } from '../src/postprocessing.js';

const checks = [];
for (const mood of [0, .25, .5, .75, 1]) for (const mist of [0, .5, 1]) {
  const settings = deriveFilmSettings({ mood, mist, warmth: 1, weatherAmount: 1 }, true);
  for (const value of Object.values(settings)) assert(Number.isFinite(value));
  assert(settings.saturation >= .89 && settings.saturation <= .96,'retain natural material colour');
  assert(settings.exposure >= 1 && settings.exposure <= 1.05,'keep shadow detail');
  assert(settings.grain >= 0 && settings.grain < .004,'grain must not obscure asphalt detail');
  assert(settings.bloomThreshold > 1,'ordinary cloud colours must not bloom');
  assert(settings.contrast >= 1 && settings.contrast <= 1.16,'stronger daytime curve remains bounded');
  assert(settings.occlusionStrength>=.55&&settings.occlusionStrength<=.65,'retain soft contact shading');
  assert(settings.chromatic <= .1,'keep subpixel optical fringe');
  assert(settings.bloomStrength < .25 && settings.vignette <= .061);

}
assert(!focusShader.fragmentShader.includes('stepSize'), 'driving pass must not sample distance blur');
assert(focusShader.fragmentShader.includes('previousViewProjection'), 'retain camera motion blur');
assert(gradeShader.fragmentShader.includes('vec3(.97,.995,1.025)'));
const night=deriveFilmSettings({daylight:0,mood:1,mist:1});
assert(night.halation<=.021);
assert(night.bloomStrength<.23);
assert(night.bloomRadius<.5);
assert(night.contrast<=1.12,'night curve remains below the daytime setting; shader protects the dark toe');
assert.equal(night.occlusionStrength,.55,'do not deepen night contact shadows');
const day=deriveFilmSettings({daylight:1,mood:1,mist:1});
const dusk=deriveFilmSettings({daylight:.5,mood:1,mist:1});
for(const key of ['contrast','occlusionStrength']){
  assert(dusk[key]>night[key]&&dusk[key]<day[key],'dusk continuously eases the daytime refinement');
  assert(Math.abs(dusk[key]-(day[key]+night[key])/2)<1e-12);
}
const invalid = deriveFilmSettings({ mood: NaN, mist: Infinity, weatherAmount: -5, warmth: 5 });
assert(Object.values(invalid).every(Number.isFinite));
assert.equal(invalid.warmth, 1);
checks.push('bounded, finite effect targets including invalid inputs and extreme climates');

let ratio = 1.5;
const renderer = { getPixelRatio: () => ratio, getSize: target => target.set(844, 390) };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 844 / 390, .05, 1900);
const post = createPostProcessing(renderer, scene, camera, { width: 844, height: 390 });
assert.equal(post.state.bloomRadianceLimit,1/.85);
assert(post.bloom.materialHighPassFilter.fragmentShader.includes('texel.rgb/=1.+peak*.85;'));
assert(post.bloom.materialHighPassFilter.fragmentShader.includes('texel.r>=0.?min(texel.r,64.):0.'), 'bloom still rejects invalid and unbounded radiance');
assert.equal(post.ao.enabled, true);
assert(!post.composer.passes.some(pass => pass.constructor.name === 'SSAOPass'));
assert.deepEqual(post.composer.passes.map(pass => pass.constructor.name), ['RenderPass','SoftOcclusionPass','WetReflectionPass','VolumetricFogPass','ShaderPass','UnrealBloomPass','ShaderPass','OutputPass','ShaderPass','ShaderPass']);
assert.deepEqual(post.state.order, ['scene', 'soft-contact-occlusion', 'wet-reflections', 'volumetric-air', 'focus-motion', 'hdr-bloom', 'linear-grade', 'agx-srgb', 'fxaa', 'halation-fringe-grain']);
assert.equal(post.state.depthOfField.enabled,false);assert(post.composer.renderTarget1.depthTexture,'pipeline retains depth for motion and light scattering');assert(post.composer.passes.find(p=>p.uniforms?.motionAmount).uniforms.tDepth,'motion and scattering use scene depth in the existing atmosphere pass');
checks.push('one shared pipeline retains HDR grade, optical film and depth-aware motion');

post.update(0, { mood: 0, mist: 0 });
const before = post.state;
post.update(.1, { mood: 1, mist: 1, daylight:0 });
const after = post.state;
assert(after.mood > 0 && after.mood < .05, 'changing climate must not snap film settings');
assert(after.bloomStrength > before.bloomStrength);
assert(post.ao.strength<before.occlusionStrength&&post.ao.strength>night.occlusionStrength,'contact shading blends instead of snapping at dusk');
assert.equal(post.ao.strength,after.occlusionStrength);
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
assert.deepEqual(post.composer.passes.find(p=>p.uniforms?.motionAmount).uniforms.resolution.value.toArray(), [800, 400]);
assert.deepEqual(post.composer.passes.at(-2).uniforms.resolution.value.toArray(), [1 / 800, 1 / 400]);
checks.push('resizing preserves bounded bloom and physical-pixel grain/AA resolution');

post.setOcclusion(false);assert.equal(post.ao.enabled,false);post.setEnabled(false);post.setEnabled(true);assert.equal(post.ao.enabled,false,'global toggle preserves AO preference');post.setOcclusion(true);
post.setEnabled(false);
assert.equal(post.composer.passes.find(p=>p.uniforms?.motionAmount).enabled, false);
assert(post.composer.passes.find(pass => pass.constructor.name === 'OutputPass').enabled);
post.setEnabled(true);
assert.equal(post.composer.passes.find(p=>p.uniforms?.motionAmount).enabled, true);
let disposedTargets=0;for(const t of [post.ao.raw,post.ao.filtered])t.addEventListener('dispose',()=>disposedTargets++);
post.dispose();assert.equal(disposedTargets,2,'AO owns and releases exactly two render targets');
checks.push('effect comparison preserves output conversion and disposal');

const desktop = createPostProcessing(renderer, scene, camera, { width: 800, height: 400 });
assert.equal(desktop.ao.enabled, true);
assert(!desktop.composer.passes.some(pass => pass.constructor.name === 'SSAOPass'), 'use the bounded shared-depth implementation, not a second scene pass');
assert.deepEqual(desktop.state.order, ['scene', 'soft-contact-occlusion', 'wet-reflections', 'volumetric-air', 'focus-motion', 'hdr-bloom', 'linear-grade', 'agx-srgb', 'fxaa', 'halation-fringe-grain']);
const film=desktop.composer.passes.at(-1),mask=film.uniforms.lensDirt.value;
assert.equal(film.uniforms.lightBloom.value,desktop.bloom.renderTargetsHorizontal[0].texture,'dirt must sample thresholded bloom rather than the unlit scene');
desktop.update(0,{daylight:0,elapsed:100});assert(desktop.state.lightDust.lensAmount>0);
desktop.setLightDust(false);assert.equal(desktop.state.lightDust.lensAmount,0);assert.equal(desktop.composer.passes.find(p=>p.uniforms?.motionAmount).uniforms.dustTextureAmount.value,0);
desktop.setLightDust(true);desktop.update(0,{daylight:1});assert.equal(desktop.state.lightDust.lensAmount,0,'daylight must not reveal a dirt overlay');
let maskDisposed=false;mask.addEventListener('dispose',()=>{maskDisposed=true;});
desktop.dispose();assert(maskDisposed,'shared lens texture must be released');
checks.push('lens dirt follows highlight bloom, switches off in daylight and releases its texture');
checks.push('desktop uses bounded contact occlusion and retains bloom, grading, anti-aliasing and grain');
const softwareRenderer={...renderer,getContext:()=>({getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=> 'ANGLE (SwiftShader)'})};
const fallback=createPostProcessing(softwareRenderer,scene,camera,{mobile:false,width:800,height:400});
assert.equal(fallback.composer.passes.find(p=>p.uniforms?.motionAmount).enabled,true,'WebGL2 keeps depth motion and scattering available for software validation');
assert.equal(fallback.composer.passes.find(p=>p.constructor.name==='UnrealBloomPass').enabled,true,'software fallback retains bloom');
fallback.setEnabled(false);fallback.setEnabled(true);assert.equal(fallback.composer.passes.find(p=>p.uniforms?.motionAmount).enabled,true);fallback.dispose();checks.push('WebGL2 retains depth scattering and motion on the validation renderer');
console.log(JSON.stringify({ passed: true, checks }, null, 2));
