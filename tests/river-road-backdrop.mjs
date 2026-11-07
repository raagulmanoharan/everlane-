import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {conformRiverRoadBackdrop} from '../src/river-road-recognition.js';

const atlas=readAtlas(),road=atlas.roads.get(atlas.manifest.riverOfHills.roadId);
const world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64});world.authored().all();
const ray=new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,-1,0)),vertices=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],hit=new THREE.Vector3(),results=[];
for(const fraction of [.43,.90]){
 const k=(road.start+Math.round((road.count-1)*fraction))*8,x=atlas.points[k],z=atlas.points[k+2];
 const ox=Math.floor(Math.floor((x+32)/64)/4)*256,oz=Math.floor(Math.floor((z+32)/64)/4)*256;
 const geometry=new THREE.PlaneGeometry(2048,2048,128,128);geometry.rotateX(-Math.PI/2);
 const p=geometry.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,world.heightAt(ox+p.getX(i),oz+p.getZ(i))-.04);
 const before=geometry.clone();
 const started=performance.now();let yields=0;for(const ignored of conformRiverRoadBackdrop(geometry,{atlas,ox,oz,size:2048,segments:128}))yields++;
 const buildMs=performance.now()-started;
 let maxLowering=0,changed=0;
 for(let i=0;i<p.count;i++){const d=before.attributes.position.getY(i)-p.getY(i);assert(d>=0,'Do not raise unrelated terrain');maxLowering=Math.max(maxLowering,d);if(d>0)changed++;}
 assert(changed<500&&maxLowering<2,'Only the narrow road intersection may change the coarse backdrop');
 const height=(g,x,z)=>{
  const ix=Math.floor((x-ox+1024)/16),iz=Math.floor((z-oz+1024)/16);
  if(ix<0||iz<0||ix>=128||iz>=128)return null;
  const base=(iz*128+ix)*6;ray.origin.set(x-ox,1000,z-oz);
  for(let t=0;t<2;t++){
   for(let j=0;j<3;j++)vertices[j].fromBufferAttribute(g.attributes.position,g.index.getX(base+t*3+j));
   if(ray.intersectTriangle(...vertices,false,hit))return hit.y;
  }
  throw Error('Backdrop ray missed its indexed triangle');
 };
 let probes=0,oldIntrusions=0,remaining=0,maxError=0;
 for(let i=road.start;i<road.start+road.count-1;i++)for(const t of [0,.5])for(const offset of [-road.width/2,0,road.width/2]){
  const k=i*8,lerp=c=>atlas.points[k+c]*(1-t)+atlas.points[k+8+c]*t;
  const x=lerp(0)+lerp(5)*offset,z=lerp(2)-lerp(4)*offset,target=lerp(1)+.025;
  const a=height(before,x,z),b=height(geometry,x,z);if(a===null)continue;
  probes++;if(a>target)oldIntrusions++;maxError=Math.max(maxError,b-target);if(b>target+.00005)remaining++;
 }
 assert(oldIntrusions>0,'Exercise the actual coarse-terrain road occlusion');
 assert.equal(remaining,0,'The distant terrain must not cover the road/shoulder between sampled stations');
 results.push({fraction,probes,oldIntrusions,remaining,maxError,changed,maxLowering,buildMs,yields});geometry.dispose();before.dispose();
}
fs.mkdirSync('artifacts/hill-visibility',{recursive:true});fs.writeFileSync('artifacts/hill-visibility/backdrop.json',JSON.stringify({passed:true,results},null,2));console.log({passed:true,results});
