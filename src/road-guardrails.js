import {localRoadPoint} from './destination-road-network.js';

export const BEND_RAIL_CURVATURE=1/650;
export const SHARP_SITE_BEND=1/60;
const SHARP_RUNOUT=10;

export function sharpSiteBends(edge){
 if(edge.id!=='main'&&edge.id!=='exit')return [[],[]];
 const p=edge.points,out=[[],[]];
 // A multi-station radius ignores single-point tangent noise at a splice.
 for(let i=3;i<p.length-3;i++){
  const a=p[i-3],b=p[i],c=p[i+3];
  if(roadCurvature(a,b,c)<SHARP_SITE_BEND)continue;
  const turn=(b.x-a.x)*(c.z-b.z)-(b.z-a.z)*(c.x-b.x);
  // The path bends toward one shoulder; the opposite one catches an overshoot.
  const runs=out[turn>0?0:1],start=Math.max(0,b.s-SHARP_RUNOUT),end=Math.min(edge.length,b.s+SHARP_RUNOUT);
  if(runs.length&&runs.at(-1)[1]>=start)runs.at(-1)[1]=end;
  else runs.push([start,end]);
 }
 return out;
}


export function roadCurvature(a,b,c){
 const ab=Math.hypot(b.x-a.x,b.z-a.z),bc=Math.hypot(c.x-b.x,c.z-b.z),ac=Math.hypot(c.x-a.x,c.z-a.z);
 return 2*Math.abs((b.x-a.x)*(c.z-b.z)-(b.z-a.z)*(c.x-b.x))/(ab*bc*ac||1);
}

/** Protect bends on access roads, not just elevated bridge decks. Junction
 * openings follow the complete connecting pavement, including photo turnouts. */
export function prepareJourneyRails(plan,cells){
 const hazards=new Map(),indices=new Map(),sharp=new Map(),world=plan.journey.world;
 for(const edge of plan.journey.edges){
  const stations=[];
  for(let i=1;i<edge.points.length-1;i++){
   const a=edge.points[i-1],b=edge.points[i],c=edge.points[i+1];
   if(roadCurvature(a,b,c)>BEND_RAIL_CURVATURE||Math.abs(c.y-a.y)/(Math.hypot(c.x-a.x,c.z-a.z)||1)>.05)stations.push(b.s);
  }
  hazards.set(edge.id,stations);indices.set(edge.id,0);sharp.set(edge.id,sharpSiteBends(edge));
 }
 for(const cell of cells){
  const local=localRoadPoint(plan,cell.center.x,cell.center.z),outside=Math.abs(local.x)>plan.width/2+12||local.z< -plan.depth/2-16||local.z>plan.depth/2+16;
  const stations=hazards.get(cell.edge);let i=indices.get(cell.edge);while(i<stations.length&&stations[i]<cell.fromS-20)i++;indices.set(cell.edge,i);
  // Start the seaward run at the mouth. The receiving-road clearance below
  // keeps the merging side open until the pavements actually separate.
  const coastalEdge=['keeper_pier','last_mile_overlook'].includes(plan.id)&&cell.role==='main';
  const protectedRoad=cell.structure==='deck'||outside&&(coastalEdge||i<stations.length&&stations[i]<=cell.toS+20);
  cell.rails=[false,false];
  const bend=sharp.get(cell.edge);
  for(let side=0;side<2;side++){
   if(!protectedRoad&&!bend[side].some(([start,end])=>end>cell.fromS&&start<cell.toS))continue;
   const a=cell.points[side],b=cell.points[side+2],samples=[a,a.map((v,k)=>(v+b[k])/2),b];
   const blocked=samples.some(([x,y,z])=>{
    if(world&&Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)+2.5&&Math.abs(y-world.roadHeight(z))<1)return true;
    const q=localRoadPoint(plan,x,z),cx=Math.floor(q.x/64),cz=Math.floor(q.z/64);
    for(let ix=cx-1;ix<=cx+1;ix++)for(let iz=cz-1;iz<=cz+1;iz++)for(const seg of plan.journey.grid?.get(ix+','+iz)||[]){
     if(seg.edge===cell.edge)continue;
     const dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z,t=Math.max(0,Math.min(1,((q.x-seg.a.x)*dx+(q.z-seg.a.z)*dz)/(dx*dx+dz*dz||1)));
     if(Math.hypot(q.x-seg.a.x-dx*t,q.z-seg.a.z-dz*t)<seg.width/2+1&&Math.abs(y-(seg.a.y+(seg.b.y-seg.a.y)*t+.055))<.5)return true;
    }
    return false;
   });
   cell.rails[side]=!blocked;
  }
 }
 return cells;
}
