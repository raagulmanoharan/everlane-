import {highwayCrossSection} from './road-profile.js';
import {clipPavedArea,pavementBounds} from './road-paving.js';

// Only the outside of the joined pavement envelope gets gravel or a white
// edge. Shared same-grade junction aprons must not acquire an internal curb.
// The caller owns this small cache for one chunk build, then releases it.
export function countyExteriorCutters(world,cell,cache=new Map()){
  if(cache.has(cell.id))return cache.get(cell.id);
  const bounds=pavementBounds(cell.points,cache),zs=cell.points.map(p=>p[2]);
  const minX=bounds.minX-2,maxX=bounds.maxX+2,minZ=bounds.minZ-2,maxZ=bounds.maxZ+2;
  const cuts=(world.county?.cellsNear(cell.center.x,cell.center.z,cell.width+18)||[]).filter(c=>{
    if(c.id===cell.id||c.edge===cell.edge)return false;
    const bounds=pavementBounds(c.points,cache);
    return bounds.maxX>minX&&bounds.minX<maxX&&bounds.maxZ>minZ&&bounds.minZ<maxZ;
  });
  if(world.highwayActive?.(cell.center.z)&&Math.abs(cell.center.x-world.roadCenter(cell.center.z))<world.roadHalfWidth(cell.center.z)+cell.width+4){
    const min=Math.floor(Math.min(...zs)/4)*4-4,max=Math.max(...zs)+4;
    for(let z=min;z<max;z+=4){const a=highwayCrossSection(world,z),b=highwayCrossSection(world,z+4);cuts.push({points:[a[0],a.at(-1),b[0],b.at(-1)]});}
  }
  cache.set(cell.id,cuts);return cuts;
}

export function clipCountyExterior(world,cell,faces,cache){
  // One chunk generator owns this map. Cell-ID cutter lists and point-array
  // bounds use disjoint keys; neither cache survives the chunk build.
  cache ||= new Map();
  const cuts=countyExteriorCutters(world,cell,cache);
  return faces.flatMap(p=>clipPavedArea(p.length===4?[p[0],p[1],p[3],p[2]]:p,cuts,cache));
}
