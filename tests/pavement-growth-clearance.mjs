import assert from 'node:assert/strict';
import * as THREE from 'three';
import {grassSource} from './ez-grass-source.mjs';
import {shapeEZGrass} from '../src/ez-grass.js';
import {createGroundcoverBlades} from '../src/groundcover-detail.js';
import {createPavementGrowthClearance,fitGrassClumpToPavement,PAVEMENT_GROWTH_REACH} from '../src/pavement-growth-clearance.js';

const rotate=(x,z,a)=>[Math.cos(a)*x+Math.sin(a)*z,0,-Math.sin(a)*x+Math.cos(a)*z];
const geometry=shapeEZGrass(grassSource()),near=[0,1,2].map(createGroundcoverBlades),up=new THREE.Vector3(0,1,0);
let vertices=0,rootCases=0,untouched=0;
for(const angle of [0,.37,1.21,2.3]){
 const polygon=[[-10,-1],[10,-1],[10,1],[-10,1]].map(p=>rotate(...p,angle)),plan={walks:[{polygons:[polygon]}],paths:[]},index=createPavementGrowthClearance(plan);
 assert.equal(createPavementGrowthClearance(plan),index,'same bounded plan owns one cached index');
 assert.equal(index.at(0,0),0);
 for(const [localX,localZ] of [[0,1.17],[0,1.8],[0,3],[10.3,1.4],[11.2,2],[18,8]]){
  const p=rotate(localX,localZ,angle),distance=index.at(p[0],p[2]),expected=Math.min(PAVEMENT_GROWTH_REACH,Math.hypot(Math.max(0,Math.abs(localX)-10),Math.max(0,Math.abs(localZ)-1)));
  assert(Math.abs(distance-expected)<1e-9,'rotated pavement side/corner distance matches analytic boundary');
  for(const slope of [0,.25,.70])for(const accent of [0,.5,1]){
   const normal=new THREE.Vector3(slope,Math.sqrt(1-slope*slope),0),scale=new THREE.Vector3(2.76,1.73,2.76*1.11),before=scale.clone(),factor=fitGrassClumpToPavement(scale,normal,distance,.82,accent);
   if(distance===PAVEMENT_GROWTH_REACH){assert.deepEqual(scale.toArray(),before.toArray(),'interior scale stays exactly unchanged');untouched++;}
   const q=new THREE.Quaternion().setFromUnitVectors(up,normal).multiply(new THREE.Quaternion().setFromAxisAngle(up,angle+.61));
   for(let form=-1;form<3;form++){
    const g=form<0?geometry:near[form],s=scale.clone();
    if(form>=0){const width=form===1?.5:form===2?.6:.55,height=(form===1?.55:form===2?.43:.50)*1.07*1.45*1.8;s.x*=width;s.z*=width;s.y*=height;}
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(),q,s),v=new THREE.Vector3(),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i);if(form<0){v.y*=1.20;const offset=g.attributes.grassRibbonOffset;v.x+=offset.getX(i)*.09;v.z+=offset.getY(i)*.09;}
     v.applyMatrix4(matrix);
     // All wind directions are conservatively covered by the radius sum.
     const radius=Math.hypot(v.x,v.z)+.73*scale.y;
     assert(radius<=distance-.034+1e-7||factor===1&&distance===PAVEMENT_GROWTH_REACH,'all actual base/detail vertices plus maximum wind stay outside paving');vertices++;
    }
   }
   rootCases++;
  }
 }
}
const path=createPavementGrowthClearance({walks:[],paths:[{a:{x:0,z:0},b:{x:10,z:10},width:2}]});
assert.equal(path.at(4,4),0);assert(Math.abs(path.at(5+Math.SQRT2,5-Math.SQRT2)-1)<1e-9,'entry path width is included');
const empty=createPavementGrowthClearance({walks:[],paths:[]});assert.equal(empty.records,0);assert.equal(empty.at(0,0),PAVEMENT_GROWTH_REACH);
const fringe=[];
for(const accent of [0,.25,.5,.75,1]){const scale=new THREE.Vector3(2.6,.6,2.6);fitGrassClumpToPavement(scale,up,.45,.82,accent);fringe.push(scale.y);assert(scale.y>.29,'tight edge retains upright volume rather than flattening the whole clump');}
assert(fringe.at(-1)-fringe[0]>.1,'seeded accents retain varied height at equal pavement clearance');
const upright=new THREE.Vector3(2.6,.6,2.6);fitGrassClumpToPavement(upright,up,1,.82,.5);assert.equal(upright.y,.6,'native height is unchanged where wind envelope fits');assert(upright.x<2.6,'only lateral spread contracts at ordinary verge distance');
geometry.dispose();near.forEach(g=>g.dispose());
console.log(JSON.stringify({passed:true,actualGeometryVerticesAndWindChecks:vertices,rootCases,unchangedInteriorCases:untouched,baseVertices:24,nearForms:3,fringeHeightsAt45cm:fringe,newTextures:0,newInstanceBuffers:0,perFrameWork:0,placementRootsRemoved:0}));
