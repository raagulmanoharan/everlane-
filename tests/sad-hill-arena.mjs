import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {sadHillArenaSurfaces,clipSadHillRoadVisual} from '../src/sad-hill-arena.js';
import {World} from '../src/world.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {roadCells} from '../src/destination-road-network.js';
import {sitePoint} from '../src/authored-sites.js';

// The insert must own its surface at grazing angles without lifting the
// historic arena or painting a complete soil disc over its flagstones.
const {stone,soil}=sadHillArenaSurfaces(),material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const meshes=[new THREE.Mesh(stone,material),new THREE.Mesh(soil,material)];
for(const mesh of meshes)mesh.updateMatrixWorld(true);
try{
 const projectedArea=geometry=>{
  const p=geometry.attributes.position,index=geometry.index.array;let total=0;
  for(let i=0;i<index.length;i+=3){const [a,b,c]=[index[i],index[i+1],index[i+2]];total+=Math.abs((p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a)))/2;}
  return total;
 };
 const area={stone:projectedArea(stone),soil:projectedArea(soil)};
 assert(area.stone>450&&area.soil>80,'missing stones and true soil joints both remain substantial');
 assert(area.stone+area.soil>710&&area.stone+area.soil<750,'arena retains its original approximately 30 m footprint');
 let probes=0,stoneSamples=0,soilSamples=0,overlaps=0,maxSupportGap=0;
 const ray=new THREE.Raycaster(),origin=new THREE.Vector3(),down=new THREE.Vector3(0,-1,0);
 for(let x=-14.2;x<14.2;x+=.73)for(let z=-14.2;z<14.2;z+=.71){
  if(Math.hypot(x,z)>14.2)continue;
  ray.set(origin.set(x,1,z),down);const rock=ray.intersectObject(meshes[0])[0],earth=ray.intersectObject(meshes[1])[0];
  assert(rock||earth,'no accidental hole in the arena insert');
  if(rock&&earth)overlaps++;
  if(rock)stoneSamples++;else soilSamples++;
  const top=(rock||earth).point.y,support=Math.abs(x)<=3.6?.055:0;
  maxSupportGap=Math.max(maxSupportGap,Math.abs(top-support));probes++;
 }
 assert.equal(overlaps,0,'soil polygons must not overlap stone faces');
 assert(stoneSamples>500&&soilSamples>100);
 assert(maxSupportGap<.05,'insert stays within 5 cm of the unchanged physical surface');
 for(const geometry of [stone,soil]){
  const p=geometry.attributes.position;for(let i=0;i<p.count;i++)assert(Math.hypot(p.getX(i),p.getZ(i))<15.6,'no enlarged emblem or new arena radius');
  for(const a of Object.values(geometry.attributes))for(const value of a.array)assert(Number.isFinite(value));
 }
 const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64}),plan=world.authored().plan('sad_hill');
 let rootProbes=0,minimumTerrainClearance=Infinity;
 for(let x=-15.5;x<15.5;x+=.43)for(let z=-15.5;z<15.5;z+=.47){
  if(Math.hypot(x,z)>15.5)continue;ray.set(origin.set(x,1,z),down);const rock=ray.intersectObject(meshes[0])[0];if(!rock)continue;
  const q=sitePoint(plan,x,z),ground=world.groundHeightAt(q.x,q.z)-plan.y;
  assert(world.authored().groundcoverExcludes(q.x,q.z,.15),'large generic grass cannot root on remaining stone faces');
  minimumTerrainClearance=Math.min(minimumTerrainClearance,rock.point.y-ground);rootProbes++;
 }
 assert(minimumTerrainClearance>0,'current county terrain does not bury the arena stones');
 const cells=roadCells(plan).filter(c=>Math.hypot(c.center.x-plan.x,c.center.z-plan.z)<24);
 const before=JSON.stringify(cells),visual=[];
 for(const cell of cells){
  const faces=clipSadHillRoadVisual(world,cell,cell.pavement||[cell.points]);
  assert.equal(clipSadHillRoadVisual(world,cell,cell.pavement||[cell.points]),faces,'visual clipping is cached per immutable road cell');
  for(const face of faces)for(const [x,y,z] of face){const dx=x-plan.x,dz=z-plan.z;visual.push(dx*plan.c-dz*plan.s,y-plan.y,dx*plan.s+dz*plan.c);}
 }
 assert.equal(JSON.stringify(cells),before,'physical road cells and their collision pavement remain unchanged');
 const roadGeometry=new THREE.BufferGeometry();roadGeometry.setAttribute('position',new THREE.Float32BufferAttribute(visual,3));
 const roadMesh=new THREE.Mesh(roadGeometry,material);roadMesh.updateMatrixWorld(true);
 let roadProbes=0;
 for(let x=-11.6;x<11.7;x+=1.1)for(let z=-11.4;z<11.5;z+=1.1){
  if(Math.hypot(x,z)>12.8)continue;ray.set(origin.set(x,1,z),down);
  assert.equal(ray.intersectObject(roadMesh).length,0,'neither campus road nor photo spur overlays the stone circle');roadProbes++;
 }
 for(const z of [-20,20]){ray.set(origin.set(.3,1,z),down);assert(ray.intersectObject(roadMesh).length,'road finish resumes beyond the actual clearing');}
 roadGeometry.dispose();
 const report={passed:true,area,probes,stoneSamples,soilSamples,overlaps,maxSupportGap,rootProbes,minimumTerrainClearance,roadProbes,clippedCells:cells.length,triangles:{stone:stone.index.count/3,soil:soil.index.count/3,nearbyRoad:visual.length/9},ownership:stone.userData};
 fs.mkdirSync('artifacts/fidelity-execution-2026-11-04',{recursive:true});fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/agent-10-arena-ownership.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
}finally{stone.dispose();soil.dispose();material.dispose();}
