import {AUTHORED_DISCOVERIES,AUTHORED_DISCOVERY_BY_ID} from './authored-discovery-plans.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const localPoint=(p,x,z)=>{const dx=x-p.x,dz=z-p.z;return {x:p.c*dx-p.s*dz,z:p.s*dx+p.c*dz};};
export const sitePoint=(p,x,z)=>({x:p.x+x*p.c+z*p.s,z:p.z-x*p.s+z*p.c});

/** Ten finite addresses. Natural terrain sampling never calls the developed-site planner. */
export function createAuthoredSites(world){
 const cache=new Map(),nearCache=new Map();
 function plan(id){
  if(cache.has(id))return cache.get(id);
  const spec=Object.hasOwn(AUTHORED_DISCOVERY_BY_ID,id)?AUTHORED_DISCOVERY_BY_ID[id]:null;if(!spec)return null;
  const index=AUTHORED_DISCOVERIES.indexOf(spec),previous=index>0?plan(AUTHORED_DISCOVERIES[index-1].id):null;
  let best=null;
  const shore=spec.placement.context==='shore';
  for(let distance=spec.routeWindow[0]+48;distance<spec.routeWindow[1];distance+=112){
   const z=180-distance;if(previous&&previous.routeZ-z<420)continue;if(world.bridgeAt(z)||world.bridgeAt(z-80)||world.bridgeAt(z+80))continue;
   const roadX=world.roadCenter(z),roadY=world.roadHeight(z),region=world.regionAt(z);
   for(const side of [-1,1]){
    const offset=world.roadHalfWidth(z)+spec.approachLength+spec.depth/2;
    const x=roadX+side*offset,natural=world.heightAt(x,z,true),y=roadY+clamp(natural-roadY,-spec.approachLength*.025,spec.approachLength*.025);
    let earthwork=0,clear=true;
    for(const dz of [-spec.width/2-12,0,spec.width/2+12]){
     earthwork+=Math.abs(world.heightAt(x,z+dz,true)-y);
     if(side*(x-world.roadCenter(z+dz))<spec.depth/2+world.roadHalfWidth(z+dz)+24)clear=false;
    }
    if(!clear)continue;
    if([.25,.5,.75,1].some(t=>world.landscape().lakeAt(roadX+side*offset*t,z)))continue;
    const mountain=region.weights?.mountain||0,village=region.weights?.village||0;
    const context=spec.placement.context;
    let score=earthwork*.7+Math.abs(natural-roadY)*.4+village*70;
    if(context==='upland')score-=mountain*35;
    if(context==='cliff')score-=Math.max(0,roadY-world.heightAt(x+side*65,z,true))*.45;
    if(context==='open_field'||context==='park_edge')score+=mountain*55-(region.grassland||0)*35;
    if(context==='settlement_edge'||context==='transport_edge')score-=village*90;
    // Tie variation belongs to the address, never the authored scene layout.
    score+=Math.sin(distance*.17+world.seed*.00013+side)*2;
    if(!best||score<best.score)best={...spec,x,y,z,roadX,roadY,routeZ:z,side,angle:side*Math.PI/2,c:0,s:side,entryZ:-spec.depth/2-spec.approachLength,score,shore};
   }
  }
  if(!best)throw new Error(`No safe authored approach in ${id} route window`);
  cache.set(id,best);return best;
 }
 function near(z,radius=0){
  // Grass/terrain call this thousands of times per tile. Reuse a conservative
  // tile-window list rather than allocating three arrays for every root.
  const cell=Math.floor(z/64),bucket=Math.ceil(radius/32),key=cell+':'+bucket;
  if(nearCache.has(key))return nearCache.get(key);
  const center=(cell+.5)*64,reach=bucket*32+32;
  const sites=AUTHORED_DISCOVERIES.filter(s=>center+reach>=180-s.routeWindow[1]-220&&center-reach<=180-s.routeWindow[0]+220).map(s=>plan(s.id)).filter(p=>Math.abs(p.z-center)<reach+p.width/2+180);
  if(nearCache.size>=256)nearCache.delete(nearCache.keys().next().value);nearCache.set(key,sites);return sites;
 }
 function influence(x,z,margin=0){
  for(const p of near(z,margin+40)){
   const l=localPoint(p,x,z),edge=Math.max(Math.abs(l.x)-p.width/2,Math.abs(l.z)-p.depth/2);
   const inLane=l.z>=p.entryZ-2&&l.z<=-p.depth/2+5&&Math.abs(l.x)<p.approach.width/2+3*(1-smooth(p.entryZ,p.entryZ+14,l.z))+margin;
   if(edge<margin||inLane)return p;
  }return null;
 }
 function treeExcludes(x,z,margin=0){if(influence(x,z,margin+5))return true;for(const p of near(z,140)){if(p.placement.openRadius&&Math.hypot(x-p.x,z-p.z)<p.placement.openRadius)return true;}return false;}
 function height(x,z,natural){
  let height=natural;
  for(const p of near(z,65)){
   const l=localPoint(p,x,z),roadDistance=Math.abs(x-world.roadCenter(z)),roadBlend=smooth(world.roadHalfWidth(z)+5,world.roadHalfWidth(z)+12,roadDistance);
   if(!roadBlend)continue;
   // A real depressed basin behind the wharf/gauge house. Water never cuts the entrance.
   if(p.shore){const e=Math.hypot(l.x/145,(l.z-p.depth/2-75)/120);height+=(Math.min(height,p.y-6)-height)*(1-smooth(.72,1.15,e))*roadBlend;}
   if(p.placement.openRadius){const r=p.placement.openRadius,blend=(1-smooth(r*.48,r*1.35,Math.hypot(l.x,l.z)))*roadBlend;const field=p.y+Math.sin(l.x*.038)*Math.sin(l.z*.033)*1.8;height+=(field-height)*blend;}
   const edge=Math.max(Math.abs(l.x)-p.width/2-4,Math.abs(l.z)-p.depth/2-4,0);
   const pad=(1-smooth(0,38,edge))*roadBlend;
   height+=(p.y-height)*pad;
   const laneEdge=Math.abs(l.x)-p.approach.width/2-3*(1-smooth(p.entryZ,p.entryZ+14,l.z))-3;
   if(l.z>=p.entryZ-6&&l.z<=-p.depth/2+5){
    const t=smooth(p.entryZ,-p.depth/2,l.z),grade=p.roadY+(p.y-p.roadY)*t;
    const lane=(1-smooth(0,16,laneEdge))*roadBlend;height+=(grade-height)*lane;
   }
   if(p.kind==='keeper_pier'&&l.z>4){const basin=(1-smooth(75,145,Math.abs(l.x)))*smooth(4,15,l.z)*(1-smooth(110,170,l.z))*roadBlend;height+=(Math.min(height,p.y-5)-height)*basin;}
   if(p.kind==='last_mile_overlook'&&l.z>p.depth/2+4){const drop=smooth(p.depth/2+4,p.depth/2+30,l.z)*(1-smooth(p.depth/2+100,p.depth/2+180,l.z))*(1-smooth(p.width/2,p.width/2+55,Math.abs(l.x)))*roadBlend;height-=drop*22;}
  }return height;
 }
 function waterAt(x,z){for(const p of near(z,180)){if(!p.shore)continue;const l=localPoint(p,x,z);if(p.kind==='keeper_pier'){if((Math.abs(l.x)<4.8&&l.z>-20&&l.z<38.5)||(l.x>2.8&&l.x<21.2&&l.z>13.8&&l.z<36.2))continue;if(l.z>12&&l.z<110&&Math.abs(l.x)<75&&height(x,z,world.heightAt(x,z,true))<p.y-1.8)return {id:p.id+':water',level:p.y-1.8};}else if(Math.abs(l.x)<p.width/2+4&&Math.abs(l.z)<p.depth/2+4)continue;const e=Math.hypot(l.x/145,(l.z-p.depth/2-75)/120);if(e<.90&&Math.abs(x-world.roadCenter(z))>world.roadHalfWidth(z)+22&&height(x,z,world.heightAt(x,z,true))<p.y-1.8)return {id:p.id+':water',level:p.y-1.8};}return null;}
 return {plan,near,influence,treeExcludes,height,waterAt,all:()=>AUTHORED_DISCOVERIES.map(s=>plan(s.id)),get size(){return cache.size;}};
}

export function discoveryDirections(plan,seed,origin){
 const url=new URL(origin);url.search='';url.hash='';url.searchParams.set('seed',seed);url.searchParams.set('destination',plan.id);
 const km=((180-plan.routeZ)/1000).toFixed(2);
 return {url:url.href,text:`${plan.name} · ${plan.mapCode}\nMere County route ${km} km. ${plan.side>0?'Right':'Left'} turn when travelling away from the start; follow the ${Math.round(plan.approachLength)} m signed lane.\n${url.href}`};
}
