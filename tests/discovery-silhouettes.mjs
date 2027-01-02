import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {createDiscoverySilhouettes} from '../src/discovery-silhouettes.js';
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),scene=new THREE.Scene();
const world=Object.assign(Object.create(World.prototype),{seed:42,size:64,scene,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,authoredSiteInstances:new Map()});
world.authoredRenderer=createAuthoredDiscoveryRenderer(world);
const silhouettes=createDiscoverySilhouettes(world);
try{
 await silhouettes.prepare();assert.equal(silhouettes.state.batches,10);assert(silhouettes.state.triangles<10000,'recognition shells must not duplicate detailed campus geometry');
 assert.equal(scene.children.length,10);assert(!scene.children.some(m=>m.name.includes('Grove')),'the grove uses native forest impostors, not a duplicate sculpted shell');assert(scene.children.every(m=>Object.keys(m.geometry.attributes).join()==='position'));
 for(const mesh of scene.children){assert(mesh.geometry.boundingSphere===null||Number.isFinite(mesh.geometry.boundingSphere.radius));assert(mesh.material.fog);assert(mesh.material.defines.PERSISTENT_SCENERY);}
 const p=world.authored().plan('north_observatory'),mesh=scene.children.find(m=>m.name.includes(p.name));
 silhouettes.update(new THREE.Vector3(p.x,p.y,p.z));assert(mesh.visible,'a missing hero must retain a complete fallback even at close range');
 world.authoredSiteInstances.set(p.id,{});
 silhouettes.update(new THREE.Vector3(p.x,p.y,p.z));assert(!mesh.visible,'a published full model owns the entire shell, including windows');
 silhouettes.update(new THREE.Vector3(p.x+400,p.y,p.z));assert(!mesh.visible,'retained detail cannot overlap the recognition shell');
 world.authoredSiteInstances.delete(p.id);
 silhouettes.update(new THREE.Vector3(p.x+400,p.y,p.z));assert(mesh.visible,'recognition landmark survives detail streaming distance');
 assert(mesh.material.isNodeMaterial);
 assert(mesh.material.userData.surfaceLayers.includes('distant-masonry'));
 // The active TSL path never uses WebGL's onBeforeCompile. Check that
 // the fade still lives in output alpha, with just a distance mask.
 const nodes=[];
 mesh.material.colorNode.traverse(n=>nodes.push(n));
 const fade=nodes.find(n=>n.method==='smoothstep');
 assert(fade,'outer range uses a continuous fade');
 assert.deepEqual([fade.aNode.value,fade.bNode.value,fade.cNode.method],[800,1100,'length']);
 const mask=mesh.material.maskNode;
 assert.equal(mask.op,'&&');
 assert.equal(mask.bNode.op,'<');
 assert.equal(mask.bNode.aNode.method,'length');
 assert.equal(mask.bNode.bNode.value,1100);
 silhouettes.update(new THREE.Vector3(p.x+1500,p.y,p.z));assert(!mesh.visible,'distant draw work stays bounded');
 const template=world.authoredRenderer.build(p).children.find(m=>m.isMesh).geometry;let templateDisposals=0;template.addEventListener('dispose',()=>templateDisposals++);
 const owned=scene.children.map(m=>m.geometry);let released=0;owned.forEach(g=>g.addEventListener('dispose',()=>released++));
 silhouettes.dispose();assert.equal(released,10);assert.equal(templateDisposals,0,'silhouette disposal must preserve shared hero geometry');assert.equal(scene.children.length,0);assert.equal(silhouettes.state.batches,0);
 console.log('PASS: ten position-only recognition shells, complete site residency handoff, continuous outer fade and independent disposal.');
}finally{world.authoredRenderer.dispose();texture.dispose();}
