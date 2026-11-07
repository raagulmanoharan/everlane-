import catalog from './scanned-prop-catalog.js';
import {sitePoint} from './authored-sites.js';
import {nearestJourney} from './authored-journeys.js';

export const SCANNED_PROP_SITES=['keeper_pier','hollow_grove'];
export const SCANNED_PROP_LIMITS=Object.freeze({placements:64,visibleTriangles:60000,mainDraws:12,prefetch:1100,publish:160,visible:340,textureAndGeometryBytes:48*1024*1024});
// Deliberately authored, sparse groups. No new destination, random scatter,
// duplicated campus template, or objects on a live driving lane.
export function scannedPropCandidates(id){
 const out=[],put=(asset,x,z,yaw=0,scale=1)=>out.push({asset,x,z,yaw,scale});
 if(id==='keeper_pier'){
  [[-43,-26,.12],[-32,-26,-.18],[-20,-26,.27],[17,-26,-.1],[30,-26,.19],[44,-26,-.24]].forEach(p=>put('coastal-shelf',...p));
  [[-62,-31],[-59,-29],[-57,-28],[-36,-31],[-34,-30],[-14,-29],[13,-30],[15,-28],[39,-30],[41,-29],[56,-33],[58,-31]].forEach(([x,z],i)=>put('mossy-rock',x,z,i*1.73,.8+(i%4)*.11));
  put('fallen-tree',-62,-22,.22);put('fallen-tree',56,-23,-.34,.88);
  put('concrete-barrier',-54,-33,.15);put('rusty-barrel',-53.2,-35.1,.4);put('rusty-barrel',-52.4,-35.5,-.6,.92);
 }else if(id==='hollow_grove'){
  put('fallen-tree',-9.2,-24,.55,1.6);put('fallen-tree',15,18,-.35,.9);put('fallen-tree',65,69,.3);
  [[-10,-25],[-12,-26],[-10,-28],[14,20],[17,21],[16,23],[62,70],[64,72],[67,71]].forEach(([x,z],i)=>put('mossy-rock',x,z,i*2.1,.85+(i%3)*.09));
 }
 return out;
}
export function resolveScannedProps(world,plan){
 const result=[];
 for(const [i,entry] of scannedPropCandidates(plan.id).entries()){
  const dims=catalog.assets[entry.asset].dimensionsMetres.map(v=>v*entry.scale),radius=Math.hypot(dims[0],dims[2])/2;
  const road=plan.journey?nearestJourney(plan,entry.x,entry.z):null;
  if(road&&road.distance<(road.width||8)/2+radius+2.5)continue;
  const p=sitePoint(plan,entry.x,entry.z),y=world.groundHeightAt(p.x,p.z),water=plan.waterLayout;
  if(!Number.isFinite(y))continue;
  if(water&&y<plan.y+water.level+.12&&['concrete-barrier','rusty-barrel'].includes(entry.asset))continue;
  const bury=entry.asset==='coastal-shelf'?.14:entry.asset==='mossy-rock'?.07:entry.asset==='fallen-tree'?.065:.025;
  result.push({...entry,id:plan.id+':scan:'+i,worldX:p.x,worldZ:p.z,y:y-plan.y-bury,dims,bury});
 }
 if(result.length>SCANNED_PROP_LIMITS.placements)throw Error('Scanned prop placement cap');
 return result;
}

export function scannedPropWeights(distance){
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const near=smooth(38,54,distance),far=smooth(115,150,distance);
 return [1-near,near*(1-far),far];
}
