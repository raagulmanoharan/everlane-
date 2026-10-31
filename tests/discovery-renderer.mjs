import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDiscoveryRenderer,discoverySolids} from '../src/discovery-renderer.js';
import {posterGeometry} from '../src/discovery-atlas.js';
const world={stoneTexture:new THREE.Texture(),discoveryArt:new THREE.MeshStandardMaterial(),surfaceUniforms:{surfaceSnow:{value:0}}};
const kit=createDiscoveryRenderer(world);let maxTriangles=0,maxBatches=0;
for(const [kind,index]of [['survey_rest',1],['late_table',11],['return_box',21]]){
 const e={id:kind,kind,family:'test',posterIndex:index,x:64,y:10,z:192,rotation:Math.PI/2,hostId:'test-host'};
 const group=new THREE.Group();group.userData.ownedGeometries=[];kit.populate(group,[e],64,192);assert.equal(group.children.length,1);assert.equal(group.userData.discoveries[0].id,kind);
 const root=group.children[0];assert.deepEqual(root.position.toArray(),[0,10,0]);assert.equal(root.rotation.y,Math.PI/2);
 let tris=0;for(const g of root.userData.ownedGeometries){assert([...g.attributes.position.array].every(Number.isFinite));assert(g.index&&g.attributes.normal&&g.attributes.uv);g.computeBoundingBox();assert(g.boundingBox.min.y>=(kind==='survey_rest'?-.061:-.001));assert(g.boundingBox.max.y<1.65);tris+=g.index.count/3;g.dispose();}
 maxTriangles=Math.max(maxTriangles,tris);maxBatches=Math.max(maxBatches,root.children.length);assert(tris<1800);assert(root.children.length<=8);
 const solids=discoverySolids(e);assert(solids.length>0);for(const s of solids){assert(s.y>=10);assert(s.halfExtents.every(n=>n>0));assert.equal(s.rotationY,e.rotation);}
 const wrong=new THREE.Group();kit.populate(wrong,[e],0,192);assert.equal(wrong.children.length,0,'one owner chunk only');
}
for(let tile=0;tile<24;tile++){const g=posterGeometry(2,1,tile),u=g.attributes.uv,col=tile%4,row=Math.floor(tile/4);for(let i=0;i<u.count;i++){assert(u.getX(i)>col/4&&u.getX(i)<(col+1)/4);assert(u.getY(i)>1-(row+1)/6&&u.getY(i)<1-row/6);}g.dispose();}
kit.dispose();world.stoneTexture.dispose();world.discoveryArt.dispose();console.log(JSON.stringify({passed:true,maxTriangles,maxBatches,atlasTiles:24}));

const sloped=discoverySolids({id:'slope',kind:'survey_rest',x:0,y:10,z:0,rotation:0},(x,z)=>10+x*.2+z*.1);assert(Math.abs(sloped[0].y-(10-.48*.2-.06+.70))<1e-9);assert(Math.abs(sloped[1].y-(10+.48*.2+.1*.1-.06+.46))<1e-9);console.log('survey stakes and colliders independently follow their ground samples');
