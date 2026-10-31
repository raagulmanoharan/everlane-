import Alea from 'alea';
import {isFogTown} from './settlement-style.js';
import manifest from './landmark-catalog.js';
import {planLandmarkGrounds} from './landmark-grounds.js';

export const LANDMARK_LIMITS=Object.freeze({cache:24,maxPerSettlement:1,farDistance:165,hysteresis:.14});
export const LANDMARK_TYPES=Object.freeze(['mall','church','apartments','records']);
const sites={mall:{width:41,depth:25,height:11,half:33,offset:58},church:{width:21,depth:33,height:27,half:24,offset:56},apartments:{width:25,depth:29,height:23,half:26,offset:58},records:{width:30,depth:27,height:21,half:29,offset:59}};
const names={mall:['MERE ARCADE','NORTH HOLLOW CENTRE','LARCH GALLERIA'],church:['ST. BRIDE’S','ST. JUDE’S','ALL SOULS'],apartments:['CEDAR COURT','MORROW HEIGHTS','GREYWATER HOUSE'],records:['COUNTY RECORDS','MERIDIAN ARCHIVE','NORTH OBSERVATORY']};

/** One contextual destination at a settlement edge. Never a random roadside monument. */
export function createLandmarkPlanner(seed,{roadCenter,roadHeight,terrainHeight,waterAt,bridgeAt,branchAt,roadHalfWidth=()=>8.1,occupiedLots=()=>[]}){
 const cache=new Map();
 function plan(village){
  if(cache.has(village.id))return cache.get(village.id);
  const r=Alea('landmark-site-v1',String(seed),village.id),urban=isFogTown(village,seed),roll=r();
  const kind=urban?['mall','apartments','records'][Math.floor(roll*3)]:'church';
  const spec=sites[kind],variant=Math.floor(r()*3),preferredSide=r()<.5?-1:1,direction=r()<.5?-1:1;
  const campus=kind==='records'||r()<(kind==='church'?.38:kind==='apartments'?.48:.30);
  const setback=campus?108+r()*22:spec.offset,half=campus?Math.max(spec.half+9,38+r()*7):spec.half;
  const occupied=occupiedLots(village);
  let result=null;
  // Try both town approaches and both sides. Reject steep/wet sites instead of forcing a platform into a cliff.
  for(const dir of [direction,-direction])for(const side of [preferredSide,-preferredSide]){
   if(result)break;
   const routeZ=village.z+dir*(205+r()*25),offset=setback,rx=roadCenter(routeZ),y=roadHeight(routeZ);
   const slope=(roadCenter(routeZ+1)-roadCenter(routeZ-1))/2,nx=side/Math.hypot(1,slope),nz=-side*slope/Math.hypot(1,slope),angle=Math.atan2(nx,nz),c=Math.cos(angle),s=Math.sin(angle);
   const x=rx+nx*offset,z=routeZ+nz*offset,near=Math.max(12,roadHalfWidth(routeZ)+1),far=offset+spec.depth/2+(campus?18:8);
   const point=(u,v)=>({x:x+c*u+s*v,z:z-s*u+c*v});
   const samples=[];let invalid=false;
   const rows=campus?5:3;
   for(let ui=0;ui<rows;ui++)for(let vi=0;vi<rows;vi++){
    const u=-half+ui/(rows-1)*half*2,v=near-offset+vi/(rows-1)*(far-near);
    const p=point(u,v);samples.push(terrainHeight(p.x,p.z));
    invalid ||=waterAt(p.x,p.z)||!!bridgeAt(p.z)||!!branchAt(p.z)||side*(p.x-roadCenter(p.z))<roadHalfWidth(p.z)+.4;
   }
   const grade=Math.abs(roadHeight(routeZ+half)-roadHeight(routeZ-half))/(half*2);
   const bend=Math.abs(roadCenter(routeZ+35)-2*rx+roadCenter(routeZ-35))/1225;
   if(invalid||grade>.045||bend>.006||Math.max(...samples)-Math.min(...samples)>12||samples.some(h=>Math.abs(h-y)>12))continue;
   const id=`${village.id}:landmark`,colliders=manifest.models[kind].solids.map(b=>({center:[...b.center],halfExtents:[...b.halfExtents]}));
   const sign=kind==='church'?{x:-9.2,y:1.15,z:near-offset+5.65,w:4,h:.85}:kind==='mall'?{x:0,y:5.7,z:-13.05,w:8,h:.85}:kind==='records'?{x:-3,y:5.9,z:-13.25,w:8,h:.8}:{x:0,y:3.95,z:-15.26,w:8,h:.75};
   result={id,index:id,type:'landmark',landmark:{kind,variant,label:names[kind][variant],sign,layout:campus?'campus':'frontage'},settlement:true,villageId:village.id,district:urban?'town_edge':'village_edge',routeZ,side,angle,nx,nz,x,y:y+.12,z,width:spec.width,depth:spec.depth,height:spec.height,offset,near,far,lotHalfWidth:half,accessHalfWidth:7,colliders};
   if(occupied.some(other=>parcelsOverlap(result,other))){result=null;continue;}
   result.reachAlong=campus?half*Math.abs(s)+(far+16)*Math.abs(c):8;
   planLandmarkGrounds(result,seed);
   if(campus&&kind==='church')result.landmark.sign={x:-9,y:1.4,z:result.landmark.campus.gateZ-.25,w:4,h:.85};
  }
  if(cache.size>=LANDMARK_LIMITS.cache)cache.delete(cache.keys().next().value);cache.set(village.id,result);return result;
 }
 return {plan,get size(){return cache.size;}};
}

// Oriented site footprints, with a small buffer for access and landscaping.
function parcelsOverlap(a,b){
 const rectangle=l=>{const c=Math.cos(l.angle),s=Math.sin(l.angle),z=(l.near+l.far)/2-l.offset;return {x:l.x+s*z,z:l.z+c*z,axes:[[c,-s],[s,c]],half:[l.lotHalfWidth+3,(l.far-l.near)/2+3]};};
 const aa=rectangle(a),bb=rectangle(b),dx=bb.x-aa.x,dz=bb.z-aa.z;
 for(const axis of [...aa.axes,...bb.axes]){const radius=p=>p.half.reduce((sum,h,i)=>sum+h*Math.abs(p.axes[i][0]*axis[0]+p.axes[i][1]*axis[1]),0);if(Math.abs(dx*axis[0]+dz*axis[1])>radius(aa)+radius(bb))return false;}
 return true;
}
