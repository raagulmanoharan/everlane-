import {highwayCrossSection} from './road-profile.js';
import {clipPavedArea} from './road-paving.js';

// Only the outside of the joined pavement envelope gets gravel or a white
// edge. Shared same-grade junction aprons must not acquire an internal curb.
// The caller owns this small cache for one chunk build, then releases it.
export function countyExteriorCutters(world,cell,cache=new Map()){
  if(cache.has(cell.id))return cache.get(cell.id);
  const xs=cell.points.map(p=>p[0]),zs=cell.points.map(p=>p[2]);
  const minX=Math.min(...xs)-2,maxX=Math.max(...xs)+2,minZ=Math.min(...zs)-2,maxZ=Math.max(...zs)+2;
  const cuts=(world.county?.cellsNear(cell.center.x,cell.center.z,cell.width+18)||[]).filter(c=>
    c.id!==cell.id&&c.edge!==cell.edge&&
    Math.max(...c.points.map(p=>p[0]))>minX&&Math.min(...c.points.map(p=>p[0]))<maxX&&
    Math.max(...c.points.map(p=>p[2]))>minZ&&Math.min(...c.points.map(p=>p[2]))<maxZ);
  if(world.highwayActive?.(cell.center.z)&&Math.abs(cell.center.x-world.roadCenter(cell.center.z))<world.roadHalfWidth(cell.center.z)+cell.width+4){
    const min=Math.floor(Math.min(...zs)/4)*4-4,max=Math.max(...zs)+4;
    for(let z=min;z<max;z+=4){const a=highwayCrossSection(world,z),b=highwayCrossSection(world,z+4);cuts.push({points:[a[0],a.at(-1),b[0],b.at(-1)]});}
  }
  cache.set(cell.id,cuts);return cuts;
}

export function clipCountyExterior(world,cell,faces,cache){
  const cuts=countyExteriorCutters(world,cell,cache);
  return faces.flatMap(p=>clipPavedArea(p.length===4?[p[0],p[1],p[3],p[2]]:p,cuts));
}
