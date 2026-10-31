import {AUTHORED_DISCOVERIES,AUTHORED_DISCOVERY_BY_ID} from './authored-discovery-plans.js';
import {sightlineContains} from './survey-wayfinding.js';
import {approachCenter,approachDistance,approachGrade} from './authored-path.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const localPoint=(p,x,z)=>{const dx=x-p.x,dz=z-p.z;return {x:p.c*dx-p.s*dz,z:p.s*dx+p.c*dz};};
export const sitePoint=(p,x,z)=>({x:p.x+x*p.c+z*p.s,z:p.z-x*p.s+z*p.c});

/** Ten finite addresses. Natural terrain sampling never calls the developed-site planner. */
export function createAuthoredSites(world){
 const cache=new Map(),nearCache=new Map(),clueNearCache=new Map();let clueCache;
 function plan(id){
  if(cache.has(id))return cache.get(id);
  const spec=Object.hasOwn(AUTHORED_DISCOVERY_BY_ID,id)?AUTHORED_DISCOVERY_BY_ID[id]:null;if(!spec)return null;
  const index=AUTHORED_DISCOVERIES.indexOf(spec),previous=index>0?plan(AUTHORED_DISCOVERIES[index-1].id):null;
  let best=null;
  const shore=spec.placement.context==='shore';
  const bends=new Map();
  for(const run of [250,300,350,400,450]){
   let lo=0,hi=230;
   const length=amplitude=>{let total=0,last=0;for(let i=1;i<=48;i++){const t=i/48,x=amplitude*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t)**2;total+=Math.hypot(run/48,x-last);last=x;}return total;};
   for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(length(mid)<spec.approachLength)lo=mid;else hi=mid;}
   bends.set(run,{bend:(lo+hi)/2*(index%2?-1:1),length:Math.round(length((lo+hi)/2))});
  }
  for(let distance=spec.routeWindow[0]+48;distance<spec.routeWindow[1];distance+=24){
   const z=180-distance;if(previous&&previous.routeZ-z<420)continue;if(world.bridgeAt(z)||world.bridgeAt(z-80)||world.bridgeAt(z+80))continue;
   const roadX=world.roadCenter(z),roadY=world.roadHeight(z),region=world.regionAt(z);
   for(const side of [-1,1])for(const run of bends.keys()){
    const offset=world.roadHalfWidth(z)+run+spec.depth/2,x=roadX+side*offset;
    const candidate={...spec,x,z,roadX,roadY,routeZ:z,side,angle:side*Math.PI/2,c:0,s:side,entryZ:-spec.depth/2-run,approachRun:run,approachLength:bends.get(run).length,bend:bends.get(run).bend,shore};
    let clear=true;const heights=[];
    for(let ix=0;ix<5;ix++)for(let iz=0;iz<5;iz++){
     const q=sitePoint(candidate,(ix/4-.5)*(spec.width+24),(iz/4-.5)*(spec.depth+24));
     if(side*(q.x-world.roadCenter(q.z))<world.roadHalfWidth(q.z)+35)clear=false;
     if(world.landscape().lakeAt(q.x,q.z))clear=false;
     heights.push(world.heightAt(q.x,q.z,true));
    }
    if(!clear)continue;
    const y=roadY+clamp((Math.min(...heights)+Math.max(...heights))*.5-roadY,-run*.04,run*.04);candidate.y=y;
    let worst=Math.max(...heights.map(h=>Math.abs(h-y))),sum=heights.reduce((n,h)=>n+Math.abs(h-y),0);
    for(let i=1;i<=12;i++){
     const qz=candidate.entryZ+run*i/12,q=sitePoint(candidate,approachCenter(candidate,qz),qz);
     if(world.landscape().lakeAt(q.x,q.z)||side*(q.x-world.roadCenter(q.z))<world.roadHalfWidth(q.z)+5){clear=false;break;}
     const cut=Math.abs(world.heightAt(q.x,q.z,true)-approachGrade(candidate,qz));worst=Math.max(worst,cut);sum+=cut;
    }
    if(!clear)continue;
    const mountain=region.weights?.mountain||0,village=region.weights?.village||0,context=spec.placement.context;
    let score=worst*4+sum*.025+village*5;
    if(context==='upland')score-=mountain*4;
    if(context==='open_field'||context==='park_edge')score+=mountain*6-(region.grassland||0)*4;
    if(context==='settlement_edge'||context==='transport_edge')score-=village*8;
    score+=Math.sin(distance*.17+world.seed*.00013+side)*.15;
    if(!best||score<best.score)best={...candidate,score,earthwork:worst};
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
  const sites=AUTHORED_DISCOVERIES.filter(s=>center+reach>=180-s.routeWindow[1]-420&&center-reach<=180-s.routeWindow[0]+420).map(s=>plan(s.id)).filter(p=>Math.abs(p.z-center)<reach+p.width/2+250);
  if(nearCache.size>=256)nearCache.delete(nearCache.keys().next().value);nearCache.set(key,sites);return sites;
 }
 function influence(x,z,margin=0){
  for(const p of near(z,margin+40)){
   const l=localPoint(p,x,z),edge=Math.max(Math.abs(l.x)-p.width/2,Math.abs(l.z)-p.depth/2);
   const inLane=l.z>=p.entryZ-2&&l.z<=-p.depth/2+5&&approachDistance(p,l.x,l.z)<p.approach.width/2+3*(1-smooth(p.entryZ,p.entryZ+14,l.z))+margin;
   if(edge<margin||inLane)return p;
  }
  for(const c of cluesNear(z,25)){const width=c.kind==='map'?13:AUTHORED_DISCOVERY_BY_ID[c.siteId].billboard.width+5,depth=c.kind==='map'?24:8;if(Math.abs(x-c.x)<width/2+margin&&Math.abs(z-c.z)<depth/2+margin)return c;}return null;
 }
 function treeExcludes(x,z,margin=0){
  if(influence(x,z,margin+5))return true;
  for(const p of near(z,140))if(p.placement.openRadius&&Math.hypot(x-p.x,z-p.z)<p.placement.openRadius)return true;
  // Keep the crown, not only the trunk, out of the view from the road.
  for(const c of cluesNear(z,115)){
   const sign=c.kind==='map'?{x:c.x+c.side*5.2,z:c.z-5}:c;
   const width=c.kind==='map'?3.4:AUTHORED_DISCOVERY_BY_ID[c.siteId].billboard.width;
   for(const offset of c.kind==='map'?[-65,-35,0,35,65]:[-95,-50,0,50,95]){
    const eye={x:world.roadCenter(c.z+offset),z:c.z+offset};
    if(sightlineContains(x,z,sign,eye,width,margin+5))return true;
   }
  }
  for(const p of near(z,120)){
   const sign={x:p.roadX+p.side*(world.roadHalfWidth(p.routeZ)+3),z:p.routeZ+8};
   for(const offset of [-65,65])if(sightlineContains(x,z,sign,{x:world.roadCenter(p.routeZ+offset),z:p.routeZ+offset},2.4,margin+5))return true;
  }
  return false;
 }
 function height(x,z,natural){
  let height=natural;
  for(const p of near(z,65)){
   const l=localPoint(p,x,z),roadDistance=Math.abs(x-world.roadCenter(z)),roadBlend=smooth(world.roadHalfWidth(z)+5,world.roadHalfWidth(z)+12,roadDistance);
   if(!roadBlend)continue;
   if(p.placement.openRadius){const r=p.placement.openRadius,blend=(1-smooth(r*.48,r*1.35,Math.hypot(l.x,l.z)))*roadBlend;const field=p.y+Math.sin(l.x*.038)*Math.sin(l.z*.033)*1.8;height+=(field-height)*blend;}
   let edge=Math.max(Math.abs(l.x)-p.width/2-4,Math.abs(l.z)-p.depth/2-4,0);
   // The waterfront is a broad geological basin, not a circular hole punched
   // through the first mountain ridge. Blend its outer banks into the valley.
   if(p.waterLayout){const b=p.waterLayout.basin,e=Math.hypot((l.x-b.x)/b.rx,(l.z-b.z)/b.rz);edge=Math.min(edge,Math.max(0,e-1)*Math.min(b.rx,b.rz));}
   const feather=Math.max(70,Math.abs(height-p.y)*4);
   const pad=(1-smooth(0,feather,edge))*roadBlend;
   height+=(p.y-height)*pad;
   const laneEdge=approachDistance(p,l.x,l.z)-p.approach.width/2-3*(1-smooth(p.entryZ,p.entryZ+14,l.z))-3;
   if(l.z>=p.entryZ-6&&l.z<=-p.depth/2+5){
    const grade=approachGrade(p,l.z);
    const lane=(1-smooth(0,Math.max(22,Math.abs(height-grade)*3),laneEdge))*roadBlend;height+=(grade-height)*lane;
   }
   // Shores cut the developed pad last. Dry islands and collision decks are
   // intentional structures in the basin, never a flat dirt island under water.
   const w=p.waterLayout;
   if(w){const b=w.basin,e=Math.hypot((l.x-b.x)/b.rx,(l.z-b.z)/b.rz);
    const shore=smooth(w.shoreZ,w.shoreZ+w.shoreBlend,l.z)*(1-smooth(.82,1.08,e))*roadBlend;
    height+=(Math.min(height,p.y-w.bedDepth)-height)*shore;
    for(const island of w.islands){const r=Math.hypot((l.x-island.x)/island.rx,(l.z-island.z)/island.rz),blend=1-smooth(.72,1.18,r);height+=(p.y+island.top-height)*blend;}
   }
   if(p.kind==='last_mile_overlook'&&l.z>p.depth/2+4){const drop=smooth(p.depth/2+4,p.depth/2+30,l.z)*(1-smooth(p.depth/2+100,p.depth/2+180,l.z))*(1-smooth(p.width/2,p.width/2+55,Math.abs(l.x)))*roadBlend;height-=drop*22;}
  }
  for(const c of cluesNear(z,40)){
   if(c.kind!=='map')continue;const edge=Math.max(Math.abs(x-c.x)-6.5,Math.abs(z-c.z)-12,0);
   const roadBlend=smooth(world.roadHalfWidth(z)+1,world.roadHalfWidth(z)+4,Math.abs(x-world.roadCenter(z)));
   height+=(c.y-height)*(1-smooth(0,14,edge))*roadBlend;
  }return height;
 }
 function waterAt(x,z){
  for(const p of near(z,280)){
   const w=p.waterLayout;if(!w)continue;const l=localPoint(p,x,z),b=w.basin;
   // Physical deck collision keeps the car above water; only the ground/pier
   // footprint is exempt here for foliage and reset queries at the surface.
   if(w.piers.some(d=>Math.abs(l.x-d.x)<d.width/2+.1&&Math.abs(l.z-d.z)<d.depth/2+.1))continue;
   const e=Math.hypot((l.x-b.x)/b.rx,(l.z-b.z)/b.rz);
   if(e<1&&height(x,z,world.heightAt(x,z,true))<p.y+w.level-.1)return {id:p.id+':water',level:p.y+w.level};
  }return null;
 }
 function clarityAt(x,z){
  let clarity=0;for(const p of near(z,160)){const l=localPoint(p,x,z),edge=Math.max(Math.abs(l.x)-p.width/2,Math.abs(l.z)-p.depth/2,0);clarity=Math.max(clarity,1-smooth(0,95,edge));}return clarity;
 }
 function detailAllowed(x,z,margin=0){
  for(const p of near(z,margin+120)){const l=localPoint(p,x,z);
   if(Math.abs(l.x)<p.width/2+60+margin&&Math.abs(l.z)<p.depth/2+60+margin)return true;
   if(approachDistance(p,l.x,l.z)<70+margin)return true;
  }return false;
 }
 function clues(){
  if(clueCache)return clueCache;
  clueCache=[];
  for(const [index,p]of AUTHORED_DISCOVERIES.map(s=>plan(s.id)).entries())for(const kind of ['billboard','map']){
   let best=null;
   // Ads occupy a different stretch of county road, not the campus or its gate.
   // A seeded host search favors lower relief service corridors and excludes
   // bridges, existing driveways and the ten reserved entrance junctions.
   for(let n=0;n<80;n++){
    const distance=620+index*17+(n%40)*61+(kind==='map'?420:0),z=p.routeZ+(n<40?distance:-distance),side=n%2?1:-1;
    if(world.bridgeAt(z)||world.bridgeAt(z-20)||world.bridgeAt(z+20)||world.landscape().lakeAt(world.roadCenter(z),z)||clueCache.some(c=>Math.abs(c.z-z)<140)||AUTHORED_DISCOVERIES.some(s=>Math.abs(plan(s.id).routeZ-z)<100))continue;
    const width=p.billboard.width,x=world.roadCenter(z)+side*(world.roadHalfWidth(z)+(kind==='billboard'?width/2+20:10)),y=kind==='map'?world.roadHeight(z):world.heightAt(x,z,true);
    if(world.landscape().lakeAt(x,z))continue;
    const angle=Math.PI+side*.12,feet=[-width*.32,width*.32].map(dx=>world.heightAt(x+Math.cos(angle)*dx,z-Math.sin(angle)*dx,true)-y);
    const supportRelief=Math.max(...feet.map(Math.abs));if(kind==='billboard'&&supportRelief>4.5)continue;
    const uneven=Math.abs(world.heightAt(x-18,z,true)-y)+Math.abs(world.heightAt(x+18,z,true)-y);
    const region=world.regionAt(z),score=(kind==='billboard'?Math.max(0,supportRelief-1.5)*30:0)+uneven*2+Math.abs(y-world.roadHeight(z))+(region.weights?.mountain||0)*40-(region.weights?.village||0)*9+n*.04;
    if(!best||score<best.score)best={id:p.id+':'+kind,siteId:p.id,kind,x,y,z,side,angle,footHeights:feet,score};
   }
   if(best)clueCache.push(best);
  }return clueCache;
 }
 function cluesNear(z,radius=64){const cell=Math.floor(z/64),bucket=Math.ceil(radius/32),key=cell+':'+bucket;if(clueNearCache.has(key))return clueNearCache.get(key);const list=clues().filter(c=>Math.abs(c.z-(cell+.5)*64)<bucket*32+52);if(clueNearCache.size>=256)clueNearCache.delete(clueNearCache.keys().next().value);clueNearCache.set(key,list);return list;}

 return {plan,near,influence,treeExcludes,height,waterAt,detailAllowed,clarityAt,clues,cluesNear,all:()=>AUTHORED_DISCOVERIES.map(s=>plan(s.id)),get size(){return cache.size;}};
}

export function discoveryDirections(plan,seed,origin){
 const url=new URL(origin);url.search='';url.hash='';url.searchParams.set('seed',seed);url.searchParams.set('destination',plan.id);
 const km=((180-plan.routeZ)/1000).toFixed(2);
 return {url:url.href,text:`${plan.name} · ${plan.mapCode}\nMere County route ${km} km. ${plan.side>0?'Right':'Left'} turn when travelling away from the start; follow the winding ${Math.round(plan.approachLength)} m service drive and its ${plan.mapCode} trail plates. Return by the same drive.\n${url.href}`};
}
