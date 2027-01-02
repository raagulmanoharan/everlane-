import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFogTownBuilding} from '../src/fog-town.js';
import {frontageWall} from '../src/county-frontages.js';
import {countyBuildingMassing,COUNTY_BUILDING_FAMILIES} from '../src/county-building-massing.js';

const kit={};
for(const id of ['brick','townGlass','townTrim','roof','dark','wood','trim','metal','townDamp'])kit[id]=new THREE.MeshBasicMaterial();
kit.townWalls=[new THREE.MeshBasicMaterial()];kit.townSigns=[new THREE.MeshBasicMaterial()];
const counts={};
for(const architectureFamily of COUNTY_BUILDING_FAMILIES){
 const lot={width:25,depth:18,id:'qa:'+architectureFamily,fogTown:true,angle:1.2,height:27.5,floorHeight:3.0,x:10,y:12,z:30,architectureFamily};
 function capture(){
   const group=createFogTownBuilding(kit,lot),glass=group.children.filter(c=>c.material===kit.townGlass);
   assert.equal(glass.length,1);
   const {uv,position}=glass[0].geometry.attributes;
   const set=new Set();
   for(let i=0;i<uv.count;i+=4){
     const shift=uv.getX(i);
     assert.equal(shift%2,0);assert(shift>=0&&shift<=16);
     if(position.getY(i+2)<2)assert.equal(shift,0);
     assert.deepEqual(Array.from(uv.array.slice(2*i,2*i+8)),[shift,1,shift+1,1,shift,0,shift+1,0]);
     set.add(shift);
   }
   assert(set.size>=5,'identical shades on too many windows');
   counts[architectureFamily]=group.children.reduce((n,c)=>n+c.geometry.index.count/3,0);
   for(const child of group.children)child.geometry.dispose();
   return uv.array;
 }
 assert.deepEqual(capture(),capture(),'window treatments must stay put after streaming');
}
console.log(counts);

const row={id:'qa:terrace',x:0,y:0,z:0,width:38,depth:18,height:15,angle:0,architectureFamily:'terrace',countyRoad:'cross-2-4',station:1060,side:-1,fogTown:true};
const shell=countyBuildingMassing(row);
kit.townWalls.push(new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial());
for(const [facadeTone,design,finish]of [[0,null,0],[1,'bay-front',2],[2,'warehouse',0],[3,null,1]]){
 const parcel={...row,facadeTone},shape=countyBuildingMassing(parcel);
 for(const key of ['masses','roofs','frontages'])assert.deepEqual(shape[key],shell[key]);
 assert.equal(shape.elevation?.name??null,design);
 assert.equal(frontageWall(kit,parcel),kit.townWalls[finish]);
 const group=createFogTownBuilding(kit,parcel);
 assert.equal(group.userData.architectureTreatment,design??'terrace');
 for(const child of group.children)child.geometry.dispose();
 assert.equal(countyBuildingMassing({...parcel,pilotRole:'closed-cafe'}).elevation,null);
}
