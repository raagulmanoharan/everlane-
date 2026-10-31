import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {residentialLampsNear} from '../src/street-lamps.js';
import {createNightLighting} from '../src/night-lighting.js';
let total=0;
for(const name of ['evergreen','copper','rain']){
 let seed=2166136261;for(const c of name)seed=Math.imul(seed^c.charCodeAt(0),16777619);
 const w=Object.assign(Object.create(World.prototype),{seed:seed|0}),z=w.settlementStart('village');
 const lamps=residentialLampsNear(w,z,220);assert(lamps.length>=4);assert.deepEqual(lamps,residentialLampsNear(w,z,220));assert.equal(new Set(lamps.map(l=>l.id)).size,lamps.length);
 const streamed=[];for(let q=Math.floor((z-250)/64)*64;q<z+280;q+=64)streamed.push(...residentialLampsNear(w,q,33).filter(l=>l.z>=q-32&&l.z<q+32));
 for(const l of lamps){assert(streamed.some(s=>s.id===l.id&&s.x===l.x&&s.z===l.z),'chunk boundaries must not lose or move poles');assert(Math.abs(l.x-w.roadCenter(l.z))>w.roadHalfWidth(l.z)+1);if(l.id.includes('front:'))assert(!w.buildingAccess(Math.sign(l.x-w.roadCenter(l.z)),l.z),'entrance stays clear');assert(!w.waterAt(l.x,l.z));}
 total+=lamps.length;
 const scene=new THREE.Scene(),pool=createNightLighting(scene,{chunks:new Map([[0,{group:{userData:{streetLamps:lamps}}}]])}),p=new THREE.Vector3(lamps[0].x,lamps[0].y,lamps[0].z),count=scene.children.length;
 pool.update(0,p,{daylight:0});assert(pool.state.streetActive>0&&pool.state.streetActive<=4);assert.equal(pool.state.shadowMaps,0);
 for(let i=0;i<40;i++)pool.update(.3,p.clone().add(new THREE.Vector3(i,0,i)),{daylight:0});assert.equal(scene.children.length,count);
 pool.update(0,p,{daylight:1});assert.equal(pool.state.streetActive,0);pool.dispose();assert.equal(scene.children.length,0);
}
console.log(JSON.stringify({passed:true,seeds:3,lamps:total,streamingStable:true,streetLightsBounded:4}));
