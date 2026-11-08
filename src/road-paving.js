// Deterministic pavement ownership. Level junctions share one surface instead
// of stacking ribbons; the same triangles are used by rendering and collision.
import {finishBuild} from './cooperative.js';
const cross=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);
export const roadPolygon=c=>{
 const ordered=[c.points[0],c.points[1],c.points[3],c.points[2]];
 // Junction fans are triangles encoded in the shared four-point cell format.
 // A zero-length clipping edge duplicates the remaining polygon on both sides
 // of the half plane, causing exponential fragments at overlapping turn lanes.
 return ordered.filter((p,i)=>{const previous=ordered[(i+3)%4];return Math.hypot(p[0]-previous[0],p[2]-previous[2])>1e-7;});
};
export const polygonArea=p=>{if(p.length<3)return 0;const o=p[0];return p.reduce((sum,v,i)=>{const q=p[(i+1)%p.length];return sum+(v[0]-o[0])*(q[2]-o[2])-(q[0]-o[0])*(v[2]-o[2]);},0)/2;};
const bounds=p=>({minX:Math.min(...p.map(q=>q[0])),maxX:Math.max(...p.map(q=>q[0])),minZ:Math.min(...p.map(q=>q[2])),maxZ:Math.max(...p.map(q=>q[2]))});
// Only explicit owners of immutable cutter points opt into memoization. Normal
// paving callers may mutate polygons between generator slices and stay uncached.
export function pavementBounds(points,cache){
 if(!cache)return bounds(points);
 const cached=cache.get(points);if(cached)return cached;
 const result=bounds(points);cache.set(points,result);return result;
}
const overlaps=(a,b)=>a.minX<b.maxX-1e-6&&a.maxX>b.minX+1e-6&&a.minZ<b.maxZ-1e-6&&a.maxZ>b.minZ+1e-6;
function halfPlane(poly,a,b,sign,inside,weld){
 const out=[];for(let i=0;i<poly.length;i++){
  const from=poly[(i+poly.length-1)%poly.length],to=poly[i],f=cross(a,b,from)*sign,t=cross(a,b,to)*sign,fi=inside?f>=-1e-8:f<=1e-8,ti=inside?t>=-1e-8:t<=1e-8;
  if(fi!==ti){const u=f/(f-t),q=from.map((v,k)=>v+(to[k]-v)*u);if(weld)q[1]=weld(q);out.push(q);}
  if(ti)out.push(to);
 }
 return out.filter((q,i)=>!i||Math.hypot(q[0]-out[i-1][0],q[2]-out[i-1][2])>1e-7);
}
export function roadIntersection(subject,clip){
 let p=subject;const area=polygonArea(clip);if(Math.abs(area)<1e-6)return[];const sign=Math.sign(area);
 for(let i=0;i<clip.length&&p.length>=3;i++)p=halfPlane(p,clip[i],clip[(i+1)%clip.length],sign,true);
 return p.length>=3&&Math.abs(polygonArea(p))>1e-6?p:[];
}
export function subtractRoadPolygon(subject,clip,weld){
 if(!roadIntersection(subject,clip).length)return[subject];
 let remaining=subject;const out=[],sign=Math.sign(polygonArea(clip));
 for(let i=0;i<clip.length&&remaining.length>=3;i++){
  const a=clip[i],b=clip[(i+1)%clip.length],part=halfPlane(remaining,a,b,sign,false,weld);
  if(part.length>=3&&Math.abs(polygonArea(part))>1e-6)out.push(part);
  remaining=halfPlane(remaining,a,b,sign,true,weld);
 }
 return out;
}
export function roadHeightOn(cell,q){
 // Same triangles/arithmetic, without temporary index arrays per height query.
 // Dense grass and junction clearance call this hundreds of thousands of times.
 const points=cell.points,c=points[2];
 for(let triangle=0;triangle<2;triangle++){
  const a=points[triangle],b=points[triangle?3:1],den=cross(a,b,c);if(Math.abs(den)<1e-9)continue;
  const u=cross(q,b,c)/den,v=cross(a,q,c)/den,w=1-u-v;
  if(Math.min(u,v,w)>-1e-5)return a[1]*u+b[1]*v+c[1]*w;
 }
 return null;
}
export function pavementTriangles(cell,points=cell.points,{weld=true}={}){
 let polygons=[roadPolygon({points})];
 for(const cutter of cell.pavementCuts||[]){
  const height=weld?q=>roadHeightOn(cutter,q)??q[1]:null;
  polygons=polygons.flatMap(poly=>subtractRoadPolygon(poly,roadPolygon(cutter),height));
 }
 return polygons.flatMap(p=>p.slice(1,-1).map((q,i)=>[p[0],q,p[i+2]])).filter(p=>Math.abs(polygonArea(p))>1e-6);
}

// Parking aprons and hall floors are part of the assembled destination too.
// Trim their thin asphalt tops around the designed carriageway instead of
// drawing a second nearly coplanar rectangle over the through road.
export function clipPavedArea(points,cells,boundsCache){
 return finishBuild(buildPavedArea(points,cells,boundsCache));
}
export function* buildPavedArea(points,cells,boundsCache){
 let polygons=[points];const box=bounds(points);
 let processed=0;
 for(const cell of cells){
  if(processed++%16===0)yield;
  if(!overlaps(box,pavementBounds(cell.points,boundsCache)))continue;
  const cutter=roadPolygon(cell),intersection=roadIntersection(points,cutter);
  if(!intersection.length||intersection.some(q=>Math.abs(q[1]-(roadHeightOn(cell,q)??Infinity))>.20))continue;
  polygons=polygons.flatMap(poly=>subtractRoadPolygon(poly,cutter,q=>roadHeightOn(cell,q)??q[1]));
 }
 return polygons.flatMap(p=>p.slice(1,-1).map((q,i)=>[p[0],q,p[i+2]])).filter(p=>Math.abs(polygonArea(p))>1e-6);
}
export function prepareRoadPaving(cells,highway){
 const grid=new Map(),ordered=[...cells].sort((a,b)=>({main:0,campus:1,exit:2,view:3}[a.role]??4)-({main:0,campus:1,exit:2,view:3}[b.role]??4));
 const keys=b=>{const out=[];for(let x=Math.floor(b.minX/32);x<=Math.floor(b.maxX/32);x++)for(let z=Math.floor(b.minZ/32);z<=Math.floor(b.maxZ/32);z++)out.push(x+','+z);return out;};
 const insert=cell=>{const b=bounds(cell.points);for(const key of keys(b)){if(!grid.has(key))grid.set(key,[]);grid.get(key).push({cell,b});}};
 if(highway){
  const zs=cells.flatMap(c=>c.points.map(p=>p[2])),min=Math.floor(Math.min(...zs)/2)*2,max=Math.ceil(Math.max(...zs)/2)*2;
  for(let z=min;z<max;z+=2){const a=highway(z),b=highway(z+2);if(!a||!b)continue;insert({edge:'highway',index:z/2,structure:'ground',points:[a[0],a.at(-1),b[0],b.at(-1)]});}
 }
 for(const cell of ordered){
  const b=bounds(cell.points),poly=roadPolygon(cell),seen=new Set(),cuts=[];
  for(const key of keys(b))for(const entry of grid.get(key)||[]){
   const other=entry.cell;if(seen.has(other)||!overlaps(b,entry.b))continue;seen.add(other);
   if(other.edge===cell.edge&&Math.abs(other.index-cell.index)<=1)continue;
   const overlap=roadIntersection(poly,roadPolygon(other));if(!overlap.length)continue;
   // Grade-separated crossings remain separate. Never hide a badly graded
   // intersection by clipping away an incompatible road or bridge.
   if(overlap.some(q=>{const a=roadHeightOn(cell,q),b=roadHeightOn(other,q);return a===null||b===null||Math.abs(a-b)>.20;}))continue;
   cuts.push(other);
  }
  if(cuts.length){cell.pavementCuts=cuts;cell.pavement=pavementTriangles(cell);}
  insert(cell);
 }
 return cells;
}
