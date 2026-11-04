import {roadSurfaceCandidates} from './destination-road-network.js';
import {roadPolygon} from './road-paving.js';

// Circumscribed footprints include the concrete feet, rear braces and ladder,
// not just the much narrower steel posts. The high print may overhang land;
// these ground-level fixtures must leave the whole road and a 1.5 m verge free.
export function billboardSupportFootprints(clue,width){
 const co=Math.cos(clue.angle),si=Math.sin(clue.angle);
 return [[-width*.32,.6,Math.hypot(.95,1.4)],[width*.32,.6,Math.hypot(.95,1.4)],[width*.44,.75,.4]].map(([x,z,radius])=>({x:clue.x+x*co+z*si,z:clue.z-x*si+z*co,radius}));
}

function polygonClearance(x,z,polygon){
 let inside=false,distance=Infinity;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[j],b=polygon[i],dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)));
  distance=Math.min(distance,Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t));
  if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside;
 }
 return inside?0:distance;
}

/** One-time clue admission, using each actual road rather than its entrance.
 * County cells include junction aprons; authored candidates retain distinct
 * paths at crossings. No terrain, clue or renderer query can recurse here. */
export function createClueRoadQuery(world,plans,{countyCellsAt}={}){
 return (x,z)=>{
  let nearest={clearance:Math.abs(x-world.roadCenter(z))-world.roadHalfWidth(z),road:'trunk'};
  for(const p of plans){
   const b=p.journey.worldBounds;
   if(b&&(x<b.minX-32||x>b.maxX+32||z<b.minZ-32||z>b.maxZ+32))continue;
   for(const q of roadSurfaceCandidates(p,x,z,{worldSpace:true})){
    const clearance=q.distance-q.width/2;if(clearance<nearest.clearance)nearest={clearance,road:p.id+':'+q.edge};
   }
  }
  const cells=countyCellsAt?.(x,z)||world.county?.cellItemsNear(x,z,8,false,{profiled:false})||[];
  for(const c of cells){const clearance=polygonClearance(x,z,roadPolygon(c));if(clearance<nearest.clearance)nearest={clearance,road:c.edgeId||c.edge||c.id};}
  return nearest;
 };
}

export function billboardRoadObstruction(clue,width,roadAt,verge=1.5){
 for(const footprint of billboardSupportFootprints(clue,width)){
  const q=roadAt(footprint.x,footprint.z),required=footprint.radius+verge;
  if(q.clearance<required)return{...q,footprint,required};
 }
 return null;
}

/** Persisted clues need the same admission after a road-network revision.
 * Keep valid addresses byte-for-byte. Invalid ones move a short distance away
 * from their reading lane, with bounded along-road alternatives, retaining
 * orientation and the actual advertised destination. Nothing is hidden. */
export function clearBillboardRoads(clues,{widthFor,roadAt,heightAt,validPoint=()=>true}){
 return clues.map(clue=>{
  if(clue.kind!=='billboard')return clue;
  const width=widthFor(clue);
  if(!billboardRoadObstruction(clue,width,roadAt))return clue;
  let dx=clue.roadEye?clue.x-clue.roadEye.x:clue.side||1,dz=clue.roadEye?clue.z-clue.roadEye.z:0;
  const length=Math.hypot(dx,dz)||1;dx/=length;dz/=length;
  for(let n=0;n<32;n++){
   const away=8*(1+Math.floor(n/5)),along=[0,12,-12,24,-24][n%5],x=clue.x+dx*away-dz*along,z=clue.z+dz*away+dx*along;
   if(!validPoint(x,z))continue;
   const y=heightAt(x,z),co=Math.cos(clue.angle),si=Math.sin(clue.angle),footHeights=[-width*.32,width*.32].map(v=>heightAt(x+co*v,z-si*v)-y);
   if(!Number.isFinite(y)||footHeights.some(v=>!Number.isFinite(v)||Math.abs(v)>4.5))continue;
   const candidate={...clue,x,y,z,footHeights};
   if(billboardSupportFootprints(candidate,width).some(p=>!validPoint(p.x,p.z))||billboardRoadObstruction(candidate,width,roadAt))continue;
   return candidate;
  }
  throw new Error(`No road-clear billboard position within bounded search: ${clue.id}`);
 });
}
