import Alea from 'alea';
const SPACING=1400,HALF_WIDTH=7.2,CACHE_LIMIT=96;
const quietKinds=new Set(['field','wild_grass','bare_ground']);
/** Random-access, non-self-intersecting countryside loops that rejoin the trunk. */
export function createBranchPlanner(seed,{regionAt,placesNear,siteAt,bridgeAt=()=>null,reservedAt=()=>false}){
 const cache=new Map(),random=(channel,index)=>Alea('everwild-branch-v1',String(seed),channel,String(index))();
 function plan(index){
  index=index||0;
  if(cache.has(index))return cache.get(index);
  const center=index*SPACING+320,length=620+Math.floor(random('length',index)*100),start=center-length/2,end=center+length/2;
  let result=null;
  let bridgeConflict=false;for(let z=start;z<=end&&!bridgeConflict;z+=8)bridgeConflict=!!bridgeAt(z);
  if(!bridgeConflict&&!reservedAt(start,end)&&random('presence',index)>.15&&[start,center,end].every(z=>(regionAt(z).weights.countryside||0)>.65&&!(regionAt(z).grassland>.25))){
   const near=placesNear(center,length/2+100),preferred=1;
   const safe=side=>{
    for(const p of near){if(p.type==='village'&&Math.abs(p.z-center)<length/2+p.radius+80)return false;
     if(['underpass','overpass','fountain_plaza','playground','monumental_billboard','lonely_tower'].includes(p.type)&&Math.abs(p.z-center)<length/2+90)return false;
     for(const e of p.elements||[]){
      if(quietKinds.has(e.kind)||Math.abs(e.z-center)>=length/2+65)continue;
      if(e.side===side)return false;
      // The crossing also visits the opposite side; avoid its existing props.
      if(Number.isFinite(e.offset)&&Number.isFinite(e.z)){
       const t=Math.max(0,Math.min(1,(e.z-start)/length));
       const x=side*(25+random('offset',index)*4)*1.54*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t);
       if(Math.abs(x-e.side*e.offset)<HALF_WIDTH+Math.max(5,e.footprintRadius||0))return false;
      }
     }
    }
    for(let z=Math.floor(start/512)*512;z<=end+512;z+=512){const site=siteAt(z+128);if(site.active&&site.side===side&&Math.abs(site.z-center)<length/2+55)return false;}
    return true;
   };
   const side=safe(preferred)?preferred:safe(-preferred)?-preferred:0;
   if(side)result=Object.freeze({id:`branch:${index}`,index,center,start,end,length,side,halfWidth:HALF_WIDTH,maxOffset:25+random('offset',index)*4,kind:'flyover'});
  }
  if(cache.size>=CACHE_LIMIT)cache.delete(cache.keys().next().value);cache.set(index,result);return result;
 }
 function sample(z){if(!Number.isFinite(z))throw new RangeError('Branch coordinate must be finite');const index=Math.round((z-320)/SPACING),p=plan(index);if(!p||z<p.start||z>p.end)return null;const t=(z-p.start)/p.length,signedOffset=p.side*p.maxOffset*1.54*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t);const smooth=(x,a,b)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};const rise=9*smooth(t,.035,.36)*(1-smooth(t,.64,.965));return{...p,side:signedOffset<0?-1:1,offset:Math.abs(signedOffset),signedOffset,rise};}
 return{sample,plan,get cacheSize(){return cache.size;},limits:{spacing:SPACING,cache:CACHE_LIMIT}};
}
