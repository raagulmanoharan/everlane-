import * as THREE from 'three';
import {readAtlas} from './world/read-atlas.mjs';
import {buildAuthoredApproaches} from '../src/authored-approaches.js';
import {avenueAt} from '../src/crosstown.js';
const atlas=readAtlas();
const names=['asphalt','concrete','verge','metal','paint','centerPaint','reflector','branch','gravel','dirt','terminal'];
const materials=Object.fromEntries(names.map(n=>[n,new THREE.MeshStandardMaterial({name:n})]));
const world={county:atlas,size:64,seed:atlas.manifest.seedNumber,
 pavements:{asphalt:materials.asphalt,concrete:materials.concrete},vergeMaterial:materials.verge,roadsideMetal:materials.metal,guardrailMaterial:materials.metal,
 paintMaterial:materials.paint,centerPaintMaterial:materials.centerPaint,roadsideReflector:materials.reflector,branchMaterial:materials.branch,roadMaterial:materials.asphalt,
 journeyGravel:materials.gravel,journeyDirt:materials.dirt,terminalRoadMaterial:materials.terminal,authored:()=>({near:()=>[],underpassAt:()=>null}),
 roadCenter:z=>atlas.trunkAt(z).x,roadHalfWidth:z=>atlas.trunkAt(z).halfWidth,roadHeight:z=>atlas.trunkAt(z).y,
 highwayActive:z=>z>=atlas.manifest.trunk.minZ&&z<=atlas.manifest.trunk.maxZ,
 groundHeightAt:(x,z)=>atlas.grade(x,z,atlas.terrainAt(x,z))};
const tiles=new Set(),meshes=[];
for(let s=0;s<=1000;s+=2){
 const p=avenueAt(atlas,s);
 for(const d of [-12,0,12])tiles.add([Math.round(p.x/64)*64,Math.round((p.z+d)/64)*64].join(','));
}
for(const key of tiles){
 const [x,z]=key.split(',').map(Number),g=new THREE.Group();
 g.userData.ownedGeometries=[];
 for(const _ of buildAuthoredApproaches(world,g,x,z)){}
 g.position.set(x,0,z);g.updateMatrixWorld();
 g.traverse(m=>{if(m.isMesh&&[materials.branch,materials.centerPaint].includes(m.material))meshes.push(m);});
}
let missingPavement=0,missingStripe=0,buried=0,samples=0;
const gaps=[],ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,6);
for(let k=1;k<4000;k++){
 const s=k/4,p=avenueAt(atlas,s);
 if(atlas.manifest.crosstown.centres.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<17))continue;
 for(const d of [-.16,.16]){
  samples++;ray.ray.origin.set(p.x+d*p.tz,p.y+3,p.z-d*p.tx);
  const hits=ray.intersectObjects(meshes,false);
  const road=hits.find(h=>h.object.material===materials.branch),stripe=hits.find(h=>h.object.material===materials.centerPaint);
  if(!road)missingPavement++;
  if(!stripe)missingStripe++;
  if(road&&stripe){
   const gap=stripe.point.y-road.point.y;gaps.push(gap);
   if(gap<.001)buried++;
  }
 }
}
if(!gaps.length)throw Error('No paired road and paint intersections');
const result={tiles:tiles.size,samples,missingPavement,missingStripe,buried,minPaintGapMm:Math.round(1000*Math.min(...gaps)),maxPaintGapMm:Math.round(1000*Math.max(...gaps))};
console.log(JSON.stringify(result,null,2));
if(process.argv.includes('--check')&&(missingPavement||missingStripe||buried||Math.max(...gaps)>.008))process.exitCode=1;
