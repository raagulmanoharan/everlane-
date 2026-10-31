import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {buildGrassCover,terrainGrassSample,GRASS_CAPACITY,GRASS_FADE,GRASS_CULL} from '../src/grass-cover.js';

let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const geometry=new THREE.PlaneGeometry(),material=new THREE.MeshBasicMaterial();
const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,matrix:new THREE.Matrix4(),treeCache:new Map(),buildingCache:new Map(),grass:{geometry,material}});
const samples=[],matrix=new THREE.Matrix4(),normal=new THREE.Vector3(),surface={y:0,normal:new THREE.Vector3()};let maxRootError=0,maxNormalError=0;
function finish(task){let r;do{r=task.next();}while(!r.done);return r.value;}
for(const z of [180,-5814,-8752]){
 const cx=Math.round((world.roadCenter(z)+50)/64),cz=Math.round(z/64),ox=cx*64,oz=cz*64;
 const terrain=world.terrainGeometry(ox,oz,64,16),started=performance.now();
 const grass=finish(buildGrassCover(world,terrain,cx,cz));assert(grass&&grass.count>2500,'real landscape patches must carry connected ground cover');assert(grass.count<=GRASS_CAPACITY);
 const heights=[];
 for(let i=0;i<grass.count;i+=11){
  grass.getMatrixAt(i,matrix);const e=matrix.elements,x=e[12],y=e[13],zz=e[14],wx=x+ox,wz=zz+oz;
  maxRootError=Math.max(maxRootError,Math.abs(y+.035-world.groundHeightAt(wx,wz)));
  assert(Math.abs(wx-world.roadCenter(wz))>=world.roadHalfWidth(wz)+.77,'grass must leave the traffic surface clear');
  assert(!world.waterAt(wx,wz)&&!world.buildingInfluence(wx,wz)&&!world.branchExcludes(wx,wz,1),'water, buildings and branches remain clear');
  terrainGrassSample(terrain,64,x,zz,surface);normal.set(e[4],e[5],e[6]).normalize();maxNormalError=Math.max(maxNormalError,normal.distanceTo(surface.normal));
  heights.push(Math.hypot(e[4],e[5],e[6]));
 }
 assert(Math.max(...heights)-Math.min(...heights)>.25,'ground cover needs short basal growth and taller accents');
 const original=new Float32Array(grass.instanceMatrix.array),count=grass.count;world.recycleGrass(grass);
 const regenerated=finish(buildGrassCover(world,terrain,cx,cz));assert.equal(regenerated,grass,'same capacity must reuse retired buffers');assert.equal(regenerated.count,count);assert.deepEqual(regenerated.instanceMatrix.array,original,'revisits must reproduce all roots and transforms');
 samples.push({z,tufts:count,tuftsPerSquareMetre:count/4096,buildAndRevisitMs:performance.now()-started});world.recycleGrass(regenerated);terrain.dispose();
}
assert(maxRootError<.0001,'roots must meet actual rendered terrain');assert(maxNormalError<1e-6,'roots must follow terrain slope');
assert(GRASS_CULL>=GRASS_FADE[1]+Math.SQRT2*32,'CPU chunk culling cannot truncate the shader fade');

// Isolated flat meadow: coverage quality, not just total population. This catches
// the old uniformly random scatter that could leave large unplanted holes.
const flat=new THREE.PlaneGeometry(64,64,16,16);flat.rotateX(-Math.PI/2);flat.translate(0,10,0);
const meadow=Object.assign(Object.create(world),{roadCenter:()=>-100,roadHalfWidth:()=>8,boundary:()=>({offset:()=>0}),ruralFieldAt:()=>({type:'wild_field',weight:1,tall:1}),forestAt:()=>0,discoveryExcludes:()=>false,neighborhoodLaneAt:()=>0,waterAt:()=>false,liminalExcludes:()=>false,branchExcludes:()=>false,buildingInfluence:()=>false,siteAt:()=>({active:false})});
const cover=finish(buildGrassCover(meadow,flat,0,0)),positions=[];
for(let i=0;i<cover.count;i++){cover.getMatrixAt(i,matrix);positions.push([matrix.elements[12],matrix.elements[14]]);}
let covered=0,total=0,maxGap=0;
for(let z=-30;z<=30;z+=1.1)for(let x=-30;x<=30;x+=1.1){let nearest=Infinity;for(const p of positions)nearest=Math.min(nearest,Math.hypot(p[0]-x,p[1]-z));maxGap=Math.max(maxGap,nearest);covered+=nearest<.65;total++;}
assert(covered/total>.97,'at least 97% of meadow samples must be within a tuft footprint');assert(maxGap<1,'no accidental large bare holes in a grassy field');
meadow.recycleGrass(cover);flat.dispose();for(const list of world.grassPool.values())for(const mesh of list)mesh.dispose();geometry.dispose();material.dispose();
const result={passed:true,samples,maxRootError,maxNormalError,meadowCoverage:covered/total,maxMeadowGap:maxGap,capacityPerChunk:GRASS_CAPACITY};fs.writeFileSync('artifacts/grass-cover-tests.json',JSON.stringify(result,null,2));console.log(result);
