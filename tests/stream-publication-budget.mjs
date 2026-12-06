import assert from 'node:assert/strict';
import * as THREE from 'three';
import {updateWorld,prioritizeGroundedTiles} from '../src/world-streaming.js';
import {updateAuthoredSites} from '../src/authored-site-streaming.js';
const originalNow=performance.now;let clock=0;performance.now=()=>clock;
const group=()=>{const g=new THREE.Group();g.userData.trees=[];return g;};
function fixture(){
 const scene=new THREE.Scene(),root=group();scene.add(root);let built=0,maintenance=0;
 const w={scene,size:64,radius:4,retentionRadius:5,gridSize:11,lastCell:'0,0',lastPosition:new THREE.Vector3(),
  boundary:()=>({outside:()=>false}),weather:{elapsed:0},grassViewer:{value:new THREE.Vector3()},
  grass:{material:{userData:{grassUniforms:{time:{value:0}}}}},chunks:new Map([['0,0',{group:root}]]),
  nearCoverageData:new Uint8Array(11*11*4),nearCoverageOrigin:new THREE.Vector2(),nearCoverage:{},
  targetKeys:new Set(['0,0','1,0','2,0','3,0']),pendingChunks:[1,2,3].map(x=>({key:x+',0',x,z:0})),streamCursor:0,streamRevision:0,
  *buildChunk(x,z){built++;const g=group();g.position.set(x*64,0,z*64);return {group:g};},
  vegetation:{anchor:new THREE.Vector3(),setVehicle(){},setTrees(){},update(){maintenance++;},flushUploads(){}},
  release({group}){group.removeFromParent();}};
 return {w,get built(){return built;},get maintenance(){return maintenance;}};
}
try{
 const ranked=prioritizeGroundedTiles([{x:0,z:-2,distance:-.8},{x:0,z:-1,distance:-1.4},{x:0,z:0,distance:0}],new THREE.Vector3(0,0,-31));
 assert.deepEqual(ranked.map(t=>t.z),[0,-1,-2],'road under the car wins over lookahead when both are missing');
 const a=fixture();
 for(let frame=0;frame<3;frame++){updateWorld(a.w,new THREE.Vector3());assert.equal(a.built,frame+1);assert.equal(a.w.chunks.size,frame+2);clock+=17;}
 assert.equal(a.w.streamRevision,3);assert.equal(a.w.scene.children.length,4);
 const b=fixture();b.w.preloading=true;updateWorld(b.w,new THREE.Vector3());assert.equal(b.built,3,'preload still fills all ready terrain in one pass');
 const c=fixture();c.w.scannedProps={update(){clock+=9;}};updateWorld(c.w,new THREE.Vector3());
 assert.equal(c.built,0,'early maintenance must count toward the shared deadline');assert.equal(c.maintenance,1,'expiry cannot skip visibility/uniform updates');
 const d=fixture();updateWorld(d.w,new THREE.Vector3());
 for(let i=0;i<5;i++)d.w.streamWorkBudget.observeFrame({cpuMs:3,frameMs:33.33});
 assert.equal(d.w.streamWorkBudget.state.budgetMs,3);
 d.w.scannedProps={update(){clock+=2;}};
 const before=d.built;updateWorld(d.w,new THREE.Vector3());
 assert(d.built>before,'near terrain must advance at the pressure floor after 2 ms of mandatory work');
 assert(d.w.streamWorkBudget.state.elapsedMs<=3,'progress does not increase the shared budget');
 const moving=fixture();moving.w.pendingChunks=[{key:'2,0',x:2,z:0,distance:-1},{key:'1,0',x:1,z:0,distance:1}];
 updateWorld(moving.w,new THREE.Vector3(31,0,0));
 assert(moving.w.chunks.has('1,0'),'job selection refreshes immediate ground priority before crossing the next cell');
 assert(!moving.w.chunks.has('2,0'),'stale lookahead cannot win over the approaching tile');
 // Simulate a busy arrival: campus, near tile and far mesh finish together.
 const busy=fixture(),oldFar=group(),far=group(),site=group();
 const plan={id:'observatory',x:0,z:0,c:1,s:0,width:5,depth:5};
 busy.w.scene.add(oldFar);
 Object.assign(busy.w,{farCell:'current',farTerrain:oldFar,roadSamples:new Float32Array(4),
  roadRange:new THREE.Vector2(),roadLookup:{needsUpdate:false},
  farJob:{task:{next:()=>({done:true,value:{key:'current',group:far,samples:new Float32Array(4),oz:50}})}},
  authoredRenderer:{},authored:()=>({near:()=>[plan]}),
  authoredSitePreparation:{plan,ready:true,instance:{group:site}},
  updateAuthoredSites(position,claim){updateAuthoredSites(this,position,claim);}});
 const tick=()=>{updateWorld(busy.w,new THREE.Vector3());clock+=17;};
 tick();
 assert.equal(busy.w.streamWorkBudget.state.publicationCount,1);
 assert.equal(busy.w.streamWorkBudget.state.lastPublication,'authored-site');
 assert.equal(site.parent,busy.w.scene);
 assert.equal(far.parent,null);assert.equal(oldFar.parent,busy.w.scene);
 assert.equal(busy.w.roadLookup.needsUpdate,false);
 assert.equal(busy.w.chunks.size,1);
 assert.equal(busy.built,1,'a completed but deferred tile is not rebuilt');
 tick();
 assert.equal(busy.w.streamWorkBudget.state.lastPublication,'far-terrain');
 assert.equal(far.parent,busy.w.scene);assert.equal(oldFar.parent,null);
 assert.equal(busy.w.roadLookup.needsUpdate,true);
 assert.equal(busy.w.chunks.size,1);
 tick();
 assert.equal(busy.w.streamWorkBudget.state.lastPublication,'near-chunk');
 assert.equal(busy.w.chunks.size,2);
 assert.equal(busy.built,1,'the same staged tile is published on its own frame');
 assert.equal(busy.w.streamWorkBudget.state.deferredPublications,3);
 const lost=fixture(),obsolete=group();
 lost.w.farCell='new';
 lost.w.farJob={ready:{key:'old',group:obsolete}};
 let obsoleteReleased=0;
 const release=lost.w.release;
 lost.w.release=value=>{if(value.group===obsolete)obsoleteReleased++;release(value);};
 updateWorld(lost.w,new THREE.Vector3());
 assert.equal(obsoleteReleased,1,'an obsolete staged mesh is released rather than revealed');
 assert.equal(lost.w.farJob,null);
 assert.equal(lost.w.streamWorkBudget.state.lastPublication,'near-chunk','stale geometry does not consume the slot');

 const withProp=fixture();
 withProp.w.scannedProps={update(_anchor,_viewer,{claimPublication}){
  assert.equal(claimPublication('scanned-props'),true);
 }};
 updateWorld(withProp.w,new THREE.Vector3());
 assert.equal(withProp.w.chunks.size,1,'a scanned-prop batch and a fresh terrain tile cannot upload together');
 assert.equal(withProp.w.streamWorkBudget.state.lastPublication,'scanned-props');
 console.log('PASS: at most one major scenery publication per driving frame; eventual admission, cleanup, preload and deadline behavior preserved.');
}finally{performance.now=originalNow;}
