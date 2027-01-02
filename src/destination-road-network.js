// Shared designed-road data. Coordinates in an edge are site-local X/Z and
// world-space Y. Decks remain separate from the terrain heightfield.
import {prepareRoadPaving} from './road-paving.js';
import {prepareJourneyRails} from './road-guardrails.js';
import {roadEndFinish,roadContactSurface} from './road-endings.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const ROAD_SURFACE_OFFSET=.055;
export const ROAD_DECK_THICKNESS=1.2;
const cellCache=new WeakMap();

export function localRoadPoint(p,x,z){const dx=x-p.x,dz=z-p.z;return{x:p.c*dx-p.s*dz,z:p.s*dx+p.c*dz};}
export function worldRoadPoint(p,x,z){return{x:p.x+x*p.c+z*p.s,z:p.z-x*p.s+z*p.c};}

function projected(a,b,x,z){
 const dx=b.x-a.x,dz=b.z-a.z,run=Math.hypot(dx,dz)||1;
 const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(run*run));
 const qx=mix(a.x,b.x,t),qz=mix(a.z,b.z,t);
 return{x:qx,z:qz,y:mix(a.y,b.y,t),s:mix(a.s,b.s,t),t,tx:dx/run,tz:dz/run,distance:Math.hypot(x-qx,z-qz),lateral:(x-qx)*dz/run-(z-qz)*dx/run};
}

// Neighbouring grass roots and terrain vertices repeat the same nine grid
// lookups. Retain at most 8 x 8 local windows per indexed network. Preserve
// bucket order (including repeated boundary segments) for tied deck heights.
// Reindexing creates a new grid and drops its predecessor's windows.
const windows=new WeakMap();
function roadWindow(grid,cx,cz){
 const cache=windows.get(grid),slot=(cx&7)*8+(cz&7),entry=cache?.[slot];
 if(entry&&entry.cx===cx&&entry.cz===cz)return entry.segments;
 const segments=entry?.segments||[];
 segments.length=0;
 for(let ix=cx-1;ix<=cx+1;ix++)for(let iz=cz-1;iz<=cz+1;iz++){
  const bucket=grid.get(ix+','+iz);
  if(bucket)for(const segment of bucket)segments.push(segment);
 }
 if(cache)cache[slot]={cx,cz,segments};
 return segments;
}

// Low plants need only the nearest pavement edge within their wind envelope.
// A 16 m bin is contained in one 64 m query cell. Filter the same ordered
// segments once for nearby roots, retaining ties at junctions and bridges.
// Four adjacent tiles fit the fixed window. Reindexing drops the old bins.
const vergeBins=new WeakMap();
export function vergeClearance(plan,x,z){
 const grid=plan.journey?.grid;if(!grid)return Infinity;
 let bins=vergeBins.get(grid);
 if(!bins){
  const radius=8+Math.max(...plan.journey.edges.map(e=>e.width*.5));
  bins={radius,slots:Array.from({length:256})};vergeBins.set(grid,bins);
 }
 const ix=Math.floor(x/16),iz=Math.floor(z/16),slot=(ix&15)*16+(iz&15);
 let cell=bins.slots[slot];
 if(!cell||cell.ix!==ix||cell.iz!==iz){
  const r=bins.radius,x0=ix*16-r,x1=(ix+1)*16+r,z0=iz*16-r,z1=(iz+1)*16+r;
  const segments=[];
  for(const q of roadWindow(grid,ix>>2,iz>>2)){
   const {a,b}=q;
   if(Math.max(a.x,b.x)<x0||Math.min(a.x,b.x)>x1||
      Math.max(a.z,b.z)<z0||Math.min(a.z,b.z)>z1)continue;
   segments.push(q);
  }
  cell=bins.slots[slot]={ix,iz,segments};
 }
 let best=bins.radius*bins.radius,half=0;
 for(const seg of cell.segments){
  const {a,b}=seg,dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1));
  const d=(x-(a.x+dx*t))**2+(z-(a.z+dz*t))**2;
  if(d<best){best=d;half=seg.width*.5;}
 }
 return half?Math.sqrt(best)-half:Infinity;
}

export function indexRoadNetwork(network){
 const grid=new Map();
 for(const edge of network.edges)for(let i=1;i<edge.points.length;i++){
  const a=edge.points[i-1],b=edge.points[i],segment={a,b,edge:edge.id,width:edge.width,structure:edge.structure,deckThickness:edge.deckThickness||ROAD_DECK_THICKNESS,index:i-1};
  for(let x=Math.floor(Math.min(a.x,b.x)/64);x<=Math.floor(Math.max(a.x,b.x)/64);x++)for(let z=Math.floor(Math.min(a.z,b.z)/64);z<=Math.floor(Math.max(a.z,b.z)/64);z++){
   const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(segment);
  }
 }
 windows.set(grid,Array.from({length:64}));
 Object.defineProperty(network,'grid',{value:grid,configurable:true});return network;
}

/** A road crossing is not a junction unless an endpoint is attached there.
 * Explicit connection nodes split graph arcs without splitting the compatible
 * full-length sampled edges used by the renderer and authored fixtures. */
export function connectRoadNetwork(p,network,{intersections=true}={}){
 const nodes=[],tolerance=.12;
 const nodeFor=(point,kind='junction')=>{
  let n=nodes.find(n=>distance(n,point)<tolerance&&Math.abs(n.y-point.y)<tolerance);
  if(!n){const w=worldRoadPoint(p,point.x,point.z);n={id:`${p.id}:road:${nodes.length}`,kind,x:point.x,y:point.y,z:point.z,worldX:w.x,worldZ:w.z};nodes.push(n);}
  if(kind==='highway'||(kind==='campus'&&n.kind!=='highway')||(kind==='view'&&n.kind==='junction'))n.kind=kind;
  return n;
 };
 for(const edge of network.edges){
  const first=edge.points[0],last=edge.points.at(-1),from=nodeFor(first,edge.id==='main'?'highway':edge.id==='campus'?'campus':'junction'),to=nodeFor(last,edge.id==='exit'?'highway':edge.id==='main'||edge.id==='campus'?'campus':edge.role==='view'?'view':'junction');
  edge.from=from.id;edge.to=to.id;edge.connections=[{node:from.id,s:0},{node:to.id,s:edge.length}];edge.bidirectional=true;
 }
 // Level street intersections are actual graph decisions too. Search shared
 // grid cells once per completed network, never during coarse terrain siting.
 if(intersections){
  const grid=new Map(),checked=new Set();
  for(const edge of network.edges)for(let i=1;i<edge.points.length;i++){
   const a=edge.points[i-1],b=edge.points[i];if(a.structure==='deck'||b.structure==='deck')continue;
   const current={a,b,edge,id:edge.id+':'+i};
   for(let x=Math.floor(Math.min(a.x,b.x)/64);x<=Math.floor(Math.max(a.x,b.x)/64);x++)for(let z=Math.floor(Math.min(a.z,b.z)/64);z<=Math.floor(Math.max(a.z,b.z)/64);z++){
    const key=x+','+z,bucket=grid.get(key)||[];
    for(const other of bucket){
     if(other.edge===edge)continue;
     const pair=other.id+'|'+current.id;if(checked.has(pair))continue;checked.add(pair);
     const dx=b.x-a.x,dz=b.z-a.z,ex=other.b.x-other.a.x,ez=other.b.z-other.a.z,den=dx*ez-dz*ex;if(Math.abs(den)<1e-8)continue;
     const ox=other.a.x-a.x,oz=other.a.z-a.z,t=(ox*ez-oz*ex)/den,u=(ox*dz-oz*dx)/den;
     if(t<0||t>1||u<0||u>1)continue;
     const y=mix(a.y,b.y,t),otherY=mix(other.a.y,other.b.y,u);if(Math.abs(y-otherY)>.12)continue;
     const node=nodeFor({x:a.x+dx*t,z:a.z+dz*t,y:(y+otherY)/2});
     if(!edge.connections.some(v=>v.node===node.id))edge.connections.push({node:node.id,s:mix(a.s,b.s,t)});
     if(!other.edge.connections.some(v=>v.node===node.id))other.edge.connections.push({node:node.id,s:mix(other.a.s,other.b.s,u)});
    }
    bucket.push(current);grid.set(key,bucket);
   }
  }
 }
 // Attach only endpoint nodes, with compatible height. This deliberately does
 // not weld a bridge to the lower road merely because their X/Z intersects.
 for(const node of nodes)for(const edge of network.edges){
  if(edge.connections.some(c=>c.node===node.id))continue;
  let nearest=null;
  for(let i=1;i<edge.points.length;i++){const q=projected(edge.points[i-1],edge.points[i],node.x,node.z);if(q.distance<tolerance&&Math.abs(q.y-node.y)<tolerance&&(!nearest||q.distance<nearest.distance))nearest=q;}
  if(nearest)edge.connections.push({node:node.id,s:nearest.s});
 }
 const arcs=[];
 for(const edge of network.edges){
  edge.connections.sort((a,b)=>a.s-b.s||a.node.localeCompare(b.node));
  const joins=edge.connections.filter((v,i,a)=>!i||v.s-a[i-1].s>.01);
  for(let i=1;i<joins.length;i++)arcs.push({id:`${edge.id}:${i-1}`,edgeId:edge.id,from:joins[i-1].node,to:joins[i].node,s0:joins[i-1].s,s1:joins[i].s,bidirectional:true});
 }
 for(const junction of network.junctions){
  const q=localRoadPoint(p,junction.x,junction.z),node=nodes.find(n=>n.kind==='highway'&&distance(n,q)<.2&&Math.abs(n.y-junction.y)<.2);
  if(node){junction.node=node.id;junction.edge=network.edges.find(e=>e.from===node.id||e.to===node.id)?.id;}
 }
 network.nodes=nodes;network.graph={nodes,edges:arcs};
 network.primaryItinerary=network.edges.filter(e=>['main','campus','exit'].includes(e.id)).map(e=>({edge:e.id,direction:1}));
 return network;
}

export function roadSurfaceCandidates(p,x,z,{worldSpace=false}={}){
 if(worldSpace)({x,z}=localRoadPoint(p,x,z));
 const grid=p.journey?.grid;if(!grid)return[];
 const cx=Math.floor(x/64),cz=Math.floor(z/64),seen=new Set(),candidates=[];
 for(const seg of roadWindow(grid,cx,cz)){
  const id=seg.edge+':'+seg.index;if(seen.has(id))continue;seen.add(id);
  const q=projected(seg.a,seg.b,x,z),structure=(seg.a.structure==='deck'||seg.b.structure==='deck')?'deck':'ground';
  candidates.push({...q,edge:seg.edge,width:seg.width,structure,deckThickness:seg.deckThickness,surfaceY:q.y+ROAD_SURFACE_OFFSET,underY:q.y+ROAD_SURFACE_OFFSET-seg.deckThickness,cell:id});
 }
 candidates.sort((a,b)=>a.distance-b.distance||a.edge.localeCompare(b.edge)||a.s-b.s);
 // Adjacent samples describe the same candidate surface. Preserve separate
 // arcs at a self crossing, even when they belong to the same authored edge.
 const out=[];for(const q of candidates)if(!out.some(v=>v.edge===q.edge&&Math.abs(v.s-q.s)<12&&Math.abs(v.y-q.y)<1))out.push(q);
 return out;
}

/** Allocation-bounded hot path for terrain/vegetation sampling. Only the
 * winning segment becomes an object; no candidate array, sorting or Set. */
export function nearestRoadSurface(p,x,z,{structure=null,height=null,worldSpace=false}={}){
 if(worldSpace)({x,z}=localRoadPoint(p,x,z));
 const grid=p.journey?.grid;if(!grid)return null;
 const cx=Math.floor(x/64),cz=Math.floor(z/64);let winner=null,bestDistance=Infinity,bestHeight=Infinity;
 let bestT,bestX,bestZ,bestY,bestKind;
 // Only compare squared distances inside this loop. Height-directed queries
 // still rank stacked decks independently within the 1 mm vertical tolerance.
 for(const seg of roadWindow(grid,cx,cz)){
   const kind=(seg.a.structure==='deck'||seg.b.structure==='deck')?'deck':'ground';if(structure&&kind!==structure)continue;
   const {a,b}=seg,dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(den||1));
   const qx=a.x+dx*t,qz=a.z+dz*t,d=(x-qx)**2+(z-qz)**2;
   if(height===null&&d>=bestDistance)continue;
   const y=mix(a.y,b.y,t),dy=height===null?0:Math.abs(y-height);
   let better=d<bestDistance;
   if(height!==null&&winner){
    const inside=d<=(seg.width/2+2)**2,previousInside=bestDistance<=(winner.width/2+2)**2;
    if(inside!==previousInside)better=inside;
    else if(inside)better=dy<bestHeight-.001||(Math.abs(dy-bestHeight)<.001&&d<bestDistance);
   }
   if(!better)continue;
   winner=seg;bestDistance=d;bestHeight=dy;
   bestT=t;bestX=qx;bestZ=qz;bestY=y;bestKind=kind;
 }
 if(!winner)return null;
 const {a,b,width,edge,deckThickness,index}=winner,dx=b.x-a.x,dz=b.z-a.z,run=Math.sqrt(dx*dx+dz*dz)||1;
 return {distance:Math.hypot(x-bestX,z-bestZ),x:bestX,z:bestZ,y:bestY,s:mix(a.s,b.s,bestT),width,edge,
  tx:dx/run,tz:dz/run,lateral:(x-bestX)*dz/run-(z-bestZ)*dx/run,structure:bestKind,
  deckThickness,surfaceY:bestY+ROAD_SURFACE_OFFSET,underY:bestY+ROAD_SURFACE_OFFSET-deckThickness,cell:edge+':'+index};
}

// The first centreline station meets the *edge* of the receiving road.
// A full-width cross section there used to leave a square 4 m lip in the
// grass and paint two coincident lane lines. Ease the outside shoulder back
// to the verge. The road graph stays put. Paving and Jolt share every vertex.
function flareEntrance(p,station){
 const road=p.journey.world,gate=p.journey.junctions?.find(j=>j.edge==='main');
 if(!gate||!road?.highwayProfile||!road.county)return;
 const outside=gate.side<0?'left':'right';
 const bank=gate.side<0?0:-1;
 const travel=Math.sign(station[0].center[2]-station[1].center[2]);
 if(!travel)return;
 for(const row of station){
  const s=row.source.s;
  if(s>=14||row.source.structure==='deck')break;
  const rim=row[outside],t=clamp(s/14),ease=(1-t)**2;
  const z=rim[2]+travel*ease*8;
  const shoulder=road.highwayProfile(z)?.at(bank);
  if(!shoulder)break;
  const original=gate.side*(rim[0]-road.roadCenter(rim[2]))-road.roadHalfWidth(rim[2]);
  const reach=original*(1-ease);
  row[outside]=[shoulder[0]+gate.side*reach,mix(rim[1],shoulder[1],ease),z];
 }
}
export function roadCells(p,{deckOnly=false}={}){
 const cached=cellCache.get(p.journey);if(cached)return deckOnly?cached.deck:cached.all;
 const cells=[];
 for(const edge of p.journey.edges){
  const points=edge.points,half=edge.width/2;
  const station=points.map((v,i)=>{
   const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],run=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=Number.isFinite(v.tz)?v.tz:(b.z-a.z)/run,nz=Number.isFinite(v.tx)?-v.tx:-(b.x-a.x)/run;
   const left=worldRoadPoint(p,v.x+nx*half,v.z+nz*half),right=worldRoadPoint(p,v.x-nx*half,v.z-nz*half),center=worldRoadPoint(p,v.x,v.z);
   return{left:[left.x,v.y+ROAD_SURFACE_OFFSET,left.z],right:[right.x,v.y+ROAD_SURFACE_OFFSET,right.z],center:[center.x,v.y+ROAD_SURFACE_OFFSET,center.z],source:v};
  });
  const main=edge.id==='main'&&p.journey.world?.county;
  const gate=main&&p.journey.junctions?.find(j=>j.edge==='main');
  if(main)flareEntrance(p,station);
  for(let i=1;i<station.length;i++){
   const a=station[i-1],b=station[i],structure=(a.source.structure==='deck'||b.source.structure==='deck')?'deck':'ground';
   const thickness=edge.deckThickness||ROAD_DECK_THICKNESS,points=[a.left,a.right,b.left,b.right];
   cells.push({id:`${p.id}:${edge.id}:${i-1}`,edge:edge.id,edgeId:edge.id,headland:p.headland,index:i-1,fromS:a.source.s,toS:b.source.s,station:(a.source.s+b.source.s)/2,points,centers:[a.center,b.center],center:{x:(a.center[0]+b.center[0])/2,y:(a.center[1]+b.center[1])/2,z:(a.center[2]+b.center[2])/2},structure,deckThickness:thickness,underY:Math.min(...points.map(q=>q[1]))-thickness,width:edge.width,role:edge.role,surface:edge.surface,targetSpeed:edge.targetSpeed??(edge.role==='campus'?5:12)});
   if(main&&a.source.s<115&&structure==='ground'){
    const road=p.journey.world,[x,,z]=a.center;
    if(Math.abs(x-road.roadCenter(z))<road.roadHalfWidth(z)+half+1){
     const cell=cells.at(-1);
     cell.sharedMouth=true;
     // Carry just the outside edge around a diverging paved mouth.
     // The inside edge and centreline still overlap the main carriageway.
     if(gate&&edge.surface!=='gravel'&&edge.surface!=='dirt')
      cell.outerMark=gate.side<0?0:1;
    }
   }
  }
 }
 prepareJourneyRails(p,cells);
 for(const cell of cells){
  const edge=p.journey.edges.find(e=>e.id===cell.edge);
  if(edge.mudEnd&&cell.toS>edge.mudEnd.start){cell.finish=[roadEndFinish(edge,cell.fromS),roadEndFinish(edge,cell.toS)];cell.surface=roadContactSurface(edge,cell.station);}
 }
 prepareRoadPaving(cells,p.journey.world?.highwayProfile?.bind(p.journey.world));
 const entry={all:cells,deck:cells.filter(c=>c.structure==='deck')};cellCache.set(p.journey,entry);return deckOnly?entry.deck:entry.all;
}
