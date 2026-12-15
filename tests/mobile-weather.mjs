// Retained historical filename; desktop native WebGPU weather representation.
import assert from 'node:assert/strict';import * as THREE from 'three';import {Environment,createSunStabilizer} from '../src/environment.js';
// Drive diagonally across shadow texels well away from the world origin.
const sun=new THREE.DirectionalLight(),stabilize=createSunStabilizer();
Object.assign(sun.shadow.camera,{left:-42,right:42,bottom:-42,top:42});
sun.shadow.mapSize.set(1024,1024);
const origin=new THREE.Vector3(-8210,30,-21380),light=new THREE.Vector3(100,120,90);
const right=new THREE.Vector3().crossVectors(sun.up,light).normalize(),up=new THREE.Vector3().crossVectors(light,right).normalize();
const texel=84/1024;
for(let i=0;i<600;i++){
  sun.target.position.copy(origin).addScaledVector(right,i*.009).addScaledVector(up,-i*.023);
  sun.position.copy(sun.target.position).add(light);
  stabilize(sun);
  const offset=sun.target.position.clone().sub(origin);
  assert(sun.position.clone().sub(sun.target.position).distanceTo(light)<1e-9,'shadow snap must preserve solar direction');
  assert(Math.abs(offset.dot(right)/texel-Math.round(i*.009/texel))<1e-7);
  assert(Math.abs(offset.dot(up)/texel-Math.round(-i*.023/texel))<1e-7);
}
sun.dispose();
const scene=new THREE.Scene(),e=new Environment(scene,'rain-check');e.update(0,new THREE.Vector3(0,10,180));
e.setState({weatherAmount:.2,mist:.2,elapsed:1800*7.4});const clearFog=scene.fog.density;e.setState({weatherAmount:.95,mist:.85,wetness:.9,elapsed:1800*7.4});assert(scene.fog.density>clearFog);assert(e.streaks.visible&&!e.rain.visible);
const g=e.streakGeometry,m=g.attributes.rainMotion;assert.equal(g.instanceCount,4200);assert.equal(m.count,g.instanceCount);const speeds=new Set(),widths=new Set();for(let i=0;i<m.count;i++){speeds.add(m.getX(i));widths.add(m.getY(i));}assert(speeds.size>100&&widths.size>100,'drop motion and exposure vary across the field');
e.setState({weatherAmount:.60,elapsed:1800*24.5});const lightSnow=e.rainMaterial.opacity;e.setState({weatherAmount:.95,elapsed:1800*24.5});assert(e.rain.visible&&!e.streaks.visible);assert(e.rainMaterial.opacity>lightSnow);e.dispose();assert.equal(scene.children.length,0);console.log('Weather representation passed: bounded varied ribbons, continuous intensity, independent winter snow and disposal.');
