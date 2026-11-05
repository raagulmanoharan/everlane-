import * as THREE from 'three';
import {sitePoint} from './authored-sites.js';
import {configureAuthoredWeathering} from './authored-material-weathering.js';
import {configureStructuralSampling} from './structural-material-sampling.js';

const hash=n=>{const v=Math.sin(n*127.1+41.7)*43758.5453;return v-Math.floor(v);};

/** Quay construction and tide contact share one cached template. There are no
 * per-frame shore queries, reflection renders, or additional light pools. */
export function buildKeeperPierDetails(t){
 const {world,plan,root,box,cylinder,beam,add,instanced,ownGeometry,material,rail,light,metal,amber}=t;
 const placement=plan.journey?plan:world.authored().plan('keeper_pier');
 const water=plan.waterLayout;
 const aggregate=world.pavements?.concrete;
 const concrete=material({map:aggregate?.map||world.stoneTexture,normalMap:aggregate?.normalMap||world.sadStoneNormal||null,normalScale:new THREE.Vector2(.38,.38),roughnessMap:aggregate?.roughnessMap||world.sadStoneRoughness||null,color:0xa2aaa4,roughness:.87});
 if(aggregate)concrete.color.multiplyScalar(.86);
 configureAuthoredWeathering(concrete,'concrete',world.surfaceUniforms?.surfaceWetness);
 const previous=concrete.onBeforeCompile,previousKey=concrete.customProgramCacheKey();
 concrete.onBeforeCompile=shader=>{
  previous(shader);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vQuayPosition;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 quayVertex=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   quayVertex=instanceMatrix*quayVertex;
   #endif
   vQuayPosition=quayVertex.xyz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vQuayPosition;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float quayStain=sin(vQuayPosition.x*.71+sin(vQuayPosition.z*.43))*.17+sin(vQuayPosition.z*2.7)*.055;
   float quayTide=1.-smoothstep(${(water.level-.15).toFixed(3)},${(water.level+1.15).toFixed(3)},vQuayPosition.y+quayStain);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.53,.47),quayTide);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.38,quayTide*.65);`);
 };
 concrete.customProgramCacheKey=()=>previousKey+'-keeper-tide-v1';
 configureStructuralSampling(concrete,{metresPerTile:4});

 let piles=0;
 for(const p of water.piers){
  box(p.x,(p.top+p.bottom)/2,p.z,p.width,p.top-p.bottom,p.depth,concrete,true);
  for(let z=p.z-p.depth/2+3;z<p.z+p.depth/2;z+=9){
   const bottom=-water.bedDepth-.45,top=p.bottom+.08;
   for(const side of [-1,1]){
    const x=p.x+side*2.8;
    cylinder(x,(top+bottom)/2,z,.46,.70,top-bottom,concrete,10);piles++;
    // Replaceable timber fenders explain the small quay-scale structure.
    box(p.x+side*(p.width/2+.07),-1.31,z,.20,2.6,.36,t.wood);
    for(const y of [-.52,-2.12])box(p.x+side*(p.width/2+.18),y,z,.045,.11,.45,metal);
   }
   box(p.x,p.bottom-.20,z,6.7,.44,1.25,concrete);
  }
  rail(p.x-p.width/2+.20,p.z-p.depth/2,p.x-p.width/2+.20,p.z+p.depth/2,p.top);
  rail(p.x+p.width/2-.20,p.z-p.depth/2,p.x+p.width/2-.20,p.z+p.depth/2,p.top);
 }
 // A constructed lip and storm-rock revetment anchor the landward quay. The
 // central pedestrian opening remains clear; vehicles stop at the existing rail.
 for(const side of [-1,1]){
  box(side*30,-.45,-27.45,52,1.0,.75,concrete);
  for(let i=0;i<7;i++)box(side*(6+i*7.1),-.24,-27.02,.26,.38,.12,metal);
 }
 const g=ownGeometry(new THREE.IcosahedronGeometry(1,1)),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+.12*Math.sin(x*6+z*4)+.08*Math.cos(y*7-x*5);p.setXYZ(i,x*n,y*n,z*n);}
 g.computeVertexNormals();
 const records=[];
 for(const side of [-1,1])for(let i=0;i<45;i++){
  const x=side*(6+i*1.08)+(hash(i+side*17)-.5)*1.4,z=-24+hash(i+73)*9;
  const q=sitePoint(placement,x,z),ground=world.groundHeightAt(q.x,q.z)-placement.y;
  const size=.55+hash(i+29)*.85;
  // Half-buried rock follows the actual final shore, including the waterline.
  records.push({x,z,y:ground+size*.27,size,rotation:hash(i+93)*Math.PI*2});
 }
 const rocks=instanced(g,concrete,records.length);rocks.name='Keeper quay storm-rock revetment';
 const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),quaternion=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0),tint=new THREE.Color();
 records.forEach((r,i)=>{position.set(r.x,r.y,r.z);scale.set(r.size,r.size*.63,r.size*.78);quaternion.setFromAxisAngle(axis,r.rotation);matrix.compose(position,quaternion,scale);rocks.setMatrixAt(i,matrix);tint.setRGB(.68+hash(i+18)*.2,.72+hash(i+18)*.2,.69+hash(i+18)*.2);rocks.setColorAt(i,tint);});
 rocks.instanceMatrix.needsUpdate=true;rocks.instanceColor.needsUpdate=true;rocks.computeBoundingSphere();rocks.computeBoundingBox();

 const cues=[{x:-18,z:-30,target:[-10,-.45,-17],power:520,range:36},{x:3.25,z:4,target:[0,.12,16],power:340,range:29}];
 for(const cue of cues){
  const y=3.2;
  cylinder(cue.x,y/2,cue.z,.058,.078,y,metal,8);
  beam([cue.x,y,cue.z],[cue.x-.38,y+.14,cue.z],.045,metal,6);
  box(cue.x-.38,y+.13,cue.z,.58,.16,.42,metal);box(cue.x-.38,y+.035,cue.z,.43,.035,.29,amber);
  box(cue.x,.055,cue.z,.34,.11,.34,concrete);
  light(cue.x-.38,y-.04,cue.z,{kind:'street',ground:0});
  root.userData.practicalLights.push({kind:'quay',position:[cue.x-.38,y-.045,cue.z],target:cue.target,power:cue.power,range:cue.range,angle:1.13,penumbra:.92,color:0xffce9e});
 }
 root.userData.keeperPier={piles,pileBottom:-water.bedDepth-.45,waterLevel:water.level,shoreRocks:records.length,quayCues:cues.length,newLightPools:0,representation:'cached shared geometry and instanced revetment'};
 return {concrete};
}
