import {createCooperativePlanCache} from './cooperative-plan-cache.js';
import {worksSurface,onAlderApron} from './crosstown-street.js';
import {civicSurface,civicAt,civicLanePolygons} from './civic-spaces.js';
import {countyBuildingMassing} from './county-building-massing.js';
import {roadPolygon,polygonArea,subtractRoadPolygon} from './road-paving.js';

// Shared between rendering and vegetation clearance. Bounded tile cache, never
// a district-wide scan for each grass blade.
const plans=new WeakMap();
const nearSegment=(x,z,a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z,length=dx*dx+dz*dz;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(length||1)));
  return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
};
const point=(lot,x,z)=>({x:lot.x+Math.cos(lot.angle)*x+Math.sin(lot.angle)*z,z:lot.z-Math.sin(lot.angle)*x+Math.cos(lot.angle)*z});
export const STREET_WALK={inner:.20,width:2.8,curb:.15};
export const countyWalkPolygon=(a,b,width)=>{
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1,nx=dz/length,nz=-dx/length;
  const edge=(p,side)=>[p.x+(p.nx??nx)*width/2*side,0,p.z+(p.nz??nz)*width/2*side];
  return [edge(a,-1),edge(b,-1),edge(b,1),edge(a,1)];
};
const contains=(polygon,x,z)=>{
  let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside;
  }return inside;
};
const polygonNear=(polygon,x,z,margin)=>contains(polygon,x,z)||polygon.some((a,i)=>{const b=polygon[(i+1)%polygon.length];return nearSegment(x,z,{x:a[0],z:a[2]},{x:b[0],z:b[2]})<margin;});

export function countyEntrancePaths(lot,roadWidth){
  const entries=lot.fogTown?countyBuildingMassing(lot).frontages.filter(f=>f.baseY<.05):[{x:0,z:-lot.depth/2}];
  const end=-(lot.offset-roadWidth/2-.12),width=lot.type==='shop'?2.2:1.35;
  return entries.filter(e=>e.z-.35>end).map(e=>({a:point(lot,e.x,end),b:point(lot,e.x,e.z-.22),width,lot:lot.id,kind:lot.fogTown?'paving':'path'}));
}

// A street's lighting rhythm belongs to its pavement, not to parcel ordinals.
// Renumbering or removing a building must not remove the nearby street lamp.
// World-coordinate stations stay stable across graph splits and chunk borders.
export function countyStreetLights(plan){
  const result=new Map(),spacing=32;
  for(const walk of plan.walks){
    const a=walk.ca,b=walk.cb,axis=Math.abs(b[0]-a[0])>=Math.abs(b[2]-a[2])?0:2;
    const delta=b[axis]-a[axis];if(Math.abs(delta)<1e-8)continue;
    for(let station=Math.ceil(Math.min(a[axis],b[axis])/spacing);station*spacing<=Math.max(a[axis],b[axis])+1e-7;station++){
      if(walk.side!==(Math.abs(station)%2?1:-1))continue;
      const t=(station*spacing-a[axis])/delta;
      const x=walk.a.x+(walk.b.x-walk.a.x)*t,z=walk.a.z+(walk.b.z-walk.a.z)*t;
      if(!walk.polygons.some(p=>contains(p,x,z)))continue;
      const id=`county-street:${x.toFixed(3)}:${z.toFixed(3)}`;
      result.set(id,{id,x,z,height:7.2,angle:Math.atan2(walk.nx*walk.side,walk.nz*walk.side)});
    }
  }
  return [...result.values()];
}

export function countyStreetPlan(world,ox,oz){
  if(!world.county)return {walks:[],paths:[]};
  let cache=plans.get(world);if(!cache){cache=createCooperativePlanCache(256);plans.set(world,cache);}
  const cx=Math.round(ox/64),cz=Math.round(oz/64),key=`${cx},${cz}`;
  return cache.get(key,()=>planStreetFootprint(world,ox,oz,cx,cz));
}
export function* buildCountyStreetPlan(world,ox,oz){
  if(!world.county)return {walks:[],paths:[]};
  let cache=plans.get(world);if(!cache){cache=createCooperativePlanCache(256);plans.set(world,cache);}
  const cx=Math.round(ox/64),cz=Math.round(oz/64),key=`${cx},${cz}`;
  return yield* cache.build(key,()=>planStreetFootprint(world,ox,oz,cx,cz));
}
function* planStreetFootprint(world,ox,oz,cx,cz){
  yield;
  // Footprint planning needs no crowned pavement subdivision. Requesting the
  // flat ownership cells avoids rebuilding render triangles during grass masks.
  const walks=[],paths=[],county=world.county,cells=[];
  const nearby=county.cellItemsNear?county.cellItemsNear(cx*64,cz*64,58,false,{profiled:false}):county.cellsNear(cx*64,cz*64,58,false,{profiled:false});
  for(const cell of nearby){cells.push(cell);if(cells.length%8===0)yield;}
  const bounds=p=>({minX:Math.min(...p.map(p=>p[0])),maxX:Math.max(...p.map(p=>p[0])),minZ:Math.min(...p.map(p=>p[2])),maxZ:Math.max(...p.map(p=>p[2]))});
  const cuts=[],decks=[];let processed=0;
  for(const cell of cells){
    if(processed++%64===0)yield;
    const polygons=cell.pavement||[roadPolygon(cell)];
    if(cell.structure==='deck')decks.push(...polygons);
    else cuts.push({cell,polygons,bounds:bounds(cell.points)});
  }
  const clip=function*(polygon,cell){
    let polygons=[polygon];const area=bounds(polygon);
    let processed=0;for(const cut of cuts){
      if(processed++%64===0)yield;
      const other=cut.cell,b=cut.bounds;
      if(other.edge===cell.edge||Math.abs(other.center.y-cell.center.y)>.6||area.maxX<=b.minX||area.minX>=b.maxX||area.maxZ<=b.minZ||area.minZ>=b.maxZ)continue;
      for(const cutter of cut.polygons)polygons=polygons.flatMap(p=>subtractRoadPolygon(p,cutter));
      if(!polygons.length)break;
    }
    return polygons.filter(p=>Math.abs(polygonArea(p))>.025);
  };
  for(const cell of cells){
    if(processed++%16===0)yield;
    const road=county.roads.get(cell.edge),district=county.districts.at(cell.center.x,cell.center.z);
    const corner=road?.crosstown&&road.kind==='fork';
    if(!road?.urban||cell.structure==='deck'||(!corner&&['fork','bend','ramp'].includes(road.kind))||district?.kind!=='city'||district.weight<.45)continue;
    const [ca,cb]=cell.centers,dx=cb[0]-ca[0],dz=cb[2]-ca[2],run=Math.hypot(dx,dz)||1,nx=dz/run,nz=-dx/run;
    const normal=(a,b)=>{const dx=a[0]-b[0],dz=a[2]-b[2],l=Math.hypot(dx,dz)||1;return {nx:dx/l,nz:dz/l};},frame=cell.markingPoints||cell.points,na=normal(frame[0],frame[1]),nb=normal(frame[2],frame[3]);
    const shifted=(p,n,offset)=>({x:p[0]+n.nx*offset,z:p[2]+n.nz*offset,...n});
    for(const side of [-1,1]){
      if(corner&&cell.points[side>0?0:1][0]===cell.points[side>0?2:3][0]&&cell.points[side>0?0:1][2]===cell.points[side>0?2:3][2])continue;
      const works=road.crosstown&&county.manifest.crosstown.works;
      if(works&&side===1&&Math.abs(cell.center.x-works.x)<7&&Math.abs(cell.center.z-works.z)<12)continue;
      const offset=side*(cell.width/2+STREET_WALK.inner+STREET_WALK.width/2),a=shifted(ca,na,offset),b=shifted(cb,nb,offset);
      const polygon=countyWalkPolygon(a,b,STREET_WALK.width),area=bounds(polygon);
      if(area.maxX<cx*64-35||area.minX>cx*64+35||area.maxZ<cz*64-35||area.minZ>cz*64+35)continue;
      const polygons=yield* clip(polygon,cell);if(!polygons.length)continue;
      const strip=function*(offset,width){return yield* clip(countyWalkPolygon(shifted(ca,na,side*offset),shifted(cb,nb,side*offset),width),cell);};
      const curbs=yield* strip(cell.width/2+STREET_WALK.inner,.18),gutters=yield* strip(cell.width/2+.04,.20);
      walks.push({id:cell.id+':walk:'+side,a,b,width:STREET_WALK.width,polygons,curbs,gutters,side,nx,nz,road:cell.edge,roadHalf:cell.width/2,ca,cb});
    }
  }
  const streetLots=county.districts.within(cx*64,cz*64,70);
  for(const lot of streetLots){
    if(processed++%64===0)yield;
    const road=county.roads.get(lot.countyRoad);if(!road)continue;
    if(lot.crosstown==='shops'){
      // Narrow strips follow the stepped frontage even on the 5.8% hill.
      const width=lot.width/12;
      for(let i=0;i<12;i++){
        const u=width*(i-5.5);
        paths.push({a:point(lot,u,road.width/2+2.45-lot.offset),b:point(lot,u,-lot.depth/2+.16),
          width,kind:'forecourt',lot:lot.id});
      }
    }else if(!lot.crosstown||lot.crosstown==='side')paths.push(...countyEntrancePaths(lot,road.width));
  }
  // Vehicle mouths cross the pavement with dropped curbs; no lamp or shrub
  // should occupy the same opening. Only candidate civic records add cuts.
  const place=civicAt(county,ox,oz,80);
  if(place){const mouths=civicLanePolygons(place.p);for(const walk of walks)for(const key of ['polygons','curbs','gutters'])for(const cut of mouths){yield;walk[key]=walk[key].flatMap(poly=>subtractRoadPolygon(poly,cut));}}
  const pilotLots=new Set((ox===cx*64&&oz===cz*64?streetLots:county.districts.within(ox,oz,70)).filter(l=>l.pilotCentre).map(l=>l.id));
  // Most pavement is covered exactly by roadClearance's centreline radius.
  // A flared corner can extend beyond that tube. Keep just those polygons
  // for grass fitting, reusing the flat cells already gathered for sidewalks.
  const roadEdges=[];
  for(const {cell,polygons} of cuts){
    // The shoulders narrow diagonally at each end of a passenger bay.
    // Test the actual apron as well as the graded rail setback there.
    if(processed++%64===0)yield;
    const apron=world.narrativeBays?.adapt?.(cell).turnout?.apron;
    if(apron)roadEdges.push(apron.length===4?roadPolygon({points:apron}):apron);
    const [a,b]=cell.centers,half=cell.width*.5+.005;
    if(cell.points.some((point,i)=>{
      const center=i<2?a:b;
      return Math.hypot(point[0]-center[0],point[2]-center[2])>half;
    })||cell.junctionArm||cell.pavementCuts||cell.markingPoints)roadEdges.push(...polygons);
  }
  return {walks,paths:paths.filter(p=>!pilotLots.has(p.lot)),roadEdges,decks};
}

/** Low plants are excluded on actual pavement, not the whole graded parcel. */
export function countyStreetExcludes(world,x,z,margin=.15,knownPavementDistance){
  if(!world.county)return false;
  if(onAlderApron(world.county,x,z,margin)||worksSurface(world.county,x,z,margin)||civicSurface(world.county,x,z,margin))return true;
  if(margin>=0&&knownPavementDistance>margin)return false;
  return streetPlanExcludes(countyStreetPlan(world,Math.floor((x+32)/64)*64,Math.floor((z+32)/64)*64),x,z,margin);
}
export function* buildCountyStreetExcludes(world,x,z,margin=.15,knownPavementDistance){
  if(!world.county)return false;
  if(onAlderApron(world.county,x,z,margin)||worksSurface(world.county,x,z,margin)||civicSurface(world.county,x,z,margin))return true;
  // Only a matching immutable plan/point can prove the walk/path scan false.
  if(margin>=0&&knownPavementDistance>margin)return false;
  const ox=Math.floor((x+32)/64)*64,oz=Math.floor((z+32)/64)*64,plan=yield* buildCountyStreetPlan(world,ox,oz);
  return streetPlanExcludes(plan,x,z,margin);
}

function streetPlanExcludes(plan,x,z,margin){
  return plan.walks.some(w=>w.polygons.some(p=>polygonNear(p,x,z,margin)))||plan.paths.some(p=>nearSegment(x,z,p.a,p.b)<p.width/2+margin);
}
