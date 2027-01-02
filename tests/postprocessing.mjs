import assert from 'node:assert/strict';
import * as THREE from 'three';
import {phonePresentation} from '../src/render/phone-presentation.js';

for(const temporal of [true,false]){
  const target=new THREE.RenderTarget(1080,499);
  const display={renderTarget:new THREE.RenderTarget(1080,499)};
  const phone=phonePresentation(target,{temporal});
  const identity=new THREE.Matrix4();
  const begin=()=>phone.begin(display,identity,identity,true,.82,.28);
  phone.resize(1);
  const first=display.renderTarget;
  begin();
  assert.equal(display.renderTarget,first);
  begin();
  const next=display.renderTarget;
  assert.equal(first!==next,temporal);
  assert.equal(phone.blur,temporal?.82:0);
  assert.equal(phone.bytes,temporal?1080*499*4:0);
  begin();
  assert.equal(display.renderTarget,first);
  phone.resize(.8);
  begin();
  assert.equal(phone.blur,0,'no motion through a resize');
  assert.equal(display.renderTarget,first,'a viewport change invalidates the previous image');
  begin();
  assert.equal(display.renderTarget,next);
  phone.begin(display,identity,identity,false,.82,.28);
  assert.equal(phone.blur,0,'no motion through a camera cut');
  let disposals=0;
  for(const buffer of new Set([first,next]))buffer.addEventListener('dispose',()=>disposals++);
  phone.dispose();
  display.renderTarget.dispose();
  assert.equal(disposals,temporal?2:1);
  target.dispose();
}
import { createPostProcessing, deriveFilmSettings, BLOOM_RADIANCE_LIMIT } from '../src/postprocessing.js';

const checks = [];
for (const mood of [0, .25, .5, .75, 1]) for (const mist of [0, .5, 1]) {
  const settings = deriveFilmSettings({ mood, mist, warmth: 1, weatherAmount: 1 }, true);
  for (const value of Object.values(settings)) assert(Number.isFinite(value));
  assert(settings.saturation >= .89 && settings.saturation <= .96,'retain natural material colour');
  assert(settings.exposure >= 1 && settings.exposure <= 1.05,'keep shadow detail');
  assert(settings.grain >= .010 && settings.grain <= .015,'grain must not obscure asphalt detail');
  assert(settings.bloomThreshold > 1,'ordinary cloud colours must not bloom');
  assert(settings.contrast >= 1 && settings.contrast <= 1.19,'stronger daytime curve remains bounded');
  assert(settings.occlusionStrength>=.55&&settings.occlusionStrength<=.65,'retain soft contact shading');
  assert(settings.chromatic >= .45 && settings.chromatic <= .65,'keep subpixel optical fringe');
  assert(settings.bloomStrength < .25 && settings.vignette <= .15);

}
const night=deriveFilmSettings({daylight:0,mood:1,mist:1});
assert(night.halation<=.055);
assert(night.bloomStrength<.23);
assert(night.bloomRadius<.5);
assert(night.contrast<=1.12,'night curve remains below the daytime setting; shader protects the dark toe');
assert.equal(night.occlusionStrength,.55,'do not deepen night contact shadows');
const day=deriveFilmSettings({daylight:1,mood:1,mist:1});
const dusk=deriveFilmSettings({daylight:.5,mood:1,mist:1});
assert.equal(night.contrastPivot,.18,'keep night detail anchored to middle grey');
assert(day.contrastPivot>.3 && day.contrastPivot<.4,'keep wet surfaces below the daylight pivot');
for(const key of ['contrast','contrastPivot','saturation','occlusionStrength']){
  assert(dusk[key]>night[key]&&dusk[key]<day[key],'dusk continuously eases the daytime refinement');
  assert(Math.abs(dusk[key]-(day[key]+night[key])/2)<1e-12);
}
const invalid = deriveFilmSettings({ mood: NaN, mist: Infinity, weatherAmount: -5, warmth: 5 });
assert(Object.values(invalid).every(Number.isFinite));
assert.equal(invalid.warmth, 1);
checks.push('bounded, finite effect targets including invalid inputs and extreme climates');

let ratio=1.5;
const renderer={getPixelRatio:()=>ratio,getSize:t=>t.set(844,390)},scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,844/390,.05,1900);
const phone=createPostProcessing(renderer,scene,camera,{width:844,height:390,mobile:true});
const retained=phone.state.presentation.storagePixels;
let released=0;
for(const t of Object.values(phone.targets))t.addEventListener('dispose',()=>released++);
for(const scale of [1.3,1.2,1,.96,1.1,1.5]){
  phone.setScenePixelRatio(scale);
  const {storagePixels,scenePixels}=phone.state.presentation;
  assert.deepEqual(storagePixels,retained);
  assert(Math.abs(scenePixels[0]-844*scale)<=1&&Math.abs(scenePixels[1]-390*scale)<=1);
  assert.equal(released,0);
}
ratio=1.28;
phone.resize(844,390);
assert.deepEqual(phone.state.presentation.storagePixels,[1080,499]);
assert.deepEqual(phone.state.presentation.outputPixels,[1080,499]);
ratio=1.5;
phone.dispose();
checks.push('phone shading scales without replacing a single post target');
const post=createPostProcessing(renderer,scene,camera,{width:844,height:390});
const targets={...post.targets};assert.equal(post.state.bloomRadianceLimit,BLOOM_RADIANCE_LIMIT);assert(BLOOM_RADIANCE_LIMIT<=6,'firefly energy remains bounded');
assert(post.targets.scene.depthTexture,'scene depth is retained for optical/depth effects');
assert.equal(post.state.depthOfField.enabled,false);assert.equal(post.ao.enabled,true);
assert.deepEqual(post.state.order,['scene','soft-contact-occlusion','wet-reflections','volumetric-air','focus-motion','hdr-bloom','linear-grade','agx-srgb','fxaa','halation-fringe-grain']);
assert.equal(post.targets.display.depthBuffer,false);assert.equal(post.targets.antialiased.depthBuffer,false,'fullscreen outputs need no depth attachments');
post.update(0,{mood:0,mist:0});const before=post.state;
post.update(.1,{mood:1,mist:1,daylight:0});const after=post.state;
assert(after.mood>0&&after.mood<.05);assert(after.bloomStrength>before.bloomStrength);
assert(post.ao.strength<before.occlusionStrength&&post.ao.strength>night.occlusionStrength);
post.update(0,{mood:1,mist:1});assert.equal(post.state.mood,after.mood,'paused render must not advance a transition');assert.equal(after.grainFrame,2);
post.resize(1920,1080);assert.deepEqual(post.state.softOcclusion.resolution,[960,540]);assert.equal(post.state.softOcclusion.bytes,960*540*2*2*2);
for(const target of [post.ao.raw,post.ao.filtered]){
  assert.equal(target.texture.format,THREE.RGFormat);
  assert.equal(target.texture.type,THREE.HalfFloatType);
  assert.equal(target.depthBuffer,false);
}
assert.equal(post.state.softOcclusion.geometryPasses,0);assert.equal(post.state.softOcclusion.samples,12);
assert.equal(post.state.softOcclusion.contactSamples+post.state.softOcclusion.worldSamples,12);
assert.deepEqual(post.state.softOcclusion.fade,[65,180]);
assert.equal(post.targets.scene.width,2880,'DPR applies once to scene targets');
assert(post.state.bloomResolution[0]<=640&&post.state.bloomResolution[1]<=360,'lazy highlight allocation stays bounded');
ratio=1;post.resize(800,400);assert.equal(post.targets.scene.width,800);assert.equal(post.targets.scene.height,400);
const focus=post.composer.passes.find(p=>p.uniforms?.motionAmount),film=post.composer.passes.at(-1);
assert.deepEqual(focus.uniforms.resolution.value.toArray(),[800,400]);assert.deepEqual(film.uniforms.resolution.value.toArray(),[800,400]);
assert.equal(focus.uniforms.tDepth.value,post.targets.scene.depthTexture,'motion uses shared scene depth');
post.setOcclusion(false);post.setEnabled(false);post.setEnabled(true);assert.equal(post.ao.enabled,false,'global toggle retains AO preference');post.setOcclusion(true);
assert.equal(post.setReflectionTier('reduced'),true);assert.equal(post.state.wetReflections.tier,'reduced');assert.equal(post.state.wetReflections.steps,20);
assert.equal(post.setReflectionTier('reduced'),false);assert.equal(post.setReflectionTier('full'),true);assert.equal(post.state.wetReflections.steps,32);
post.setEnabled(false);assert.equal(post.state.motionBlur.enabled,false);post.setEnabled(true);assert.equal(post.state.motionBlur.enabled,true);
assert.deepEqual(post.targets,targets,'resize and comparisons must not replace owned targets');
assert.equal(film.uniforms.lightBloom.node.value,post.bloom.getTextureNode().value,'lens dirt samples thresholded highlights');
post.update(0,{daylight:0,elapsed:100});assert(post.state.lightDust.lensAmount>0);
post.setLightDust(false);assert.equal(post.state.lightDust.lensAmount,0);assert.equal(focus.uniforms.dustTextureAmount.value,0);
post.setLightDust(true);post.update(0,{daylight:1});assert(post.state.lightDust.lensAmount>0&&post.state.lightDust.lensAmount<.14);
// Quality changes retain the same owned targets and user toggles. Fog stays on;
// only its sampling resolution changes, never its density or distance profile.
post.setVolumeEnabled(true);post.setOcclusion(true);
const fogDensity=post.volume.material.uniforms.fogDensity.value;
for(const tier of [3,2,1,0,3,0]){
 post.setQualityTier(tier);post.update(0,{wetness:1});
 assert.equal(post.state.qualityTier,tier);assert(post.ao.enabled);assert(post.volume.enabled);
 assert.equal(post.volume.material.uniforms.fogDensity.value,fogDensity);
 assert.deepEqual(post.targets,targets);
 if(tier>=2)assert(!post.reflections.requested);
}
post.setOcclusion(false);post.setVolumeEnabled(false);post.setReflections(false);
post.setQualityTier(0);post.update(0,{wetness:1});assert(!post.ao.enabled&&!post.volume.enabled&&!post.reflections.requested);
post.setQualityTier(3);assert.deepEqual(post.state.softOcclusion.resolution,[200,100]);
post.setQualityTier(0);assert.deepEqual(post.state.softOcclusion.resolution,[400,200]);
// Presentation may be denser than the scene, without raising world/effect work.
ratio=2;post.setScenePixelRatio(1.5);post.resize(960,540);
assert.deepEqual(post.state.presentation.scenePixels,[1440,810]);assert.deepEqual(post.state.presentation.outputPixels,[1920,1080]);
assert.equal(post.state.presentation.method,'FSR1 EASU + restrained RCAS');
assert.equal(post.targets.display.width,1440);assert.equal(post.targets.antialiased.width,1440);
assert(1920*post.bloom.getResolutionScale()<=640,'bloom remains capped at output DPR');
post.setScenePixelRatio(1.25);assert.equal(post.targets.scene.width,1200,'adaptation changes world pixels, not the presentation canvas');
ratio=1;post.resize(2048,1536,{nativePixels:true});assert.equal(post.targets.scene.width,2048);assert.equal(post.state.presentation.method,'native','photographs bypass reconstruction');
ratio=2;post.resize(960,540);assert.equal(post.targets.scene.width,1200,'restore adaptive scene after photograph');
post.setScenePixelRatio(2);assert.equal(post.state.presentation.method,'native','no reconstruction overhead when pixels match');
let disposedTargets=0,maskDisposed=0;
for(const target of [post.ao.raw,post.ao.filtered,...Object.values(post.targets)])target.addEventListener('dispose',()=>disposedTargets++);
film.uniforms.lensDirt.value.addEventListener('dispose',()=>maskDisposed++);
post.dispose();assert.equal(disposedTargets,6,'every owned main/AO target retires exactly once');assert.equal(maskDisposed,1);
checks.push('native target ownership, shared depth, bounded effects, DPR, smooth transitions, retained toggles, highlight-only lens dust and disposal');
console.log(JSON.stringify({passed:true,checks},null,2));
