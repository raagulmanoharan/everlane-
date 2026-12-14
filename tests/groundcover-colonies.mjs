import assert from 'node:assert/strict';
import * as THREE from 'three';
import {grassSource} from './ez-grass-source.mjs';
import {shapeEZGrass} from '../src/ez-grass.js';
import {createGroundcoverBlades,GROUND_DETAIL} from '../src/groundcover-detail.js';
import {buildGrassCover,GRASS_CAPACITY} from '../src/grass-cover.js';

// Fuller silhouettes are achieved by distributing the existing geometry budget,
// never by silently raising roots, pools or the distant draw/triangle budget.
const source=grassSource(),standin=shapeEZGrass(source);
assert.equal(standin.index.count/3,12);
assert.equal(standin.attributes.grassRibbonId.array.byteLength,96,'ribbon variation uses one tiny shared attribute, not per-instance storage');
assert.deepEqual([...new Set(standin.attributes.grassRibbonId.array)],[0,1,2,3,4,5]);
// Every photographic cell must survive intact. An authored triangular crown
// used to discard 23.5% of its UV domain and clip strands into straight cutouts.
for(let ribbon=0;ribbon<6;ribbon++){
 const corners=Array.from({length:4},(_,i)=>[standin.attributes.uv.getX(ribbon*4+i),standin.attributes.uv.getY(ribbon*4+i)]);
 assert.deepEqual(corners,[[0,1],[1,1],[0,0],[1,0]]);
 let uvArea=0;for(let i=ribbon*6;i<ribbon*6+6;i+=3){const a=standin.index.getX(i),b=standin.index.getX(i+1),c=standin.index.getX(i+2),uv=standin.attributes.uv;uvArea+=Math.abs((uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-(uv.getY(b)-uv.getY(a))*(uv.getX(c)-uv.getX(a)))*.5;}
 assert.equal(uvArea,1,'each alpha silhouette must retain the complete atlas cell');
}
assert.equal(GRASS_CAPACITY,6400);
const forms=[0,1,2].map(createGroundcoverBlades),tris=forms.map(g=>g.index.count/3);
assert.deepEqual(tris,[42,42,45]);
assert(tris.reduce((a,b)=>a+b)*GROUND_DETAIL.capacity<286720);
const sedge=forms[1].attributes.position;
for(let blade=0;blade<6;blade++){
 const i=blade*9;
 const midY=Math.max(...[2,4,6].map(k=>(sedge.getY(i+k)+sedge.getY(i+k+1))*.5));
 assert(midY>sedge.getY(i+8),'upper sedge fold must droop toward its tip, not remain a straight pole');
 const rootX=(sedge.getX(i)+sedge.getX(i+1))*.5,rootZ=(sedge.getZ(i)+sedge.getZ(i+1))*.5;
 assert(Math.hypot(sedge.getX(i+8)-rootX,sedge.getZ(i+8)-rootZ)>.15,'arching sedge must spread out from its root');
 assert(Math.abs((sedge.getY(i)+sedge.getY(i+1))*.5)<1e-8,'root center stays grounded');
}
for(const g of forms){
 assert(g.attributes.grassSnowNormal,'physical snowfall normals must be retained separately');
 assert.notDeepEqual(g.attributes.grassSnowNormal.array,g.attributes.normal.array,'rounded sky lighting must not decide snow deposition');
 const actual=g.clone();actual.computeVertexNormals();
 const geometric=actual.attributes.normal,physical=g.attributes.grassSnowNormal;
 for(let i=0;i<physical.count;i++){
  const dot=geometric.getX(i)*physical.getX(i)+geometric.getY(i)*physical.getY(i)+geometric.getZ(i)*physical.getZ(i);
  assert(dot>.965,'smooth arc normals must remain aligned to their faceted surface, including short basal leaves');
 }
 actual.dispose();
}
const terrain=new THREE.PlaneGeometry(64,64,16,16);terrain.rotateX(-Math.PI/2);
const material=new THREE.MeshBasicMaterial(),matrix=new THREE.Matrix4();
function cover(cemetery){
 const world={size:64,seed:73,matrix,boundary:()=>({offset:()=>0}),authored:()=>({near:()=>cemetery?[{id:'sad_hill',x:0,z:0}]:[]}),
  roadCenter:()=>-100,roadHalfWidth:()=>5,ruralFieldAt:()=>null,forestAt:()=>.25,discoveryExcludes:()=>false,neighborhoodLaneAt:()=>0,
  waterAt:()=>false,liminalExcludes:()=>false,branchExcludes:()=>false,nearbyLotsAt:()=>[],siteAt:()=>({active:false}),
  acquireGrass:n=>new THREE.InstancedMesh(standin,material,n),recycleGrass:()=>{}};
 const job=buildGrassCover(world,terrain,0,0);let next;do{next=job.next();}while(!next.done);return next.value;
}
const ordinary=cover(false),cemetery=cover(true),repeat=cover(true);
assert.equal(cemetery.count,ordinary.count);
assert.deepEqual(cemetery.instanceMatrix.array,repeat.instanceMatrix.array);
for(let i=0;i<cemetery.count;i++){
 const a=ordinary.instanceMatrix.array,b=cemetery.instanceMatrix.array,j=i*16;
 assert.deepEqual([...a.slice(j+12,j+15)],[...b.slice(j+12,j+15)],'fuller grave cover must not move roots or alter clearances');
 const widthRatio=Math.hypot(...b.slice(j,j+3))/Math.hypot(...a.slice(j,j+3));
 assert(widthRatio>=.819999&&widthRatio<=1.040001,'grave roots retain connected basal footprints instead of isolated half-scale prints');
}
console.log({passed:true,baseTrianglesPerRoot:12,baseRoots:GRASS_CAPACITY,nearFormTriangles:tris,maxNearTriangles:tris.reduce((a,b)=>a+b)*GROUND_DETAIL.capacity,unchangedCemeteryRoots:cemetery.count});
for(const m of [ordinary,cemetery,repeat])m.dispose();for(const g of forms)g.dispose();standin.dispose();source.dispose();terrain.dispose();material.dispose();
