import {hillHash as hash} from './sad-hill-layout.js';
import {nearestJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
const tiles=new WeakMap();
export function sadHillTrees(p){
 const trees=[];
 // Sparse, irregular groups outside the historic grave field. Ordinary native
 // EZ trees, not the giant trees or a dense woodland canopy over the cemetery.
 for(let i=0;i<95;i++){
  const angle=hash(i+8)*Math.PI*2,radius=166+hash(i+23)*94,x=Math.sin(angle)*radius,z=Math.cos(angle)*radius;
  const lane=nearestJourney(p,x,z);
  if(Math.abs(x)>232||Math.abs(z)>232||lane&&lane.distance<lane.width/2+10||trees.some(t=>Math.hypot(x-t.x,z-t.z)<8))continue;
  const height=5.5+hash(i+71)*6;
  trees.push({id:`sad_hill:valley:${i}`,x,z,height,scale:height/10,preset:hash(i+14)>.7?'Pine Small':'Oak Small',rotation:hash(i+95)*Math.PI*2,conifers:0,forest:.25});
 }return trees;
}
export function* buildSadHillPlacements(world,cx,cz){
 const size=world.size||64,out=[];
 for(const p of world.authored().near?.(cz*size,size)||[]){
  if(p.id!=='sad_hill')continue;
  if(!tiles.has(p)){
   const map=new Map();for(const t of sadHillTrees(p)){const q=sitePoint(p,t.x,t.z),key=`${Math.floor((q.x+size/2)/size)},${Math.floor((q.z+size/2)/size)}`;if(!map.has(key))map.set(key,[]);map.get(key).push({...t,wx:q.x,wz:q.z});}tiles.set(p,map);
  }
  for(const t of tiles.get(p).get(`${cx},${cz}`)||[]){yield;out.push({...t,x:t.wx-cx*size,z:t.wz-cz*size,y:world.groundHeightAt(t.wx,t.wz)-.035});}
 }return out;
}
