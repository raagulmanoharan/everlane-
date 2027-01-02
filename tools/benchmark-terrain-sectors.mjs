// Geometry and CPU checks only. No browser, GPU or frame-rate estimate.
// Spin across a fixed height field to exercise shallow and glancing views.
import * as THREE from 'three';
import {terrainSectors} from '../src/terrain-sectors.js';
import {finishBuild} from '../src/cooperative.js';
import {createWorldBoundary} from '../src/world-boundary.js';

const world=createWorldBoundary(42);
const camera=new THREE.PerspectiveCamera(70,16/9,.045,48000);
const frustum=new THREE.Frustum(),clip=new THREE.Matrix4();
const material=new THREE.MeshBasicMaterial();
const results=[];
for(const [width,n,error,seam] of [[8192,256,.35,8],[24576,192,1.35,8],[65536,256,4,16]]){
 const grid=new THREE.PlaneGeometry(width,width,n,n);
 grid.rotateX(-Math.PI/2);
 const p=grid.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,world.heightAt(p.getX(i),p.getZ(i)));
 const {group,updateBounds}=terrainSectors(grid,material,{error,seam});
 finishBuild(updateBounds());
 group.updateMatrixWorld();
 let base=0,adaptive=0,final=0;
 const times=[];
 for(let i=-240;i<1200;i++){
  camera.position.set(600*Math.sin(i*.02),150+200*Math.cos(i*.03),800*Math.cos(i*.012));
  camera.rotation.set(-.03+Math.sin(i*.03)*.2,i*.019,0,'YXZ');
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const visible=group.children.filter(o=>frustum.intersectsObject(o));
  const start=performance.now();
  for(const mesh of visible){
   const geometry=mesh.geometry;
   if(i>=0){
    base+=n*n*2/group.children.length;
    adaptive+=geometry.drawRange.count/3;
   }
   mesh.onBeforeRender(null,null,camera);
   if(i>=0)final+=geometry.drawRange.count/3;
   mesh.onAfterRender();
  }
  if(i>=0)times.push(performance.now()-start);
 }
 times.sort((a,b)=>a-b);
 results.push({width,n,error,seam,base,adaptive,final,msP50:times[600],msP95:times[1139]});
 grid.dispose();
}
material.dispose();
console.table(results);
