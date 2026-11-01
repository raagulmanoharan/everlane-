// World-space geography, independent of camera movement and generation order.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
function hash(x,z,s){let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^s;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function noise(x,z,s){const ix=Math.floor(x),iz=Math.floor(z),u=smooth(0,1,x-ix),v=smooth(0,1,z-iz);return mix(mix(hash(ix,iz,s),hash(ix+1,iz,s),u),mix(hash(ix,iz+1,s),hash(ix+1,iz+1,s),u),v);}
export const EXPLORATION_LIMITS=Object.freeze({detail:640,minimum:20000,maximum:28000,view:48000,lakeCache:32});
export function createWorldBoundary(seed,{roadCenter=()=>0,baseHeight=()=>40,uplift=()=>40}={}){
 const s=seed|0,lakes=new Map();
 const offset=(x,z)=>x-roadCenter(z);
 const limit=(z,side)=>20000+8000*noise(side*17,z/18000,s+301);
 function lake(cell,side){
  const key=`${side}:${cell}`;if(lakes.has(key))return lakes.get(key);
  let plan=null;
  if(hash(cell,side,s+719)>.48){
   const z=cell*16000+8000,radius=5300+hash(cell,side,s+733)*1300;
   plan=Object.freeze({id:`boundary-water:${key}`,side,z,radius,shore:640+hash(cell,side,s+739)*650,level:uplift(z)-14,depth:24+hash(cell,side,s+743)*42});
  }
  if(lakes.size>=EXPLORATION_LIMITS.lakeCache)lakes.delete(lakes.keys().next().value);lakes.set(key,plan);return plan;
 }
 function shoreAt(plan,z){const u=Math.abs((z-plan.z)/plan.radius);if(u>=1)return Infinity;return plan.shore+(1-Math.sqrt(1-u*u))*12500+(noise(z/630,plan.side*13,s+751)-.5)*240;}
 function coastAt(z,side){const plan=lake(Math.floor(z/16000),side);if(!plan)return null;const shore=shoreAt(plan,z);return Number.isFinite(shore)?{plan,shore,weight:1-smooth(1600,2800,shore)}:null;}
 function basinAt(x,z){const side=x<roadCenter(z)?-1:1,plan=lake(Math.floor(z/16000),side);if(!plan)return null;
  const shore=shoreAt(plan,z),d=Math.abs(offset(x,z)),outer=limit(z,side)+2600;
  if(d<shore-260||d>outer+600)return null;
  const weight=smooth(shore-240,shore+150,d)*(1-smooth(outer-500,outer+500,d));
  return {plan,shore,outer,weight};
 }
 function heightAt(x,z){
  const dx=offset(x,z),side=dx<0?-1:1,d=Math.abs(dx),base=baseHeight(x,z);
  const ridge=(center,width,amplitude,index)=>{
   const warp=(noise(z/1900,index*7+side,s+index*37)-.5)*width*.8;
   const cross=Math.exp(-(((d-center-warp)/width)**2));
   // Smooth ridge crests avoid needle-like cusps at the noise midpoint.
   const ridgeSample=noise(z/(950+index*210),side*19+index,s+index*97);
   const crest=.30+.70*Math.sin(ridgeSample*Math.PI)**2;
   const erosion=.72+.28*noise(x/420+noise(z/600,side,s+331)*2,z/510,s+index*131);
   return cross*amplitude*crest*erosion;
  };
  const mountains=ridge(1250,950,480,1)+ridge(3900,1600,1900,2)+ridge(9000,3100,4300,3)+ridge(17000,4300,6400,4);
  const outerWall=smooth(limit(z,side)-1200,limit(z,side)+500,d)*(4200+1800*noise(z/1100,side,s+997));
  let height=base+mountains+outerWall;
  const coast=coastAt(z,side);
  if(coast&&coast.weight>0){const bank=mix(base,coast.plan.level+2,smooth(120,coast.shore,d));height=mix(height,bank,coast.weight*(1-smooth(coast.shore,coast.shore+160,d)));}
  const basin=basinAt(x,z);
  if(basin)height=mix(height,basin.plan.level-basin.plan.depth*(.65+.35*noise(x/1800,z/1200,s+769)),basin.weight);
  return height;
 }
 function waterLevelAt(x,z){const b=basinAt(x,z);return b&&b.weight>.01&&heightAt(x,z)<b.plan.level?b.plan.level:null;}
 return Object.freeze({heightAt,waterLevelAt,basinAt,coastAt,shoreAt,limit,offset,
  detailAllowed:(x,z,margin=0)=>Math.abs(offset(x,z))<=EXPLORATION_LIMITS.detail+margin,
  outside:(x,z)=>!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(offset(x,z))>limit(z,x<roadCenter(z)?-1:1),
  lakesNear(z,radius=36000){const result=[];for(let cell=Math.floor((z-radius-6600)/16000);cell<=Math.floor((z+radius+6600)/16000);cell++)for(const side of [-1,1]){const p=lake(cell,side);if(p)result.push(p);}return result;},
  get cacheSize(){return lakes.size;},limits:EXPLORATION_LIMITS,
 });
}

/** Height-aware immersion preserves bridge/flyover decks above the same water. */
export function recoveryReason(world,position){
 if(world.boundary?.().outside(position.x,position.z))return 'boundary';
 const level=world.waterLevelAt?.(position.x,position.z);
 if(level!==null&&level!==undefined&&position.y<level+.55)return 'water';
 return null;
}
