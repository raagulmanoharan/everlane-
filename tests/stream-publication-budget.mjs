import assert from 'node:assert/strict';
import * as THREE from 'three';
import {updateWorld} from '../src/world-streaming.js';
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
 const a=fixture();
 for(let frame=0;frame<3;frame++){updateWorld(a.w,new THREE.Vector3());assert.equal(a.built,frame+1);assert.equal(a.w.chunks.size,frame+2);clock+=17;}
 assert.equal(a.w.streamRevision,3);assert.equal(a.w.scene.children.length,4);
 const b=fixture();b.w.preloading=true;updateWorld(b.w,new THREE.Vector3());assert.equal(b.built,3,'preload still fills all ready terrain in one pass');
 const c=fixture();c.w.scannedProps={update(){clock+=9;}};updateWorld(c.w,new THREE.Vector3());
 assert.equal(c.built,0,'early maintenance must count toward the shared deadline');assert.equal(c.maintenance,1,'expiry cannot skip visibility/uniform updates');
 console.log('PASS: one complete chunk publication per driving frame, unchanged preload, mandatory work inside the common deadline.');
}finally{performance.now=originalNow;}
