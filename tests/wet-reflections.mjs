import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WetReflectionPass} from '../src/wet-reflections.js';

const camera=new THREE.PerspectiveCamera(58,16/9,.045,48000),depthTexture=new THREE.DepthTexture(1,1),colorTexture=new THREE.Texture(),pass=new WetReflectionPass(camera,{depthTexture,colorTexture});
let samples=0,draws=0;const world={roadCenter:z=>z*.05,roadHeight:z=>{samples++;return 40+z*.01;},roadHalfWidth:()=>8.1};
const renderer={setRenderTarget(){},render(){draws++;}},read={texture:colorTexture,depthTexture};
pass.setSource(world);pass.setSize(1920,1080);pass.update({wetness:.9,snowBlend:0},{density:.012});
assert.equal(pass.enabled,true);assert.deepEqual(pass.state.resolution,[640,360]);assert.equal(pass.state.bytes,1845264);assert.equal(pass.state.geometryPasses,0);
const target=pass.target,profile=pass.profile;camera.updateMatrixWorld();pass.render(renderer,null,read);
assert.equal(samples,129);assert.equal(pass.profileUpdates,1);const version=profile.version;
for(let i=0;i<120;i++){camera.position.z=i;camera.updateMatrixWorld();pass.render(renderer,null,read);}
assert.equal(samples,129,'ordinary driving must not rebuild the profile every frame');assert.equal(profile.version,version);
camera.position.z=129;camera.updateMatrixWorld();pass.render(renderer,null,read);assert.equal(samples,258);assert.equal(profile.version,version+1);
assert.equal(draws,122,'one fullscreen draw, without scene geometry renders');
assert.equal(pass.target,target);assert.equal(pass.profile,profile);
pass.setBudget(35);assert.equal(pass.state.steps,20);assert.deepEqual(pass.state.resolution,[480,270]);pass.setBudget(22);assert.equal(pass.state.steps,20,'budget hysteresis must avoid flickering quality');pass.setBudget(16);assert.equal(pass.state.steps,32);
assert.equal(pass.setTier('reduced'),true);assert.equal(pass.state.tier,'reduced');assert.equal(pass.state.steps,20);
let resizes=0;const resize=pass.setSize.bind(pass);pass.setSize=(...args)=>{resizes++;return resize(...args);};
for(let i=0;i<120;i++)assert.equal(pass.setTier('reduced'),false);
assert.equal(resizes,0,'a stable controller tier does not resize reflection targets every frame');
assert.equal(pass.setTier('full'),true);assert.equal(pass.state.tier,'full');assert.equal(pass.state.steps,32);assert.equal(resizes,1);
assert.throws(()=>pass.setTier('unknown'),/Unknown reflection tier/);
pass.update({wetness:0,snowBlend:0});assert.equal(pass.enabled,false);pass.update({wetness:1,snowBlend:1});assert.equal(pass.enabled,false);
pass.requested=false;pass.update({wetness:1,snowBlend:0});assert.equal(pass.enabled,false,'an explicit disable survives weather updates');
let disposed=0;for(const resource of [target,profile,pass.material])resource.addEventListener('dispose',()=>disposed++);pass.dispose();assert.equal(disposed,3);
read.texture.dispose();read.depthTexture.dispose();console.log('Wet reflections: bounded target, one pass, cached road profile, dry/snow exclusion, budget hysteresis and disposal passed.');
