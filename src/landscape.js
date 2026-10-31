/** Independent, seeded terrain and sparse bounded lakes. Values depend only on
 * world coordinates, so evaluation order and chunk streaming cannot change it. */
const GRID=1024,CACHE_LIMIT=128;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function seedNumber(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);return h|0;}
function hash(x,z,seed){let h=(Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^seed)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function noise(x,z,seed){const ix=Math.floor(x),iz=Math.floor(z),u=smooth(0,1,x-ix),v=smooth(0,1,z-iz);return (hash(ix,iz,seed)*(1-u)+hash(ix+1,iz,seed)*u)*(1-v)+(hash(ix,iz+1,seed)*(1-u)+hash(ix+1,iz+1,seed)*u)*v;}
export function createLandscape(seed){
 const s=seedNumber(seed),cache=new Map();
 // A shared regional elevation field keeps roads, land and water in the
 // same vertical frame. Cubic B-splines have continuous slopes and curvature.
 function uplift(z,order=0){
  const spacing=1800,u=z/spacing,i=Math.floor(u),t=u-i;
  const a=hash(i-1,0,s+701)*2-1,b=hash(i,0,s+701)*2-1,c=hash(i+1,0,s+701)*2-1,d=hash(i+2,0,s+701)*2-1;
  if(order===1)return 40/spacing*(-((1-t)**2)*a/2+(1.5*t*t-2*t)*b+(-1.5*t*t+t+.5)*c+t*t*d/2);
  if(order===2)return 40/spacing**2*((1-t)*a+(3*t-2)*b+(1-3*t)*c+t*d);
  return 40+40/6*((1-t)**3*a+(3*t**3-6*t*t+4)*b+(-3*t**3+3*t*t+3*t+1)*c+t**3*d);
 }
 function rawHeight(x,z){if(!Number.isFinite(x)||!Number.isFinite(z))throw new RangeError('Landscape coordinates must be finite');return 18+uplift(z)+(noise(x/330,z/420,s)-.5)*16+(noise(x/115,z/155,s+71)-.5)*5;}
 function lakeCell(cx,cz){
  const key=`${cx},${cz}`;if(cache.has(key))return cache.get(key);let lake=null;
  if(hash(cx,cz,s+101)>.43){const x=(cx+hash(cx,cz,s+107))*GRID,z=(cz+hash(cx,cz,s+109))*GRID,rx=90+hash(cx,cz,s+113)*48,rz=80+hash(cx,cz,s+127)*48;
   lake=Object.freeze({id:`lake:${cx},${cz}`,cx,cz,x,z,rx,rz,level:uplift(z)-3,depth:4+hash(cx,cz,s+131)*3});}
  if(cache.size>=CACHE_LIMIT)cache.delete(cache.keys().next().value);cache.set(key,lake);return lake;
 }
 function lakesNear(x,z,radius=0){const found=[];for(let cz=Math.floor((z-radius-140)/GRID);cz<=Math.floor((z+radius+140)/GRID);cz++)for(let cx=Math.floor((x-radius-150)/GRID);cx<=Math.floor((x+radius+150)/GRID);cx++){const lake=lakeCell(cx,cz);if(lake&&Math.abs(lake.x-x)<=radius+lake.rx*1.2&&Math.abs(lake.z-z)<=radius+lake.rz*1.2)found.push(lake);}// Broad roadside waters are independent seeded features. Their inner bank
 // stays beyond the route corridor; smaller lakes still use bridge planning.
 for(let i=Math.floor((z-radius-300)/2048);i<=Math.floor((z+radius+300)/2048);i++){
  if(hash(i,0,s+409)<.42)continue;
  const side=hash(i,0,s+419)<.5?-1:1,lake={id:`shore:${i}`,x:side*175,z:i*2048+1024,rx:120,rz:220+hash(i,0,s+421)*65,level:uplift(i*2048+1024)-3,depth:7};
  if(Math.abs(lake.x-x)<=radius+lake.rx*1.6&&Math.abs(lake.z-z)<=radius+lake.rz*1.6)found.push(lake);
 }
 return found;}
 function distance(lake,x,z){return Math.hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz);}
 function lakeAt(x,z){let best=null,bestDistance=Infinity;for(const lake of lakesNear(x,z,0)){const d=distance(lake,x,z);if(d<(lake.id.startsWith('shore:')?1.6:1.12)&&d<bestDistance){best=lake;bestDistance=d;}}return best?{lake:best,distance:bestDistance}:null;}
 function height(x,z){const base=rawHeight(x,z),entry=lakeAt(x,z);if(!entry)return base;const t=1-smooth(.76,entry.lake.id.startsWith('shore:')?1.6:1.12,entry.distance),bed=entry.lake.level-entry.lake.depth*(1-smooth(.35,1.12,entry.distance));return base+(bed-base)*t;}
 return Object.freeze({uplift,rawHeight,height,lakeCell,lakesNear,lakeAt,distance,get cacheSize(){return cache.size;},limits:{cell:GRID,cache:CACHE_LIMIT,maxLakeRadiusZ:128}});
}
