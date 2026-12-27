import Alea from 'alea';
import {nearestJourney,sampleJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
import {finishBuild} from './cooperative.js';

// NS-11 is a forest composition, not a bespoke tree sculpture. These roots
// enter the normal EZ Tree worker / full-detail / impostor pipeline.
const plantings=new WeakMap(),tilePlans=new WeakMap();
export function oldGrowthPlanting(plan,seed){return finishBuild(buildOldGrowthPlanting(plan,seed));}
export function* buildOldGrowthPlanting(plan,seed){
 if(plantings.has(plan))return plantings.get(plan);
 const random=Alea('old-growth-forest-v1',String(seed)),trees=[];
 const place=(x,z,roadside=false)=>{
  const lane=nearestJourney(plan,x,z);
  if(lane&&lane.distance<lane.width/2+7)return;
  if(plan.journey.stops.some(s=>Math.abs(x-s.x)<16&&Math.abs(z-s.z)<13))return;
  if(Math.abs(x-plan.campus.photo.x)<18&&Math.abs(z-plan.campus.photo.z)<15)return;
  if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<12))return;
  const young=!roadside&&random()<.18,pick=random(),preset=pick<.53?'Oak Large':pick<.79||lane&&lane.distance<24?'Ash Large':'Pine Large';
  const height=young?19+random()*8:31+random()*14;
  trees.push({id:`hollow_grove:forest:${trees.length}`,x,z,preset,height,scale:height/10,rotation:random()*Math.PI*2,forest:1,conifers:preset.startsWith('Pine')?1:0});
 };
 // Prioritise irregular verge groups. Their crowns meet above the road, but
 // their solid trunks and low branches leave the full driving surface clear.
 for(const edge of plan.journey.edges){
  if(edge.optional)continue;
  for(let s=72;s<edge.length-25;s+=22+random()*13){
   const q=sampleJourney(plan,edge.id,s/edge.length);
   for(const side of [-1,1]){
    yield;
    const offset=side*(12+random()*8),along=(random()-.5)*12;
    place(q.x+q.tz*offset+q.tx*along,q.z-q.tx*offset+q.tz*along,true);
   }
  }
 }
 // Jittered interior stands fill the spaces behind the verges. Several age
 // classes avoid a uniform plantation roof; all trunks are ordinary EZ trees.
 for(let z=-158;z<162;z+=24)for(let x=-150;x<155;x+=24){yield;place(x+(random()-.5)*18,z+(random()-.5)*18);}
 plantings.set(plan,trees);return trees;
}

export function* buildOldGrowthPlacements(world,cx,cz){
 const size=world.size||64,ox=cx*size,oz=cz*size,trees=[];
 for(const plan of world.authored().near?.(oz,size)||[]){
  if(plan.placement.context!=='old_growth')continue;
  let tiles=tilePlans.get(plan);
  if(!tiles){
   tiles=new Map();
   for(const t of yield* buildOldGrowthPlanting(plan,world.seed)){
    const p=sitePoint(plan,t.x,t.z),key=`${Math.floor((p.x+size/2)/size)},${Math.floor((p.z+size/2)/size)}`;
    if(!tiles.has(key))tiles.set(key,[]);
    tiles.get(key).push({...t,wx:p.x,wz:p.z,rotation:t.rotation+plan.angle});
   }
   tilePlans.set(plan,tiles);
  }
  for(const t of tiles.get(`${cx},${cz}`)||[]){
   yield;
   // Heights come from the same relieved terrain as the road shoulders.
   if(Math.abs(t.wx-world.roadCenter(t.wz))<world.roadHalfWidth(t.wz)+16||world.waterAt(t.wx,t.wz))continue;
   trees.push({...t,x:t.wx-ox,z:t.wz-oz,y:world.groundHeightAt(t.wx,t.wz)-.06});
  }
 }
 return trees;
}

export function buildOldGrowthGrove(t){
 const {root,plan,world,lamp,box,metal}=t,p=plan.journey?plan:world.authored().plan('hollow_grove');
 const forest=oldGrowthPlanting(p,world.seed);
 // Small, ordinary fixtures mark a stopping place, without a monumental gate.
 lamp(20,68,3.4);lamp(44,64,3.4);t.bench(41,63);
 // Cedar shelter back and posts behind the seat, clear of the photo spur.
 t.solid(41.6,1,63.65,2.9,2,.44);
 box(44,.8,65,.09,1.6,.09,metal);box(44,1.25,64.94,.32,.18,.035,t.blue);
 root.userData.authoredPlants=[];
 const random=Alea('old-growth-understory-v1',String(world.seed));
 for(let i=0;i<600;i++){
  const x=(random()-.5)*304,z=(random()-.5)*320,lane=nearestJourney(p,x,z);
  if(lane&&lane.distance<lane.width/2+1.8||Math.abs(x-35)<17&&Math.abs(z-58)<14)continue;
  root.userData.authoredPlants.push({x,z,kind:i%4?'fern':'shrub',size:1.1+random()*1.1});
 }
 root.userData.grove={representation:'native EZ Tree forest',trees:forest.length,heightRange:[Math.min(...forest.map(t=>t.height)),Math.max(...forest.map(t=>t.height))]};
}
