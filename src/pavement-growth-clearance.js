import {buildCountyStreetPlan} from './county-street-plan.js';
import {finishBuild} from './cooperative.js';
import {createCooperativePlanCache} from './cooperative-plan-cache.js';

// Only queried while a terrain chunk is built. The weak key follows the
// existing bounded street-plan cache; there is no county-wide retained index.
export const PAVEMENT_GROWTH_REACH=8;
const BIN=4,indexes=new WeakMap();
const segmentDistance=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2],length=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(length||1)));return Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t);};
const contains=(polygon,x,z)=>{let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside;}return inside;};

export function createPavementGrowthClearance(plan){return finishBuild(buildPavementGrowthClearance(plan));}
export function* buildPavementGrowthClearance(plan){
 let cache=indexes.get(plan);if(!cache){cache=createCooperativePlanCache(1);indexes.set(plan,cache);}
 return yield* cache.build('index',()=>planPavementGrowth(plan));
}
function* planPavementGrowth(plan){
 const bins=new Map(),records=[];let processed=0;
 const insert=function*(record){
  records.push(record);const {minX,maxX,minZ,maxZ}=record;
  for(let z=Math.floor((minZ-PAVEMENT_GROWTH_REACH)/BIN);z<=Math.floor((maxZ+PAVEMENT_GROWTH_REACH)/BIN);z++)for(let x=Math.floor((minX-PAVEMENT_GROWTH_REACH)/BIN);x<=Math.floor((maxX+PAVEMENT_GROWTH_REACH)/BIN);x++){
   if(processed++%64===0)yield;
   const key=x+':'+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(record);
  }
 };
 const addPolygon=(polygon,deck=false)=>insert({polygon,deck,minX:Math.min(...polygon.map(p=>p[0])),maxX:Math.max(...polygon.map(p=>p[0])),minZ:Math.min(...polygon.map(p=>p[2])),maxZ:Math.max(...polygon.map(p=>p[2]))});
 for(const walk of plan.walks)for(const polygon of walk.polygons)yield* addPolygon(polygon);
 for(const polygon of plan.roadEdges??[])yield* addPolygon(polygon);
 // A sloping bridge shoulder can sit above the deck, or a tall clump
 // below it. Only fit near the deck height, leaving underpasses planted.
 for(const polygon of plan.decks??[]){
  const ys=polygon.map(p=>p[1]);
  yield* addPolygon(polygon,{min:Math.min(...ys)-6,max:Math.max(...ys)+2});
 }
 for(const path of plan.paths){const a=[path.a.x,0,path.a.z],b=[path.b.x,0,path.b.z],half=path.width/2;yield* insert({a,b,half,minX:Math.min(a[0],b[0])-half,maxX:Math.max(a[0],b[0])+half,minZ:Math.min(a[2],b[2])-half,maxZ:Math.max(a[2],b[2])+half});}
 const index={records:records.length,bins:bins.size,at(x,z,groundY){
  let distance=PAVEMENT_GROWTH_REACH;
  for(const record of bins.get(Math.floor(x/BIN)+':'+Math.floor(z/BIN))||[]){
   if(record.deck&&(groundY==null||groundY<record.deck.min||groundY>record.deck.max))continue;
   if(Math.hypot(Math.max(0,record.minX-x,x-record.maxX),Math.max(0,record.minZ-z,z-record.maxZ))>=distance)continue;
   if(record.polygon){if(contains(record.polygon,x,z))return 0;for(let i=0;i<record.polygon.length;i++)distance=Math.min(distance,segmentDistance(x,z,record.polygon[i],record.polygon[(i+1)%record.polygon.length]));}
   else distance=Math.min(distance,Math.max(0,segmentDistance(x,z,record.a,record.b)-record.half));
  }
  return distance;
 }};
 return index;
}

export function* buildCountyPavementGrowthClearance(world,ox,oz){
 if(!world.county)return null;
 const plan=yield* buildCountyStreetPlan(world,ox,oz);
 return yield* buildPavementGrowthClearance(plan);
}

/** Preserve roots and upright volume beside hard paving. Reserve height/wind
 * first, squeezing only lateral spread when possible. At the tightest edge,
 * seeded height budgets keep an irregular fringe instead of a mown flat band.
 * The near mesh uses the same instance; its tallest accent is included here. */
export function fitGrassClumpToPavement(scale,normal,distance,baseRadius=.82,accent=.5){
 const slope=Math.sqrt(Math.max(0,1-normal.y*normal.y));
 const width=baseRadius*Math.max(scale.x,scale.z),heightCoefficient=1.40*slope+.73,available=Math.max(0,distance-.035);
 if(width+heightCoefficient*scale.y<=available)return 1;
 const heightBudget=.52+.20*Math.max(0,Math.min(1,accent));
 scale.y=Math.min(scale.y,available*heightBudget/heightCoefficient);
 const factor=Math.min(1,Math.max(0,(available-heightCoefficient*scale.y)/Math.max(.001,width)));
 scale.x*=factor;scale.z*=factor;return factor;
}
