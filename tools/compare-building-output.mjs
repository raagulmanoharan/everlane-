// Exact geometry/material/metadata parity against a frozen checkout, plus CPU
// slice diagnostics. Not native rendering, a drive, or hardware FPS evidence.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as THREE from 'three';
import {planHousing} from '../src/housing-plan.js';
const [baseline,output='artifacts/building-output.json']=process.argv.slice(2);
if(!baseline)throw Error('Pass a frozen baseline checkout');
const materials=new Map(),kit=new Proxy({}, {get(_o,key){if(key==='reclaimedSurfaceAt')return undefined;if(key==='townWalls'||key==='townSigns'||key==='commercialWalls')return [kit.wall,kit.wall2,kit.wall3];if(!materials.has(key)){const m=new THREE.MeshStandardMaterial();m.name=key;materials.set(key,m);}return materials.get(key);}});
const lots=[];
for(const family of ['masonry','terrace','loft','stepped'])for(const height of [9.2,29.5,58.5]){
 lots.push({id:'test:0',fogTown:true,x:123,y:10,z:-90,angle:.37,width:35,depth:21,height,floorHeight:2.9,offset:28,near:8,far:75,floors:10,facadeTone:0,signVariant:0,architectureFamily:family});
}
for(const kind of ['detached','row_houses','apartments','courtyard_condos']){
 const lot={id:'town-pressure:'+kind,x:123,y:10,z:-90,angle:.37,width:18,depth:13,offset:28,near:8,far:80,lotHalfWidth:20,facadeTone:0,decay:.7,housingKind:kind};lot.housing=planHousing(lot,77);lots.push(lot);
}
function signature(group){
 group.updateMatrixWorld(true);const meshes=[];
 group.traverse(o=>{if(!o.isMesh&&!o.isSprite)return;const hash=createHash('sha256');if(o.geometry){for(const [name,a]of Object.entries(o.geometry.attributes)){hash.update(name);hash.update(new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength));}if(o.geometry.index)hash.update(new Uint8Array(o.geometry.index.array.buffer));}meshes.push({material:o.material.name,geometry:hash.digest('hex'),matrix:o.matrixWorld.toArray(),castShadow:o.castShadow,receiveShadow:o.receiveShadow,roots:o.geometry?.userData.reclaimedRoots||null});});
 return {meshes,architecture:group.userData.architectureFamily,treatment:group.userData.architectureTreatment,batches:group.userData.buildingBatches,colliders:group.userData.colliderBoxes};
}
function dispose(g){for(const v of g.userData.ownedGeometries||[])v.dispose();}
async function run(root,incremental){
 const url=f=>pathToFileURL(resolve(root,'src',f));
 const fog=await import(url('fog-town.js')),housing=await import(url('housing-renderer.js')),batch=await import(url('residential-renderer.js'));
 const cases=[],times=[];let yields=0;
 for(const lot of lots){let group;
  if(incremental){const task=lot.housing?housing.buildHousing(kit,lot):fog.buildFogTownBuilding(kit,lot);let result;do{const start=performance.now();result=task.next();times.push(performance.now()-start);if(!result.done){assert.equal(result.value,undefined);yields++;}}while(!result.done);group=result.value;}
  else{const start=performance.now();group=lot.housing?housing.createHousing(kit,lot):fog.createFogTownBuilding(kit,lot);times.push(performance.now()-start);}
  const baked=new THREE.Group();baked.userData.ownedGeometries=[];
  const before=signature(group);
  if(incremental){const task=batch.buildBuildingBatches([group],baked);let result;do{const start=performance.now();result=task.next();times.push(performance.now()-start);if(!result.done)yields++;}while(!result.done);}
  else{const start=performance.now();batch.batchBuildings([group],baked);times.push(performance.now()-start);}
  cases.push({lot:lot.id,height:lot.height,family:lot.architectureFamily,before,after:signature(baked)});dispose(baked);
 }
 const sorted=times.slice().sort((a,b)=>a-b);
 return {root,cases,yields,slices:{count:times.length,maxMs:sorted.at(-1),p99Ms:sorted[Math.floor(sorted.length*.99)],totalMs:times.reduce((a,b)=>a+b,0)}};
}
// Warm both implementations before measuring; compare exact outputs regardless
// of timing noise. Resident resource limits and draw counts are unchanged.
await run(resolve(baseline),false);await run(process.cwd(),true);
const before=await run(resolve(baseline),false),after=await run(process.cwd(),true);
assert.deepEqual(after.cases,before.cases,'All geometry bytes, UVs, normals, transforms, shared materials and batch metadata must match the frozen implementation');
assert(after.yields>100,'Tall facades must yield before their complete mesh is ready');
const report={passed:true,scope:'16 architectural variants; exact pre/post-batch output, same draw count; Node CPU slices only',before,after};
mkdirSync(dirname(resolve(output)),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');
for(const m of materials.values())m.dispose();
console.log(JSON.stringify({passed:true,cases:lots.length,before:before.slices,after:after.slices,yields:after.yields}));
