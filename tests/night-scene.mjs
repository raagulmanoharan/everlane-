import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Environment} from '../src/environment.js';
import {deriveFilmSettings} from '../src/postprocessing.js';
import {createNightLighting} from '../src/night-lighting.js';
const colorDistance=(a,b)=>Math.hypot(a.r-b.r,a.g-b.g,a.b-b.b);
const scene=new THREE.Scene(),night=new Environment(scene,'night-test',{night:true});
assert.equal(night.state.daylight,0);assert(night.state.mist>.8);assert(night.state.wetness>.8);
night.setState({elapsed:1800*7.92,mist:.9,weatherAmount:.6});
const lightCount=scene.children.filter(o=>o.isLight).length;
const nightAmbient=night.ambient.intensity,nightColor=night.ambient.color.clone(),nightSky=scene.background.clone();
assert(nightAmbient>.35&&nightAmbient<.5,'AgX night sky must illuminate unlit surfaces without resembling daylight');
assert(nightColor.b>nightColor.g&&nightColor.g>nightColor.r,'night ambient comes from a restrained blue sky');
assert(nightSky.b>nightSky.g&&nightSky.g>nightSky.r);
assert(nightSky.g>.05&&nightSky.g<.1,'night sky should stay faint but above the old near-black floor');
assert.equal(night.sun.intensity,0,'night readability must not depend on an underground sun');
const nightFog=scene.fog.density,nightBloom=deriveFilmSettings(night.state).bloomStrength;
night.setState({elapsed:1800*7.5,weatherAmount:.30});
assert.equal(night.state.daylight,1);assert(scene.fog.density<nightFog);assert(deriveFilmSettings(night.state).bloomStrength<nightBloom);
// Native overcast illumination includes the HDR probe. The old .4–.6
// hemisphere-only expectation would lift the foliage into a pale grey wash.
assert(night.ambient.intensity>.08&&night.ambient.intensity<.18&&night.ambient.intensity<nightAmbient*.5,'overcast fill must leave room for PMREM illumination');
const dayColor=new THREE.Color('#bfccce').lerp(new THREE.Color('#a8b8bd'),night.state.mood*.6);
assert(colorDistance(night.ambient.color,dayColor)<1e-12,'daytime sky illumination retains its original color');
// Rain adds diffuse fill for the darker storm sky. Check it separately
// from the overcast, rain-free exposure above.
const overcast=night.ambient.intensity;
night.setState({elapsed:1800*7.5,weatherAmount:.60});
assert(night.state.rainIntensity>0&&night.ambient.intensity>overcast);
assert(night.ambient.intensity<nightAmbient,'storm bounce stays restrained');
let maxJump=0,maxAmbientJump=0,maxColorJump=0,last=night.state.daylight;
night.setState({elapsed:1800*7.72});last=night.state.daylight;
let lastAmbient=night.ambient.intensity,lastColor=night.ambient.color.clone();
for(let i=0;i<1000;i++){night.update(.1,new THREE.Vector3());maxJump=Math.max(maxJump,Math.abs(night.state.daylight-last));maxAmbientJump=Math.max(maxAmbientJump,Math.abs(night.ambient.intensity-lastAmbient));maxColorJump=Math.max(maxColorJump,colorDistance(night.ambient.color,lastColor));last=night.state.daylight;lastAmbient=night.ambient.intensity;lastColor.copy(night.ambient.color);}
assert(maxJump<.006,'sunset must fade continuously');
assert(maxAmbientJump<.002&&maxColorJump<.002,'night sky illumination must fade continuously at dusk');
assert.equal(scene.children.filter(o=>o.isLight).length,lightCount,'sky fill must reuse the existing hemisphere light');
const world={chunks:new Map([[0,{group:{userData:{buildings:Array.from({length:20},(_,i)=>({type:'cafe',commercialStyle:'diner',x:i*30,y:0,z:0,angle:0,depth:10}))}}}]])};
const lighting=createNightLighting(scene,world),count=scene.children.length;
lighting.update(.3,new THREE.Vector3(),{daylight:0});assert.equal(lighting.state.capacity,2);assert.equal(lighting.state.active,2);assert.equal(lighting.state.shadowMaps,0);
for(let i=0;i<100;i++)lighting.update(.3,new THREE.Vector3(i*10,0,0),{daylight:0});
assert.equal(scene.children.length,count,'streaming may not allocate extra lights');
lighting.update(.3,new THREE.Vector3(),{daylight:1});assert.equal(lighting.state.active,0);
lighting.dispose();night.dispose();assert.equal(scene.children.length,0);
console.log(JSON.stringify({passed:true,nightStart:true,nightMist:true,nightBloom:true,sunsetMaxStep:maxJump,pooledLights:2,noShadowMaps:true,disposal:true}));
// The shared height fog reconstructs world positions from view space; this
// works for sprite shaders too, which do not declare the mesh-only transformed.
const camera=new THREE.PerspectiveCamera();camera.position.set(12,30,-4);camera.lookAt(-5,8,17);camera.updateMatrixWorld();
const source=new THREE.Vector3(18,4,29),view=source.clone().applyMatrix4(camera.matrixWorldInverse),m=camera.matrixWorldInverse.elements;
const restored=new THREE.Vector3(m[0]*view.x+m[1]*view.y+m[2]*view.z,m[4]*view.x+m[5]*view.y+m[6]*view.z,m[8]*view.x+m[9]*view.y+m[10]*view.z).add(camera.position);
assert(restored.distanceTo(source)<1e-10);
