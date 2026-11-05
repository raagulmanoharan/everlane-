import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {countyInterchanges,interchangeSigns} from '../src/county-interchanges.js';
import {countyJunctionGuidance,junctionGuidanceForTile,junctionGuidanceClearance,countyJunctionGuidanceColliders,buildCountyJunctionGuidance} from '../src/county-junction-guidance.js';

const atlas=readAtlas(),started=performance.now(),plan=countyJunctionGuidance(atlas),buildPlanMs=performance.now()-started;
assert.equal(plan,countyJunctionGuidance(atlas),'finite static plan reused across residency/reentry');
assert.equal(plan.props.filter(p=>p.kind==='nose').length,8);
assert.equal(plan.props.filter(p=>p.kind==='divider').length,40);
assert(plan.props.filter(p=>p.kind==='cone').length>=16&&plan.props.filter(p=>p.kind==='cone').length<=24);
const approaches=countyInterchanges(atlas).approaches;
assert(plan.props.every(p=>approaches.find(a=>a.id===p.approach)?.exit),'opposing entries stay free of departure obstacles');
assert.equal(new Set(plan.props.map(p=>p.id)).size,plan.props.length);
let minLaneGap=Infinity;
for(const p of plan.props){
 const c=Math.cos(p.heading),s=Math.sin(p.heading);
 for(let ix=0;ix<=8;ix++)for(let iz=0;iz<=8;iz++){
  const x=-p.width/2+p.width*ix/8,z=-p.length/2+p.length*iz/8;
  const gap=junctionGuidanceClearance(atlas,p.x+x*c+z*s,p.z-x*s+z*c);
  minLaneGap=Math.min(gap,minLaneGap);assert(gap>=.59,`${p.id} footprint preserves both road shoulders`);
 }
}
const materials=Object.fromEntries(['concrete','metal','dark','orange','paint','yellow'].map(k=>[k,new THREE.MeshStandardMaterial({name:k})]));
const world={county:atlas,pavements:{concrete:materials.concrete},roadsideMetal:materials.metal,buildingKit:{dark:materials.dark,fadedRed:materials.orange},paintMaterial:materials.paint,centerPaintMaterial:materials.yellow,groundHeightAt:(x,z)=>atlas.grade(x,z,atlas.terrainAt(x,z))};
let triangles=0,vertices=0,maxMaterialBatches=0,rootGap=0,yields=0,visited=[];
const rigid=[];
for(const [key,props]of plan.byTile){
 const [cx,cz]=key.split(',').map(Number),ox=cx*64,oz=cz*64;
 assert.equal(junctionGuidanceForTile(atlas,ox,oz),props);visited.push(...props);
 const batches=new Map();
 for(const _ of buildCountyJunctionGuidance(world,ox,oz,(g,m)=>{if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);}))yields++;
 maxMaterialBatches=Math.max(maxMaterialBatches,batches.size);
 for(const [m,geometries]of batches){
  const merged=mergeGeometries(geometries,false);assert(merged,'production material batch merges correctly');
  const pos=merged.attributes.position;
  assert([...pos.array,...merged.attributes.normal.array].every(Number.isFinite));
  triangles+=merged.index.count/3;vertices+=pos.count;
  if(m===materials.concrete){
   const mesh=new THREE.Mesh(merged,m);mesh.updateMatrixWorld(true);
   for(const p of props.filter(p=>p.kind==='divider')){
    const collider=countyJunctionGuidanceColliders(world,p.z,2).find(b=>b.id===p.id),top=collider.y+p.height/2;
    const hit=new THREE.Raycaster(new THREE.Vector3(p.x-ox,top+3,p.z-oz),new THREE.Vector3(0,-1,0)).intersectObject(mesh)[0];
    assert(hit&&Math.abs(hit.point.y-top)<1e-4,'solid concrete crest faces outward and matches physical height');
   }
  }
  // Every visible solid foot is embedded in terrain; no floating base corners.
  for(const p of props.filter(p=>p.kind==='divider')){
   const y=countyJunctionGuidanceColliders(world,p.z,2).find(b=>b.id===p.id).y-p.height/2;
   rootGap=Math.max(rootGap,y-world.groundHeightAt(p.x,p.z));
  }
  geometries.forEach(g=>g.dispose());merged.dispose();
 }
}
assert.equal(new Set(visited).size,plan.props.length,'each prop has exactly one tile owner');
assert.equal(yields,plan.props.length,'one cooperative build yield per prop');
assert(triangles<6000,'county-wide geometry budget, not an unbounded road-prop spawn');
assert(maxMaterialBatches<=6);assert(rootGap<=0);
for(const a of approaches.filter(a=>a.exit)){
 const colliders=countyJunctionGuidanceColliders(world,a.node.z,100);
 for(const b of colliders){
  const p=plan.props.find(p=>p.id===b.id);assert(p);assert.equal(b.rotationY,p.heading);
  assert.deepEqual(b.halfExtents,[p.width/2,p.height/2,p.length/2]);
  rigid.push(b.id);
 }
}
assert.equal(new Set(rigid).size,48,'each concrete block and impact nose has a matching solid collider');
// Exercise the actual World dispatch, with only unrelated scenery removed.
const physical=Object.assign(Object.create(World.prototype),world,{buildingLotsNear:()=>[],fogTownAt:()=>0,roadSigns:()=>({near:()=>[]}),placesNear:()=>[],discoveryPlansNear:()=>[],authored:()=>({near:()=>[],cluesNear:()=>[]})});
for(const a of approaches.filter(a=>a.exit))assert.deepEqual(physical.placeCollidersNear(a.node.z,100),countyJunctionGuidanceColliders(world,a.node.z,100));
assert.deepEqual(countyJunctionGuidanceColliders({county:null},0),[]);
assert.equal([...buildCountyJunctionGuidance({county:null},0,0,()=>{throw Error('noncounty built a guide');})].length,0);
assert.equal(interchangeSigns(atlas).length,32,'existing early/decision/confirmation signs retained');
const result={passed:true,props:plan.props.length,kinds:Object.fromEntries(['cone','nose','divider','chevron'].map(k=>[k,plan.props.filter(p=>p.kind===k).length])),ownerTiles:plan.byTile.size,minLaneGap,rigidColliders:new Set(rigid).size,triangles,vertices,maxMaterialBatches,yields,buildPlanMs,rootGap,note:'20 static cones are deliberately non-colliding flexible guides; rigid divider/nose colliders share the rendered dimensions. Bounds and Node construction time are not a hardware GPU benchmark.'};
const out='artifacts/fidelity-closeout-2026-11-05/highway';fs.mkdirSync(out,{recursive:true});fs.writeFileSync(`${out}/guidance-tests.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
