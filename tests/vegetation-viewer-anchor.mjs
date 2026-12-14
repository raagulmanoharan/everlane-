import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {updateWorld,preloadWorld} from '../src/world-streaming.js';
import {chunkWindow} from '../src/streaming.js';
import {GRASS_CULL,GRASS_CAPACITY} from '../src/grass-cover.js';
import {createGroundcoverDetail} from '../src/groundcover-detail.js';

// Exercise the real scheduler, replacing only GPU generation and botanical
// work. A remote camera must not move collision/residency/recovery decisions.
const observed={},record=name=>p=>{observed[name]=p.clone();},equal=(name,p)=>assert.deepEqual(observed[name]?.toArray(),p.toArray(),name);
const world={
 size:64,radius:4,retentionRadius:5,gridSize:11,scene:new THREE.Scene(),
 chunks:new Map(),treeCache:new Map(),buildingCache:new Map(),pendingChunks:[],streamCursor:0,streamRevision:0,lastCell:'',
 lastPosition:new THREE.Vector3(),weather:{elapsed:17},grassViewer:{value:new THREE.Vector3()},
 grass:{material:{userData:{grassUniforms:{time:{value:0}}}}},
 nearCoverageData:new Uint8Array(11*11*4),nearCoverage:{needsUpdate:false},nearCoverageOrigin:new THREE.Vector2(),
 boundary:()=>({outside:(x,z)=>Math.abs(x)>1000||Math.abs(z)>1000}),
 vegetation:{anchor:new THREE.Vector3(),setVehicle:record('vehicleInteraction'),setTrees:trees=>{observed.treeMembership=trees.length;},update:record('treeViewer')},
 undergrowth:{update:record('understoryViewer')},updateAuthoredSites:record('authoredResidency'),
 discoverySilhouettes:{update:record('discoveryResidency')},scannedProps:{update(p,eye){observed.propResidency=p.clone();observed.propViewer=eye.clone();}},
 countySilhouettes:{update:record('countyResidency')},backdrop:{update:record('backdropResidency')},forestImpostors:{update:record('forestResidency')},
 updateDistant(){},prioritizeJourney:tiles=>tiles,release:chunk=>chunk.group.removeFromParent(),
 *buildChunk(x,z){const group=new THREE.Group();group.position.set(x*64,0,z*64);group.userData={trees:[{id:x+','+z}],grass:{visible:true}};return{group};},
 update(position,options){return updateWorld(this,position,options);}
};
const vehicle=new THREE.Vector3(0,3,0),viewers=[new THREE.Vector3(112,16,-35),new THREE.Vector3(-117,8,24),new THREE.Vector3(2500,120,2500)];
preloadWorld(world,vehicle);assert.equal(world.chunks.size,81);
const membership=[...world.chunks.keys()],revision=world.streamRevision,coverage=world.nearCoverageData.slice(),treeMembership=observed.treeMembership;
for(const viewer of viewers){
 world.update(vehicle,{viewer});
 for(const name of ['vehicleInteraction','authoredResidency','discoveryResidency','propResidency','countyResidency','backdropResidency','forestResidency'])equal(name,vehicle);
 for(const name of ['treeViewer','understoryViewer','propViewer'])equal(name,viewer);
 assert.deepEqual(world.vegetation.anchor.toArray(),viewer.toArray());assert.deepEqual(world.grassViewer.value.toArray(),viewer.toArray());
 assert.deepEqual(world.lastPosition.toArray(),vehicle.toArray());
 assert.equal(world.lastCell,'0,0');assert.equal(world.streamRevision,revision);assert.deepEqual([...world.chunks.keys()],membership);assert.deepEqual(world.nearCoverageData,coverage);assert.equal(observed.treeMembership,treeMembership);
 assert.equal(world.streamVelocityX,0);assert.equal(world.streamVelocityZ,0,'a camera pan is not vehicle travel');
 for(const chunk of world.chunks.values())assert.equal(chunk.group.userData.grass.visible,Math.hypot(chunk.group.position.x-viewer.x,chunk.group.position.z-viewer.z)<GRASS_CULL,'resident grass culling follows the same eye as its shader');
}
// Omitting the option preserves the former API for preload and other callers.
world.update(vehicle);equal('treeViewer',vehicle);equal('understoryViewer',vehicle);assert.deepEqual(world.grassViewer.value.toArray(),vehicle.toArray());
const moved=new THREE.Vector3(65,3,0),viewer=viewers[0];world.preloading=true;
try{world.update(moved,{viewer,recovery:true});}finally{world.preloading=false;}
assert.equal(world.lastCell,'1,0');assert.deepEqual([...world.targetKeys].sort(),chunkWindow(moved,{size:64,radius:4,direction:world.streamDirection}).wanted.map(t=>t.key).sort());
assert.equal(world.chunks.size,81);equal('vehicleInteraction',moved);equal('treeViewer',viewer);equal('understoryViewer',viewer);
// Use the real bounded near-blade repacker to verify settled remote captures.
// A normal cooperative update is deliberately stopped mid-scan; explicit
// preload must finish it at the supplied eye without changing resident tiles.
world.surfaceUniforms=Object.fromEntries(['surfaceSnow','surfaceWetness','surfaceSummer','surfaceAutumn'].map(k=>[k,{value:0}]));
const detail=createGroundcoverDetail(world.scene),group=world.chunks.get('2,-1').group;
const geometry=new THREE.PlaneGeometry(),material=new THREE.MeshBasicMaterial(),grass=new THREE.InstancedMesh(geometry,material,GRASS_CAPACITY),matrix=new THREE.Matrix4();
for(let i=0;i<GRASS_CAPACITY;i++){matrix.makeTranslation(i%80*.8-32,0,Math.floor(i/80)*.8-32);grass.setMatrixAt(i,matrix);}
group.userData.grass=grass;group.add(grass);detail.add(world,group);world.undergrowth.update=p=>{record('understoryViewer')(p);detail.update(p);};
const realNow=performance.now;let clock=0;performance.now=()=>clock+=.4;
try{detail.update(viewer);}finally{performance.now=realNow;}
assert(detail.state.pending,'fixture must stop an actual repack before publication');
const beforePreload=[...world.chunks.keys()];preloadWorld(world,moved,{viewer});
assert.equal(detail.state.pending,false);assert(detail.state.published>0);assert(detail.state.instances>0);assert.deepEqual(detail.state.anchor,viewer.toArray());assert.deepEqual([...world.chunks.keys()],beforePreload);assert.equal(world.preloading,false);
equal('treeViewer',viewer);equal('understoryViewer',viewer);equal('vehicleInteraction',moved);
const settledDetail=detail.state;detail.dispose();grass.dispose();geometry.dispose();material.dispose();
const result={passed:true,remoteViews:viewers.map(p=>p.toArray()),residentChunks:world.chunks.size,cameraMotionAddsChunks:false,carStillOwnsResidencyInteractionAndRecovery:true,grassVisibilityFollowsViewer:true,defaultViewerPreserved:true,settledDetail};
mkdirSync('artifacts/fidelity-execution-2026-11-04',{recursive:true});
writeFileSync('artifacts/fidelity-execution-2026-11-04/agent-06-viewer-anchor.json',JSON.stringify(result,null,2));console.log(result);
