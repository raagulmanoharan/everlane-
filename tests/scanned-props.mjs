import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {createScannedProps} from '../src/scanned-props.js';
import catalog from '../src/scanned-prop-catalog.js';
import {scannedPropWeights,resolveScannedProps,SCANNED_PROP_LIMITS} from '../src/scanned-prop-plan.js';
import {World} from '../src/world.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {nearestJourney} from '../src/authored-journeys.js';

const plans=['keeper_pier','hollow_grove'].map((id,i)=>({id,x:i*4000,y:0,z:0,angle:0,c:1,s:0}));
const stub=()=>({scene:new THREE.Scene(),surfaceUniforms:{surfaceWetness:{value:.8},surfaceSnow:{value:0}},groundHeightAt:()=>0,authored:()=>({plan:id=>plans.find(p=>p.id===id)})});
let loads=0;const disposedTextures=[];
function model(id,spec){
 loads++;const root=new THREE.Group(),material=new THREE.MeshStandardMaterial(),map=new THREE.Texture();material.map=map;
 const count={value:0};map.addEventListener('dispose',()=>count.value++);disposedTextures.push(count);
 for(let i=0;i<3;i++){const g=new THREE.BoxGeometry(...spec.dimensionsMetres);g.translate(0,spec.dimensionsMetres[1]/2,0);const mesh=new THREE.Mesh(g,material);mesh.name=id+'-lod'+i;root.add(mesh);}return root;
}
const disabled=createScannedProps(stub(),{baseURL:'',load:model});await disabled.prepare({x:0,z:0});assert.equal(loads,0);disabled.dispose();
const world=stub(),props=createScannedProps(world,{baseURL:'/private',load:model});await props.prepare({x:0,z:0});
assert.equal(loads,5);assert.equal(props.state.errors.length,0);assert.equal(props.state.loadedPrototypes,5);assert(props.collidersNear(0,100).length>0);
const peak=[];
for(let cycle=0;cycle<6;cycle++)for(const p of plans){await props.prepare(p);for(const d of [0,45,130,250]){props.update(p,{x:p.x+d,z:p.z});const s=props.state;assert(s.draws<=SCANNED_PROP_LIMITS.mainDraws);assert(s.triangles<=SCANNED_PROP_LIMITS.visibleTriangles);assert(s.placements<=SCANNED_PROP_LIMITS.placements);peak.push(s.triangles);}}
assert.equal(loads,5,'revisits share prototypes');assert.equal(world.scene.children.length,2);assert(props.state.estimatedTextureBytes<SCANNED_PROP_LIMITS.textureAndGeometryBytes);
props.dispose();assert.equal(world.scene.children.length,0);assert(disposedTextures.every(c=>c.value===1),'shared texture disposed exactly once');props.dispose();assert(disposedTextures.every(c=>c.value===1));
for(let d=0;d<400;d+=.1){const w=scannedPropWeights(d);assert(Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-9);assert(w.filter(v=>v>0).length<=2);}
let release;const delayed=new Promise(r=>release=r),slowWorld=stub(),slow=createScannedProps(slowWorld,{baseURL:'/private',load:async(id,spec)=>{await delayed;return model(id,spec);}});
slow.update({x:0,z:0});release();for(let i=0;i<20;i++)await new Promise(r=>setTimeout(r,0));slow.update({x:0,z:0});assert.equal(slowWorld.scene.children.length,0,'late foreground arrivals stay unpublished');assert.equal(slow.collidersNear(0,100).length,0,'no invisible colliders');slow.update({x:0,z:500});assert.equal(slowWorld.scene.children.length,1);slow.dispose();
let unblock;const pending=new Promise(r=>unblock=r),closingWorld=stub(),closing=createScannedProps(closingWorld,{baseURL:'/private',load:async(id,spec)=>{await pending;return model(id,spec);}});
const prepared=closing.prepare({x:0,z:0});await new Promise(r=>setTimeout(r,0));closing.dispose();unblock();await prepared;assert.equal(closingWorld.scene.children.length,0,'no async resurrection');assert(disposedTextures.every(c=>c.value===1));
const rejectingWorld=stub(),rejecting=createScannedProps(rejectingWorld,{baseURL:'/private',load:async(id,spec)=>{const root=model(id,spec);root.children[0].name='invalid-lod-name';return root;}});
const warn=console.warn;console.warn=()=>{};try{await rejecting.prepare({x:0,z:0});}finally{console.warn=warn;}
assert.equal(rejecting.state.loadedPrototypes,0);assert.equal(rejecting.state.errors.length,5);assert.equal(rejecting.collidersNear(0,100).length,0);assert(disposedTextures.every(c=>c.value===1),'rejected payload textures released immediately');rejecting.dispose();
assert(catalog.bytes<=8*1024*1024);assert.equal(Object.keys(catalog.assets).length,5);
// Actual frozen sites and terrain, not just a synthetic flat fixture.
assert(process.env.COUNTY_ATLAS_ROOT,'Select the same frozen atlas used for captures');
const real=Object.assign(Object.create(World.prototype),{seed:42,size:64,county:readAtlas()}),placementCounts={};
for(const id of ['keeper_pier','hollow_grove']){const p=real.authored().plan(id),entries=resolveScannedProps(real,p);assert(entries.length>0);assert.deepEqual(entries,resolveScannedProps(real,p));for(const e of entries){const q=nearestJourney(p,e.x,e.z);assert(q.distance>=q.width/2+Math.hypot(e.dims[0],e.dims[2])/2+2.5);}placementCounts[id]=entries.length;}
console.log(JSON.stringify({passed:true,cycles:6,peakTriangles:Math.max(...peak),placementCounts,textureMiB:catalog.estimatedTextureBytes/1048576,scope:'loading, publication, shared ownership, route clearance and deterministic placement; not hardware FPS'}));
