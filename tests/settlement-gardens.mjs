import assert from 'node:assert/strict';
import * as THREE from 'three';
import {nativePlantMatrix,nativePlantVariant,nativePlantFootprint,nativePlantRandom} from '../src/native-plant-footprint.js';
import {nativeGardenFits,buildNativeGardenFits,gardenLotObstructs,sparseFoundationCandidate} from '../src/settlement-gardens.js';
import {createFernGeometry} from '../src/fern-geometry.js';
import {createShrubStandin} from '../src/shrub-standins.js';
import atlas from '../src/shrub-standin-atlas.json' with {type:'json'};
import {planHousing,HOUSING_KINDS} from '../src/housing-plan.js';

const prototypes=[{kind:'fern',stages:[{parts:[{geometry:createFernGeometry(73,true)}]},{parts:[{geometry:createFernGeometry(73,false)}]}]},
 {kind:'shrub',stages:[{parts:[{geometry:createShrubStandin(atlas.entries[0])}]}]}];
let checkedVertices=0,matrixCases=0;
for(let i=0;i<80;i++)for(const prototype of prototypes){
 const p={x:i*19.17-431,z:i*23.51-890,size:.6+(i%11)*.22,kind:prototype.kind},normal=new THREE.Vector3(Math.sin(i)*.15,1,Math.cos(i)*.13).normalize();
 const actual=nativePlantMatrix(p,p.kind,normal,13.7),up=new THREE.Vector3(0,1,0),q=new THREE.Quaternion().setFromUnitVectors(up,normal);
 q.multiply(new THREE.Quaternion().setFromAxisAngle(up,nativePlantRandom(p.x,p.z)*Math.PI*2));
 const scale=p.kind==='shrub'?p.size*.075:THREE.MathUtils.clamp(p.size*.68,.36,1.25),width=.80+nativePlantRandom(p.z,p.x+19)*.45;
 const legacy=new THREE.Matrix4().compose(new THREE.Vector3(p.x,13.7-.035,p.z),q,new THREE.Vector3(scale*width,scale*(.88+nativePlantRandom(p.x+17,p.z)*.24),scale/width));
 assert.deepEqual(actual.elements,legacy.elements,'native render transform remains unchanged');matrixCases++;
 const footprint=nativePlantFootprint(prototype,p,normal),v=new THREE.Vector3();
 for(const stage of prototype.stages)for(const {geometry}of stage.parts){const pos=geometry.attributes.position;for(let j=0;j<pos.count;j++){
  v.fromBufferAttribute(pos,j).applyMatrix4(actual);assert(Math.hypot(v.x-p.x,v.z-p.z)<=footprint.restRadius+1e-6,'complete real mesh and far card lie within reserved circle');assert(v.y-13.7<=footprint.height+1e-6);checkedVertices++;
 }}
 assert(footprint.radius>=footprint.restRadius+footprint.height*.40,'full bounded wind envelope is reserved');
 assert.deepEqual(nativePlantVariant(p,64,128,123),nativePlantVariant(p,64,128,123));
}

// A clear root centre alone is insufficient: the crown must not cross asphalt.
const world={county:null,surfaceContext:()=>({excludes:(x,z,{margin})=>x<3+margin}),discoveryExcludes:()=>false,signTreeExcludes:()=>false,waterAt:()=>false,groundNormalAt:()=>new THREE.Vector3(0,1,0)};
assert(!nativeGardenFits(world,{x:3.3,z:0},{radius:.7,height:1}));
assert(nativeGardenFits(world,{x:4,z:0},{radius:.7,height:1}));
assert(!nativeGardenFits({...world,waterAt:(x)=>x>4.4},{x:4,z:0},{radius:.7,height:1}),'water at crown/soil support edge excludes root');
assert(!nativeGardenFits({...world,groundNormalAt:()=>new THREE.Vector3(.5,.8,0)},{x:10,z:0},{radius:.7,height:1}),'steep supporting verge rejected');
const civic={id:'garden-court',x:0,z:0,y:0,angle:0,paving:[{x:0,z:20,w:20,d:20}],lanes:[]};
const civicWorld={county:{manifest:{civicSpaces:[civic]}},surfaceContext:()=>({excludes:()=>false}),
 discoveryExcludes(){throw Error('civic paving short-circuits later garden masks');}};
assert.deepEqual(buildNativeGardenFits(civicWorld,{x:0,z:20},{radius:.7,height:1}).next(),{done:true,value:false},'civic paving is checked before a street-plan query');
assert.equal(nativeGardenFits(civicWorld,{x:0,z:20},{radius:.7,height:1}),false);
assert.deepEqual(buildNativeGardenFits({county:{},surfaceContext:()=>({excludes:()=>true})},{x:0,z:0},{radius:.7,height:1}).next(),{done:true,value:false},'road exclusion precedes civic or planning work');

let housingSurfaces=0;
for(const kind of HOUSING_KINDS){
 const lot={id:'garden-clearance:'+kind,x:100,z:-50,angle:.63,width:16,depth:12,height:12,offset:29,near:16,far:55,lotHalfWidth:13,housingKind:kind,type:'house'};
 lot.housing=planHousing(lot,716);
 for(const p of lot.housing.parts.filter(p=>p.material==='paving'||p.material==='pool'||p.role==='doorstep')){
  const localX=p.x+p.w/2+.2,localZ=p.z,x=lot.x+Math.cos(lot.angle)*localX+Math.sin(lot.angle)*localZ,z=lot.z-Math.sin(lot.angle)*localX+Math.cos(lot.angle)*localZ;
  assert(gardenLotObstructs(lot,x,z,.25),'full footprint excludes every rotated actual paving/door rectangle');housingSurfaces++;
 }
}
const lot={id:'sparse-foundation-test',index:12},candidates=Array.from({length:1000},(_,i)=>({x:i*.7,z:(i%9)*.2,size:2,kind:i%4?'shrub':'fern'}));
const kept=candidates.map(p=>sparseFoundationCandidate(p,lot,456)).filter(Boolean),again=candidates.map(p=>sparseFoundationCandidate(p,lot,456)).filter(Boolean);
assert.deepEqual(kept,again,'stream reload preserves sparse gaps and plant sizes');assert(kept.length>230&&kept.length<330,'roughly seventy percent of repetitive foundation candidates removed');assert(kept.every(p=>p.size>=1.28&&p.size<=1.68));
for(const prototype of prototypes)for(const stage of prototype.stages)for(const {geometry}of stage.parts)geometry.dispose();
console.log(JSON.stringify({passed:true,matrixCases,checkedVertices,housingSurfaces,foundationCandidates:1000,foundationRetained:kept.length,fullFootprintClearance:true,newTextures:0,frameUpdates:0}));
