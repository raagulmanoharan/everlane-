// Numeric contacts for the actual Keeper template and its current county shore.
// This is geometry evidence, not a substitute for a visible contact screenshot.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {readAtlas} from './world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {createBasinWaterGeometry} from '../src/water-material.js';

const directory='artifacts/fidelity-execution-2026-11-04';
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
for(const name of ['stoneTexture','asphaltTexture','gravelTexture','rockTexture','sadStoneNormal','sadStoneRoughness','sadWoodColor','sadWoodNormal','sadWoodRoughness','botanicalSoilTexture','botanicalSoilNormal'])world[name]=texture;
world.surfaceUniforms={surfaceWetness:{value:.86},surfaceSnow:{value:0}};
const renderer=createAuthoredDiscoveryRenderer(world),plan=world.authored().plan('keeper_pier'),template=renderer.prepareKeeper().root;
const wl=plan.waterLayout,material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),meshes=new Map(),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
const water=new THREE.Mesh(createBasinWaterGeometry(wl.basin.rx,wl.basin.rz),material),basin=sitePoint(plan,wl.basin.x,wl.basin.z);
water.position.set(basin.x,plan.y+wl.level,basin.z);water.rotation.y=plan.angle;water.updateMatrixWorld(true);
function terrainHeight(x,z){
 const ox=Math.round(x/64)*64,oz=Math.round(z/64)*64,key=ox+','+oz;
 let mesh=meshes.get(key);
 if(!mesh){mesh=new THREE.Mesh(world.terrainGeometry(ox,oz,64,16),material);mesh.position.set(ox,0,oz);mesh.updateMatrixWorld(true);meshes.set(key,mesh);}
 ray.set(new THREE.Vector3(x,2000,z),down);const hit=ray.intersectObject(mesh)[0];assert(hit,'actual near terrain covers the shoreline sample');return hit.point.y;
}
const report={passed:false,site:'keeper_pier',countyRoadHash:county.manifest.sha256,method:'Actual final cached Keeper vertex positions, its physical collider metadata, actual production basin-water geometry and 4 m near-terrain meshes. Textures are inert 1 px data only for CPU material construction; height/geometry code is unchanged.',limitations:'No GPU timing or visual pass. Shore points are intersections on the real terrain triangle mesh, not an assertion that the analytic terrain and its interpolation are identical.',piers:[],shore:[],deck:[]};
try{
 const localVertex=new THREE.Vector3(),matrix=new THREE.Matrix4();
 const vertices=[];
 for(const child of template.children){
  if(!child.isMesh||child.isInstancedMesh)continue;
  child.updateMatrix();const p=child.geometry.attributes.position;
  for(let i=0;i<p.count;i++){localVertex.fromBufferAttribute(p,i).applyMatrix4(child.matrix);vertices.push(localVertex.clone());}
 }
 for(const pier of wl.piers){
  const collider=template.userData.authoredColliders.find(c=>Math.abs(c.center[0]-pier.x)<1e-6&&Math.abs(c.center[2]-pier.z)<1e-6&&Math.abs(c.halfExtents[0]-pier.width/2)<1e-6);
  assert(collider,'actual pier collision exists');
  const topVertices=vertices.filter(v=>Math.abs(v.x-pier.x)<=pier.width/2+.001&&Math.abs(v.z-pier.z)<=pier.depth/2+.001&&Math.abs(v.y-pier.top)<.005);
  assert(topVertices.length>=4,'actual rendered deck has the declared top');
  const renderTop=topVertices.reduce((n,v)=>n+v.y,0)/topVertices.length,physicalTop=collider.center[1]+collider.halfExtents[1],gap=Math.abs(renderTop-physicalTop);
  assert(gap<=.05);report.deck.push({renderTop,physicalTop,gap,topVertexSamples:topVertices.length});
  for(let z=pier.z-pier.depth/2+3;z<pier.z+pier.depth/2;z+=9)for(const side of [-1,1]){
   const x=pier.x+side*2.8,points=vertices.filter(v=>Math.abs(v.x-x)<.71&&Math.abs(v.z-z)<.71&&v.y<pier.bottom+.10);
   assert(points.length>=10,'actual support cylinder vertices are present');
   const bottom=Math.min(...points.map(v=>v.y)),top=Math.max(...points.map(v=>v.y)),gap=Math.max(0,bottom-wl.level,wl.level-top),q=sitePoint(plan,x,z),terrainY=world.groundHeightAt(q.x,q.z)-plan.y;
   assert(gap<=.05,'support vertical extent spans the water level');assert(bottom<=terrainY+.05,'support enters the actual visible terrain');
   report.piers.push({x,z,bottom,top,waterLevel:wl.level,gap,terrainY,terrainContext:terrainY<wl.level?'submerged basin span':'landward shore or lighthouse island',terrainPenetration:terrainY-bottom,vertexSamples:points.length});
  }
 }
 const level=plan.y+wl.level;
 for(const x of [-50,-30,-10,10,30,50]){
  let lo=-30,hi=10;
  const height=z=>{const q=sitePoint(plan,x,z);return terrainHeight(q.x,q.z);};
  assert(height(lo)>level&&height(hi)<level,'shore profile crosses water level');
  for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(height(mid)>level)lo=mid;else hi=mid;}
  const z=(lo+hi)/2,q=sitePoint(plan,x,z),landY=terrainHeight(q.x,q.z);
  ray.set(new THREE.Vector3(q.x,level+2,q.z),down);const waterHit=ray.intersectObject(water)[0];assert(waterHit,'actual basin mesh extends through the bank contact');
  const gap=Math.abs(landY-waterHit.point.y);assert(gap<=.05,'rendered shore and water meet within 5 cm');
  report.shore.push({local:[x,z],world:[q.x,landY,q.z],waterY:waterHit.point.y,gap,analyticTerrainY:world.groundHeightAt(q.x,q.z)});
 }
 report.maximumGap=Math.max(...[...report.deck,...report.piers,...report.shore].map(p=>p.gap));report.terrainMeshes=meshes.size;
 report.supportContexts={submerged:report.piers.filter(p=>p.terrainContext==='submerged basin span').length,shoreOrIsland:report.piers.filter(p=>p.terrainContext!=='submerged basin span').length,meaning:'terrainY is the actual 4 m visible-terrain interpolation, not the vehicle deck envelope. Only submerged-span samples establish seabed penetration; the shore/island supports enter dry or partly exposed foundations.'};
 report.sources=['src/world.js','src/keeper-pier-details.js','src/authored-discovery-scenes.js','src/water-material.js','src/county-atlas.js','src/authored-sites.js'].map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}));
 report.passed=true;fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(directory+'/agent-10-keeper-contacts.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,pierSamples:report.piers.length,shoreSamples:report.shore.length,deckSamples:report.deck.length,maximumGap:report.maximumGap,terrainMeshes:meshes.size}));
}finally{for(const mesh of meshes.values())mesh.geometry.dispose();water.geometry.dispose();material.dispose();renderer.dispose();texture.dispose();}
