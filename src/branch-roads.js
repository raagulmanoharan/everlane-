import Alea from 'alea';
const SPACING=1400,HALF_WIDTH=7.2,CACHE_LIMIT=96;
const quietKinds=new Set(['field','wild_grass','bare_ground']);
/** Random-access, non-self-intersecting countryside loops that rejoin the trunk. */
export function createBranchPlanner(seed,{regionAt,placesNear,siteAt,bridgeAt=()=>null,reservedAt=()=>false,enabled=true}){
 // Production now uses destination-connected journey roads. Keep the legacy
 // sampler available to historical tooling without spawning loop-only ramps.
 if(!enabled)return{sample:()=>null,plan:()=>null,get cacheSize(){return 0;},limits:{spacing:SPACING,cache:0}};
 const cache=new Map(),random=(channel,index)=>Alea('everwild-branch-v1',String(seed),channel,String(index))();
 function plan(index){
  index=index||0;
  if(cache.has(index))return cache.get(index);
  const length=940+Math.floor(random('length',index)*100);
  let result=null;
  // Search within the reserved slot rather than discard an entire district
  // because its single nominal center landed on a village or bridge.
  for(const shift of [0,-140,140]){
  const center=index*SPACING+320+shift,start=center-length/2,end=center+length/2;
  let bridgeConflict=false;for(let z=start;z<=end&&!bridgeConflict;z+=8)bridgeConflict=!!bridgeAt(z);
  // Open countryside and mountain corridors can carry a flyover. Requiring
  // three pure forest-biome samples used to push the first entrance 35 km away.
  if(!bridgeConflict&&!reservedAt(start,end)&&random('presence',index)>.15&&[start,center,end].every(z=>(regionAt(z).weights.village||0)<.3)){
   const near=placesNear(center,length/2+100),preferred=-1;
   const safe=side=>{
    for(const p of near){if(p.type==='village'&&Math.abs(p.z-center)<length/2+p.radius+80)return false;
     if(['underpass','overpass','fountain_plaza','playground','monumental_billboard','lonely_tower'].includes(p.type)&&Math.abs(p.z-center)<length/2+90)return false;
     for(const e of p.elements||[]){
      if(quietKinds.has(e.kind)||Math.abs(e.z-center)>=length/2+65)continue;
      // The crossing also visits the opposite side; avoid its existing props.
      if(Number.isFinite(e.offset)&&Number.isFinite(e.z)){
       const t=Math.max(0,Math.min(1,(e.z-start)/length));
       const x=side*(34+random('offset',index)*4)*1.54*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t);
       const footprint=['cafe','lodge','service_station','parking','pump_island'].includes(e.kind)?22:Math.max(6,e.footprintRadius||0);
       if(Math.abs(x-e.side*e.offset)<HALF_WIDTH+footprint)return false;
      }
     }
    }
    for(let z=Math.floor(start/512)*512;z<=end+512;z+=512){const site=siteAt(z+128);if(site.active&&site.side===side&&Math.abs(site.z-center)<length/2+55)return false;}
    return true;
   };
   const side=safe(preferred)?preferred:safe(-preferred)?-preferred:0;
   if(side)result=Object.freeze({id:`branch:${index}`,index,center,start,end,length,side,halfWidth:HALF_WIDTH,maxOffset:34+random('offset',index)*4,kind:'flyover'});
  }
  if(result)break;
  }
  if(cache.size>=CACHE_LIMIT)cache.delete(cache.keys().next().value);cache.set(index,result);return result;
 }
 function sample(z){if(!Number.isFinite(z))throw new RangeError('Branch coordinate must be finite');const index=Math.round((z-320)/SPACING),p=plan(index);if(!p||z<p.start||z>p.end)return null;const t=(z-p.start)/p.length,signedOffset=p.side*p.maxOffset*1.54*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t);const smooth=(x,a,b)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};
  // Finish the at-grade diverge before climbing; achieve full clearance before
  // crossing the trunk. Both ends have the same continuous profile.
  const rise=9*smooth(t,.17,.40)*(1-smooth(t,.60,.83));
  return{...p,side:signedOffset<0?-1:1,offset:Math.abs(signedOffset),signedOffset,rise,join:t<=.17||t>=.83};}
 return{sample,plan,get cacheSize(){return cache.size;},limits:{spacing:SPACING,cache:CACHE_LIMIT}};
}
