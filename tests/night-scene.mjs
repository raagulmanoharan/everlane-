import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Environment} from '../src/environment.js';
import {deriveFilmSettings} from '../src/postprocessing.js';
import {createNightLighting} from '../src/night-lighting.js';
const scene=new THREE.Scene(),night=new Environment(scene,'night-test',{night:true});
assert.equal(night.state.daylight,0);assert(night.state.mist>.8);assert(night.state.wetness>.8);
night.setState({elapsed:1800*7.92,mist:.9,weatherAmount:.6});
const nightFog=scene.fog.density,nightBloom=deriveFilmSettings(night.state).bloomStrength;
night.setState({elapsed:1800*7.5});
assert.equal(night.state.daylight,1);assert(scene.fog.density<nightFog);assert(deriveFilmSettings(night.state).bloomStrength<nightBloom);
let maxJump=0,last=night.state.daylight;
night.setState({elapsed:1800*7.72});last=night.state.daylight;
for(let i=0;i<1000;i++){night.update(.1,new THREE.Vector3());maxJump=Math.max(maxJump,Math.abs(night.state.daylight-last));last=night.state.daylight;}
assert(maxJump<.006,'sunset must fade continuously');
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
