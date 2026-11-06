import {siteReceivingRoad} from './site-receiving-road.js';
import {roadCells,roadSurfaceCandidates,nearestRoadSurface} from './destination-road-network.js';

// The visible road and the collision mesh consume identical globally sampled
// stations. Index once per immutable journey, never by chunk generation order.
const indices=new WeakMap(),supportCache=new WeakMap(),supportColliderCache=new WeakMap();
const connectionCells=new WeakMap();
export function receivingCell(world,cell){
 if(!cell.county||!cell.rails?.some(Boolean))return cell;
 let cache=connectionCells.get(world);if(!cache)connectionCells.set(world,cache=new Map());
 if(cache.has(cell.id))return cache.get(cell.id);
 let rails=cell.rails;
 for(const plan of world.authored().near(cell.center.z,80)){
  if(plan.receivingRoad?.id!==cell.edge)continue;
  rails=rails.map((on,side)=>{
   if(!on)return false;
   const a=cell.points[side],b=cell.points[side+2];
   for(const t of [0,.25,.5,.75,1]){
    const x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,y=a[1]+(b[1]-a[1])*t;
    const road=siteReceivingRoad(world,plan);
    // A car finishes merging inside the receiving lane after the graph port
    // at the road edge. Give that physical taper a guarded runout, shared by
    // the visible rail and collision mesh, on the connected side only.
    if(plan.journey.junctions.some(j=>Math.abs(z-j.z)<70&&(x-road.roadCenter(z))*j.side>0&&Math.abs(y-road.roadHeight(z))<.5))return false;
    if(roadSurfaceCandidates(plan,x,z,{worldSpace:true}).some(q=>q.distance<q.width/2+1.5&&Math.abs(q.surfaceY-y)<.4))return false;
   }
   return true;
  });
 }
 const result=rails===cell.rails?cell:{...cell,rails};
 if(cache.size>=2048)cache.delete(cache.keys().next().value);
 cache.set(cell.id,result);return result;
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
  const profile=[[ -.44,0 ],[-.2,.56],[-.2,1.04],[.08,1.04],[.08,0]];
  return profile.slice(1).map((v,i)=>{
   const u=profile[i],point=(r,k)=>[r[0]+nx*k[0],r[1]+k[1],r[2]+nz*k[0]];
   return [point(p,u),point(p,v),point(q,u),point(q,v)];
  });
 });
 return [[0,2],[1,3]].filter((_,i)=>rails[i]).map(([a,b])=>{
  const p=cell.points[a],q=cell.points[b];
  return [[p[0],p[1]+.55,p[2]],[p[0],p[1]+1.05,p[2]],[q[0],q[1]+.55,q[2]],[q[0],q[1]+1.05,q[2]]];
 });
}
