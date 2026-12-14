import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {grassSource} from './ez-grass-source.mjs';
import {shapeEZGrass} from '../src/ez-grass.js';
import {createGroundcoverBlades,createGroundcoverDetail,GROUND_DETAIL} from '../src/groundcover-detail.js';
import {GRASS_CAPACITY,configureGrassCover} from '../src/grass-cover.js';
import {groundDetailVariant} from '../src/groundcover-profile.js';
import {lotVegetationExcludes} from '../src/overgrowth.js';

const source=grassSource(),standin=shapeEZGrass(source),forms=[0,1,2].map(createGroundcoverBlades);
const standinTriangles=standin.index.count/3;
assert(standinTriangles<=18,'stand-in geometry must stay within the accepted per-root budget');
assert(GRASS_CAPACITY*standinTriangles<9216*12*1.05,'background grass triangle budget may not increase by more than5%');
for(const [i,g]of forms.entries()){
 const again=createGroundcoverBlades(i);assert.deepEqual(g.attributes.position.array,again.attributes.position.array);
 assert(g.index.count/3<=50);assert([...g.attributes.normal.array].every(Number.isFinite));
 assert(g.attributes.position.count>40);g.computeBoundingBox();assert(g.boundingBox.max.y>(i===2?.45:.65)&&g.boundingBox.max.y<1);
 assert(g.boundingBox.max.x-g.boundingBox.min.x>.5,'blades must spread around separate roots');again.dispose();
}
assert.notDeepEqual(forms[0].attributes.position.array,forms[2].attributes.position.array);
const scene=new THREE.Scene(),group=new THREE.Group(),material=new THREE.MeshStandardMaterial({vertexColors:true});
material.userData.grassUniforms={time:{value:0},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.4}};
const world={preloading:true,grass:{material},surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.86},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};
configureGrassCover(world);
const grass=new THREE.InstancedMesh(standin,material,GRASS_CAPACITY),matrix=new THREE.Matrix4(),color=new THREE.Color();
grass.userData.detailVariants=new Uint8Array(GRASS_CAPACITY);
for(let i=0;i<GRASS_CAPACITY;i++){const x=(i%80+.5)*.8-32,z=(Math.floor(i/80)+.5)*.8-32;matrix.makeTranslation(x,0,z);matrix.scale(new THREE.Vector3(2.3,.6,2.3));grass.setMatrixAt(i,matrix);grass.setColorAt(i,color.setRGB(.2,.3,.1));grass.userData.detailVariants[i]=groundDetailVariant(x,z);}
grass.count=GRASS_CAPACITY;group.add(grass);group.userData.grass=grass;
const detail=createGroundcoverDetail(scene);detail.add(world,group);detail.update(new THREE.Vector3());
assert.equal(detail.state.instances,0,'unpublished chunk geometry may not leak into view');
scene.add(group);detail.update(new THREE.Vector3());const first={...detail.state};
assert(first.instances>4800&&first.instances<=6144);assert.equal(first.dropped,0,'normal flat density must fit the bounded pools');
assert(first.triangles<=first.maximumTriangles);assert.equal(first.forms,3);
const meshes=scene.children.filter(m=>m.isInstancedMesh);assert.equal(meshes.length,3);
const buffers=meshes.map(m=>new Set([m.instanceMatrix.array.buffer]));world.preloading=false;
for(let step=0;step<100;step++){detail.update(new THREE.Vector3(Math.sin(step/10)*8,0,Math.cos(step/10)*8));meshes.forEach((m,i)=>buffers[i].add(m.instanceMatrix.array.buffer));}
assert(buffers.every(set=>set.size<=2),'moving alternates two allocated staging buffers per form');
assert(detail.state.published>5,'cooperative staging must make progress while driving');const motionState={...detail.state};world.preloading=true;
detail.release(group);detail.update(new THREE.Vector3());assert.equal(detail.state.instances,0);
detail.add(world,group);detail.update(new THREE.Vector3());assert.equal(detail.state.instances,first.instances);
// Flat near-ground detail must not rely on giant intersecting atlas planes.
assert(meshes.every(m=>!m.material.map&&!m.material.transparent&&m.material.alphaTest===0));
const lot={x:0,z:0,angle:0,countyDistrict:'mere-city',fogTown:true,width:20,depth:12,near:10,far:50,offset:30,type:'apartment',colliders:[]};
assert(!lotVegetationExcludes(lot,8,-8.2),'legacy isolated frontage slab may not keep an artificial mown strip');
assert(lotVegetationExcludes(lot,0,0),'solid building footprint remains clear');
detail.dispose();assert.equal(scene.children.filter(m=>m.isInstancedMesh).length,0);
source.dispose();forms.forEach(g=>g.dispose());standin.dispose();material.dispose();grass.dispose();
const report={passed:true,baselineCover:{capacity:9216,trianglesPerRoot:12,maxTrianglesPerTile:110592},candidateCover:{capacity:GRASS_CAPACITY,trianglesPerRoot:standinTriangles,maxTrianglesPerTile:GRASS_CAPACITY*standinTriangles},detail:first,motionState,hardwareFpsMeasured:false};
const output=process.env.FIDELITY_DIR||'artifacts';mkdirSync(output,{recursive:true});
writeFileSync(`${output}/groundcover-detail.json`,JSON.stringify(report,null,2));console.log(report);
