import {roadIntersection,roadPolygon,roadHeightOn} from './road-paving.js';
import {withArrival} from './site-arrivals.js';
import {creekDeck} from './saw-creek.js';
import {siteReceivingRoad} from './site-receiving-road.js';
import {roadCells,roadSurfaceCandidates,nearestRoadSurface} from './destination-road-network.js';

// The visible road and the collision mesh consume identical globally sampled
// stations. Index once per immutable journey, never by chunk generation order.
const indices=new WeakMap(),supportCache=new WeakMap(),supportColliderCache=new WeakMap();
const connectionCells=new WeakMap();
const guardedRoutes=new Set(['coast','county','arterial','highway','detour','fork']);
const COAST_APPROACH=110;

// A paint gap is not always a gap in the verge. Turning lanes start tangent
// to the through road. Their fans share pavement on the inside, but the
// curved outside still needs a beam. Sample just behind the rail to resolve
// coincident seams without putting a second barrier inside the fork.
function exteriorRail(world,cell,side){
 const a=cell.points[side],b=cell.points[side+2];
 if(a[0]===b[0]&&a[2]===b[2])return false; // collapsed side of a turning fan
 for(const t of [.5,0,1]){
  // Allow a quarter metre at shared end posts. The middle of the beam
  // must be clear to within the thickness of the folded steel.
  const offset=t===.5 ? .05 : .25;
  const at=k=>{
   const p=a[k]+(b[k]-a[k])*t,c=cell.centers[0][k]+(cell.centers[1][k]-cell.centers[0][k])*t;
   return p+(p-c)*offset*2/cell.width;
  };
  const x=at(0),z=at(2),y=a[1]+(b[1]-a[1])*t;
  if(world.highwayActive(z)&&Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)+2.5&&Math.abs(y-world.roadHeight(z))<1)return false;
  if(world.county.candidates(x,z,0,true).some(q=>q.edge!==cell.edge&&Math.abs(q.surfaceY-y)<1))return false;
 }
 return true;
}

// The actual mouth extends past the first sampled centre point. In particular
// the lighthouse flare curls back along the receiving road by another 8 m.
// Compare the complete beam, posts and end reflectors with that pavement.
// This is computed once per receiving cell, for both mesh and collision.
function crossesMouth(plan,cell,side,edge){
 const a=cell.points[side],b=cell.points[side+2];
 const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
 if(length<.01)return false;
 const offset=(p,u,v)=>[p[0]+(u*dx+v*dz)/length,p[1],p[2]+(u*dz-v*dx)/length];
 const envelope=[offset(a,-.25,-.35),offset(a,-.25,.35),offset(b,.25,.35),offset(b,.25,-.35)];
 const index=indexed(plan).overlapping;
 const x1=tile(Math.max(a[0],b[0])+1),z1=tile(Math.max(a[2],b[2])+1);
 for(let x=tile(Math.min(a[0],b[0])-1);x<=x1;x++)for(let z=tile(Math.min(a[2],b[2])-1);z<=z1;z++){
  for(const lane of index.get(key(x,z))||[]){
   if(lane.edge!==edge||Math.abs(lane.center.x-cell.center.x)>24||Math.abs(lane.center.z-cell.center.z)>24)continue;
   const overlap=roadIntersection(roadPolygon(lane),envelope);
   if(overlap.some(q=>Math.abs(q[1]-(roadHeightOn(cell,q)??cell.center.y))<1.4))return true;
  }
 }
 return false;
}

export function receivingCell(world,cell){
 if(!cell.county)return cell;
 const owner=world.narrativeBays??world;
 let cache=connectionCells.get(owner);if(!cache)connectionCells.set(owner,cache=new WeakMap());
 const cached=cache.get(cell);
 if(cached)return cached;
 let rails=cell.rails;
 const route=world.county.roads.get(cell.edge);
 const track=cell.structure==='ground'&&!route.urban&&!route.junction&&!route.accessTransition&&
  (cell.surface==='dirt'||cell.surface==='gravel')&&(cell.role==='track'||cell.role==='detour');
 if(track)rails=cell.edgePaint;
 if(cell.crossing)rails=rails.map((on,side)=>on&&exteriorRail(world,cell,side));
 const rural=world.county.manifest.peninsula&&cell.structure==='ground'&&cell.surface==='asphalt'&&
  !route.urban&&!route.crosstown&&!route.accessTransition&&route.railPolicy!=='historic-open-verge'&&
  guardedRoutes.has(cell.role);
 if(rural&&(cell.junctionApproach||cell.junctionArm)){
  // Through arms can sit entirely inside the paved fan, even where the
  // original centreline-based hazard pass allowed a rail.
  rails=rails.map((on,side)=>{
   if(side===cell.splitInside)return false;
   if(!cell.junctionArm&&(on||cell.edgePaint[side]))return true;
   return exteriorRail(world,cell,side);
  });
 }
 const coast=rural&&cell.role==='coast';
 const plans=world.authored().near(cell.center.z,coast?COAST_APPROACH+10:80);
 let branchSide;
 for(const plan of plans){
  if(plan.receivingRoad?.id!==cell.edge)continue;
  const road=siteReceivingRoad(world,plan);
  // A broken edge line and open rail share one decision at both the
  // entrance and the return. The outside shoulder remains protected.
  for(const j of plan.journey.junctions){
   if(Math.abs(cell.center.z-j.z)>128)continue;
   const side=(cell.points[0][0]-cell.center.x)*j.side>0?0:1;
   if(crossesMouth(plan,cell,side,j.edge))branchSide=side;
  }
  const approach=coast&&plan.journey.junctions.some(j=>Math.abs(road.receivingSample(j.z).s-cell.station)<COAST_APPROACH);
  rails=rails.map((on,side)=>{
   if(side===branchSide)return false;
   if(!on&&!(approach&&cell.edgePaint[side]))return false;
   const a=cell.points[side],b=cell.points[side+2];
   for(const t of [0,.25,.5,.75,1]){
    const x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,y=a[1]+(b[1]-a[1])*t;
    // Keep the long merge taper for returning cars. At a coastal entrance
    // reserve one panel before the split, then follow the actual access lane.
    for(const j of plan.journey.junctions){
     if((x-road.roadCenter(z))*j.side<=0||Math.abs(y-road.roadHeight(z))>=.5)continue;
     if(track||approach&&j.edge==='main'){
      const runout=j.edge==='main'?8:28;
      if(Math.abs(road.receivingSample(j.z).s-road.receivingSample(z).s)<runout)return false;
     }else if(Math.abs(z-j.z)<70)return false;
    }
    if(roadSurfaceCandidates(plan,x,z,{worldSpace:true}).some(q=>q.distance<q.width/2+1.5&&Math.abs(q.surfaceY-y)<.4))return false;
   }
   return true;
  });
 }
 const connected=branchSide===undefined&&rails[0]===cell.rails[0]&&rails[1]===cell.rails[1]?cell:{...cell,rails,branchSide};
 const result=withArrival(world,world.narrativeBays?.adapt(connected)??connected);
 cache.set(cell,result);return result;
}
const tile=v=>Math.floor((v+32)/64),key=(x,z)=>`${x},${z}`;
function indexed(plan){
 let index=indices.get(plan.journey);if(index)return index;
 const owned=new Map(),overlapping=new Map();
 for(const cell of roadCells(plan)){
  const owner=key(tile(cell.center.x),tile(cell.center.z));
  if(!owned.has(owner))owned.set(owner,[]);owned.get(owner).push(cell);
  const xs=cell.points.map(p=>p[0]),zs=cell.points.map(p=>p[2]);
  for(let x=tile(Math.min(...xs));x<=tile(Math.max(...xs));x++)for(let z=tile(Math.min(...zs));z<=tile(Math.max(...zs));z++){
   const k=key(x,z);if(!overlapping.has(k))overlapping.set(k,[]);overlapping.get(k).push(cell);
  }
 }
 index={owned,overlapping};indices.set(plan.journey,index);return index;
}

/** Ten immutable destination networks: finish intersection clipping during the
 * loading screen, never when a newly visible roadside tile needs its mesh. */
export async function warmAuthoredRoads(world){
 for(const plan of world.authored().all()){
  indexed(plan);
  await new Promise(resolve=>setTimeout(resolve,0));
 }
}

export function authoredRoadCellsForTile(world,ox,oz){
 return [...(world.county?.cellsNear(ox,oz,48,true)||[]).map(c=>receivingCell(world,c)),...world.authored().near(oz,90).flatMap(p=>indexed(p).owned.get(key(Math.round(ox/64),Math.round(oz/64)))||[])];
}

export function authoredRoadCellsNear(world,x,z,radius=80,{includeCounty=true}={}){
 const cells=includeCounty?(world.county?.cellsNear(x,z,radius)||[]).map(c=>receivingCell(world,c)):[],seen=new Set();
 for(const p of world.authored().near(z,radius+24)){
  const index=indexed(p);
  for(let cx=tile(x-radius);cx<=tile(x+radius);cx++)for(let cz=tile(z-radius);cz<=tile(z+radius);cz++)for(const cell of index.overlapping.get(key(cx,cz))||[]){
   if(seen.has(cell.id))continue;seen.add(cell.id);cells.push(cell);
  }
 }
 return cells;
}

export function authoredSurfaceCandidates(world,x,z){
 const out=[...(world.county?.candidates(x,z)||[])];
 for(const plan of world.authored().near(z,32))for(const q of roadSurfaceCandidates(plan,x,z,{worldSpace:true})){
  if(q.distance>q.width/2+.6)continue;
  const wx=q.tx*plan.c+q.tz*plan.s,wz=-q.tx*plan.s+q.tz*plan.c;
  out.push({...q,siteId:plan.id,id:`${plan.id}:${q.edge}`,worldX:plan.x+q.x*plan.c+q.z*plan.s,worldZ:plan.z-q.x*plan.s+q.z*plan.c,tx:wx,tz:wz});
 }
 return out;
}

export function authoredRoadSupports(world,plan){
 world=siteReceivingRoad(world,plan);
 let supports=supportCache.get(plan.journey);if(supports)return supports;
 supports=[];
 for(const cell of roadCells(plan,{deckOnly:true})){
  if(Math.floor(cell.fromS/28)===Math.floor(cell.toS/28))continue;
  const {x,y,z}=cell.center;
  // A pier cannot occupy either the trunk or another ground-level lane.
  if(Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)+3.5)continue;
  const headHalf=Math.max(3.5,cell.width*.8)/2;
  if(world.authored().near(z,32).some(p=>{const q=nearestRoadSurface(p,x,z,{worldSpace:true,structure:'ground'});return q&&q.distance<q.width/2+headHalf+1.5&&q.surfaceY<y-1;}))continue;
  const ground=world.groundHeightAt(x,z),top=y-cell.deckThickness,height=top-ground;
  if(height<1.4)continue;
  const a=cell.centers[0],b=cell.centers[1],rotationY=Math.atan2(b[0]-a[0],b[2]-a[2]);
  supports.push({id:`${cell.id}:pier`,x,y:ground+height/2,z,height,width:cell.width,halfExtents:[.7,height/2,.9],rotationY});
 }
 supportCache.set(plan.journey,supports);return supports;
}

export function authoredRoadSupportColliders(world,plan){
 let colliders=supportColliderCache.get(plan.journey);if(colliders)return colliders;
 colliders=authoredRoadSupports(world,plan).flatMap(pier=>[pier,{id:`${pier.id}:crosshead`,x:pier.x,y:pier.y+pier.height/2-.25,z:pier.z,halfExtents:[Math.max(3.5,pier.width*.8)/2,.25,.9],rotationY:pier.rotationY}]);
 supportColliderCache.set(plan.journey,colliders);return colliders;
}

// A thin bridge slab is a real camera obstruction even when collision uses
// triangles instead of the architectural box list.
export function authoredRoadObstructs(world,point,margin=.3){
 return authoredSurfaceCandidates(world,point.x,point.z).some(q=>q.structure==='deck'&&point.y>q.underY-margin&&point.y<q.surfaceY+margin);
}

export function deckRailQuads(cell){
 const rails=cell.rails??[cell.structure==='deck',cell.structure==='deck'];
 if(cell.county&&cell.structure==='deck')return [[0,2],[1,3]].flatMap(([a,b],side)=>{
  if(!rails[side])return [];
  const p=cell.points[a],q=cell.points[b],sign=side===0?1:-1,
    dx=q[0]-p[0],dz=q[2]-p[2],run=Math.hypot(dx,dz)||1,nx=dz/run*sign,nz=-dx/run*sign;
  // Continuous concrete parapet: sloped traffic face, narrow cap and outer face.
  // The collision triangles are the very same profile used by the renderer.
  // At Saw Creek the left parapet has a raised kerb and a folded steel
  // beam. This gap reveals the service pavement. Keep its face at the
  // old traffic limit and share the complete section with the tyre mesh.
  const walk=side===0&&creekDeck(cell);
  const point=(r,k)=>[r[0]+nx*k[0],r[1]+k[1],r[2]+nz*k[0]];
  function section(profile,steel=false){
   return profile.slice(1).map((v,i)=>{
    const u=profile[i],quad=[point(p,u),point(p,v),point(q,u),point(q,v)];
    if(steel)quad.steel=true;
    return quad;
   });
  }
  if(!walk)return section([[-.44,0],[-.2,.56],[-.2,1.04],[.08,1.04],[.08,0]]);
  const kerb=section([[-.44,0],[-.40,.185],[.09,.185],[.09,0]]);
  return kerb.concat(section([[-.04,.405],[-.20,.44],[-.20,.84],[-.04,.865],[-.04,.405]],true));
 });
 return [[0,2],[1,3]].filter((_,i)=>rails[i]).map(([a,b])=>{
  const beam=cell.railPoints??cell.points,p=beam[a],q=beam[b];
  return [[p[0],p[1]+.55,p[2]],[p[0],p[1]+1.05,p[2]],[q[0],q[1]+.55,q[2]],[q[0],q[1]+1.05,q[2]]];
 });
}
