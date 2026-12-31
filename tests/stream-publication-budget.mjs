import assert from 'node:assert/strict';
import * as THREE from 'three';
import {updateWorld,prepareWhileGpuBusy,prioritizeGroundedTiles} from '../src/world-streaming.js';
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
 const sideStreet=prioritizeGroundedTiles([{x:4,z:0,distance:1},{x:0,z:3,distance:8}],new THREE.Vector3(1,0,8));
 assert.equal(sideStreet[0].z,3,'a tile edge 152 m away outranks a more distant lookahead target');
 // A blocked display refresh is an opportunity to stage one private tile.
 const blocked=fixture(),w=blocked.w;
 prepareWhileGpuBusy(w);assert.equal(blocked.built,0,'desktop unchanged');
 w.mobile=true;
 const originalBuild=w.buildChunk;
 w.buildChunk=function*(x,z){for(let i=0;i<4;i++){clock++;yield;}return yield* originalBuild(x,z);};
 const initialTime=clock;
 prepareWhileGpuBusy(w);assert.equal(clock-initialTime,2,'preparation stops at the slice limit');
 assert.equal(blocked.built,0);
 for(let i=0;i<12;i++)prepareWhileGpuBusy(w);
 assert.equal(blocked.built,1);assert(w.chunkJob.ready);
 assert.equal(w.scene.children.length,1);assert.equal(w.streamRevision,0);
 updateWorld(w,new THREE.Vector3());
 assert.equal(w.chunks.size,2);assert.equal(w.streamRevision,1);
 assert.equal(blocked.built,1,'a private tile publishes exactly once');
 const stale=fixture().w;stale.mobile=true;prepareWhileGpuBusy(stale);
 stale.targetKeys.delete('1,0');
 updateWorld(stale,new THREE.Vector3());
 assert(!stale.chunks.has('1,0'),'a staged result cannot publish after its window changes');
 const town=fixture().w;
 town.mobile=true;town.radius=0;town.treeCache=new Map();town.buildingCache=new Map();
 town.updateDistant=()=>{};town.prioritizeJourney=q=>q;
 const hereInTown=new THREE.Vector3(-8192,0,-21376),old=town.chunks.get('0,0');
 old.group.position.copy(hereInTown);
 town.chunks=new Map([['-128,-334',old]]);town.refreshHill=true;
 town.scannedProps={update(){clock+=8;}};
 updateWorld(town,hereInTown);
 assert(old.refreshHill);assert.equal(town.chunks.get('-128,-334'),old);
 assert(old.group.parent,'late district delivery must preserve the live street');
 town.scannedProps=null;updateWorld(town,hereInTown);
 assert.equal(town.chunks.size,1);assert(!old.group.parent);
 assert(town.chunks.get('-128,-334').group.parent,'the replacement must be published atomically');
 const rotating=fixture().w;rotating.mobile=true;
 for(const x of [-1,-2,-3]){
   const g=group();g.position.x=64*x;rotating.scene.add(g);rotating.chunks.set(x+',0',{group:g});
 }
 for(let i=3;i>=1;i--){
   updateWorld(rotating,new THREE.Vector3());
   assert.equal(rotating.chunks.size,4,'one arrival retires one obsolete tile');
   assert(!rotating.chunks.has(-i+',0'),'farthest unseen ground retires first');
   assert(rotating.chunks.has('0,0'));
 }
 assert.deepEqual(new Set(rotating.chunks.keys()),rotating.targetKeys);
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
 // Reusing a sorted queue is safe only until the car moves or the queue changes.
 const parked=fixture().w,here=new THREE.Vector3();
 const tile=(x,z)=>({key:x+','+z,x,z,distance:0});
 parked.pendingChunks=[tile(-1,0),tile(1,0),tile(0,-1)];
 parked.targetKeys=new Set(['0,0','0,-1','-1,0','1,0','2,0']);
 updateWorld(parked,here);
 assert(parked.chunks.has('0,-1'),'initial ties use the deterministic row order');
 here.x=29;
 updateWorld(parked,here);
 assert(parked.chunks.has('1,0')&&!parked.chunks.has('-1,0'),'re-rank the remaining tiles inside the same cell');
 parked.pendingChunks=[tile(2,0),tile(-1,0)];parked.streamCursor=0;
 updateWorld(parked,here);
 assert(parked.chunks.has('-1,0')&&!parked.chunks.has('2,0'),'a replacement queue cannot reuse the previous ranking');
 console.log('PASS: one complete chunk publication per driving frame, unchanged preload, mandatory work inside the common deadline.');
}finally{performance.now=originalNow;}

const row=[{x:0,z:1,distance:0},{x:2,z:0,distance:4},{x:1,z:0,distance:1},{x:0,z:0,distance:7}];
const ranked=prioritizeGroundedTiles(row,new THREE.Vector3(),64,new Map(),{x:1,z:0});
assert.deepEqual(ranked.map(t=>[t.x,t.z]),[[0,0],[1,0],[2,0],[0,1]]);
const ready=fixture().w;
prepareWhileGpuBusy(ready,{desktop:true,slice:1});
assert(ready.chunkJob.ready);
ready.scannedProps={update(){clock+=8;}};
const savedNow=performance.now;
try{
 performance.now=()=>clock;
 updateWorld(ready,new THREE.Vector3());
 assert.equal(ready.chunks.size,2,'one completed tile can publish even if other work used the generator budget');
}finally{performance.now=savedNow;}
