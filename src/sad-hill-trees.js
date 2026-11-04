import {hillHash as hash,sadHillGraveAt} from './sad-hill-layout.js';
import {nearestJourney,sampleJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
import {finishBuild} from './cooperative.js';
const tiles=new WeakMap(),plantings=new WeakMap();
export function sadHillTrees(p,world){return finishBuild(buildSadHillTrees(p,world));}
export function* buildSadHillTrees(p,world){
 if(plantings.has(p))return plantings.get(p);
 const trees=[];
 const place=(x,z,id,young=false)=>{
  const lane=nearestJourney(p,x,z);
  const highwayPoint=sitePoint(p,x,z);
  if(Math.abs(highwayPoint.x-world.roadCenter(highwayPoint.z))<world.roadHalfWidth(highwayPoint.z)+6)return;
  if(Math.hypot(x,z)<112||lane&&lane.distance<lane.width/2+6||sadHillGraveAt(x,z,.6))return;
  if(Math.abs(z+157)<6&&Math.abs(x)<28)return;
  if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<(young||t.young?5.3:8.3)))return;
  // Uneven ages and mixed crown forms share the native worker/LOD/impostor
  // pipeline; no new tree meshes or synchronous generation on approach.
  const pick=hash(id+14),height=young?4.5+hash(id+71)*5.5:12+hash(id+71)*11;
  const preset=young?(pick<.7?'Oak Small':'Aspen Small'):pick<.68?'Oak Large':pick<.88?'Ash Large':'Pine Large';
  trees.push({id:`sad_hill:valley:${id}`,x,z,height,scale:height/10,preset,young,rotation:hash(id+95)*Math.PI*2,conifers:preset.startsWith('Pine')?1:0,forest:.75});
 };
 // Asymmetric masses overlap the outer rows, with deliberate openings across
 // the field. Their crowns meet; they do not form an evenly spaced tree ring.
 const groups=[[-94,-166,43],[-173,-91,48],[-174,19,52],[-129,132,46],[-39,188,49],[71,174,45],[149,109,46],[214,32,44],[212,-89,38],[65,-180,38],[-63,-241,38]];
 for(let g=0;g<groups.length;g++)for(let j=0;j<30;j++){
  yield;
  const id=g*71+j,[cx,cz,r]=groups[g],angle=hash(id+8)*Math.PI*2,radius=Math.sqrt(hash(id+23))*r;
  place(cx+Math.sin(angle)*radius,cz+Math.cos(angle)*radius,id,j%5===0);
 }
 for(const [g,[cx,cz]]of [[-125,48],[-100,106],[124,-64]].entries())for(let j=0;j<16;j++){
  yield;
  const id=2400+g*30+j,angle=hash(id)*Math.PI*2,r=Math.sqrt(hash(id+7))*15;
  place(cx+Math.sin(angle)*r,cz+Math.cos(angle)*r,id,true);
 }
 // Establish the threshold first in the driver's view: paired loose groves,
 // not a clipped avenue, with crowns beside the opening and clear trunks.
 for(const [g,[cx,cz]]of [[-21,-144],[23,-143]].entries())for(let j=0;j<12;j++){
  yield;
  const id=2700+g*30+j,angle=hash(id)*Math.PI*2,r=Math.sqrt(hash(id+7))*9;
  place(cx+Math.sin(angle)*r,cz+Math.cos(angle)*r,id,j>7);
 }
 const main=p.journey.edges.find(e=>e.id==='main');
 for(let s=100,i=0;s<main.length-30;s+=32,i++){
  const q=sampleJourney(p,'main',s/main.length);
  for(const side of [-1,1])for(let j=0;j<2;j++){
   yield;
   const id=1100+i*9+(side+1)*2+j,offset=side*(13+j*10+hash(id)*7),along=(hash(id+17)-.5)*22;
   place(q.x+q.tz*offset+q.tx*along,q.z-q.tx*offset+q.tz*along,id,j===1);
  }
 }
 plantings.set(p,trees);return trees;
}
export function* buildSadHillPlacements(world,cx,cz){
 const size=world.size||64,out=[];
 for(const p of world.authored().near?.(cz*size,size)||[]){
  if(p.id!=='sad_hill')continue;
  if(!tiles.has(p)){
   const map=new Map();for(const t of yield* buildSadHillTrees(p,world)){const q=sitePoint(p,t.x,t.z),key=`${Math.floor((q.x+size/2)/size)},${Math.floor((q.z+size/2)/size)}`;if(!map.has(key))map.set(key,[]);map.get(key).push({...t,wx:q.x,wz:q.z,rotation:t.rotation+p.angle});}tiles.set(p,map);
  }
  for(const t of tiles.get(p).get(`${cx},${cz}`)||[]){yield;out.push({...t,x:t.wx-cx*size,z:t.wz-cz*size,y:world.groundHeightAt(t.wx,t.wz)-.035});}
 }return out;
}
