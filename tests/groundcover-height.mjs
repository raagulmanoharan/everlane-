import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGroundcoverDetail} from '../src/groundcover-detail.js';
import {GRASS_CAPACITY} from '../src/grass-cover.js';
import {groundDetailVariant} from '../src/groundcover-profile.js';

// Actual production pool transforms, on ordinary 60cm atlas roots. The former
// 1.55x near sedge amplification failed this world-space grass-height envelope.
const scene=new THREE.Scene(),group=new THREE.Group();scene.add(group);
const geometry=new THREE.PlaneGeometry(),material=new THREE.MeshStandardMaterial();
material.userData.grassUniforms={time:{value:0},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.35}};
const world={preloading:true,grass:{material},surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.86},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};
const grass=new THREE.InstancedMesh(geometry,material,GRASS_CAPACITY),matrix=new THREE.Matrix4(),color=new THREE.Color();grass.userData.detailVariants=new Uint8Array(GRASS_CAPACITY);
for(let i=0;i<GRASS_CAPACITY;i++){
 const x=(i%80+.5)*.8-32,z=(Math.floor(i/80)+.5)*.8-32;
 matrix.makeScale(2.3,.6,2.3);matrix.setPosition(x,0,z);grass.setMatrixAt(i,matrix);grass.setColorAt(i,color);grass.userData.detailVariants[i]=groundDetailVariant(x,z);
}
grass.count=GRASS_CAPACITY;group.add(grass);group.userData.grass=grass;
const detail=createGroundcoverDetail(scene);detail.add(world,group);detail.update(new THREE.Vector3());
const heights=[];
for(const mesh of scene.children.filter(n=>/^Ground cover individual blades /.test(n.name))){
 mesh.geometry.computeBoundingBox();const localHeight=mesh.geometry.boundingBox.max.y;
 for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);heights.push(localHeight*Math.hypot(...matrix.elements.slice(4,7)));}
}
heights.sort((a,b)=>a-b);const percentile=q=>heights[Math.floor((heights.length-1)*q)];
assert(heights.length>4800);assert(percentile(.5)>.25&&percentile(.5)<.50,'ordinary near grass must have sufficient volume without becoming reeds');
assert(percentile(.95)<.58,'tall near blades must not dominate the field');assert(heights.at(-1)<.85,'sparse accents must not become metre-high fence stakes');
console.log({passed:true,roots:heights.length,medianHeight:percentile(.5),p95Height:percentile(.95),maximumHeight:heights.at(-1),maxTriangles:detail.state.maximumTriangles});
detail.dispose();grass.dispose();geometry.dispose();material.dispose();
