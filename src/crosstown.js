// Local engineering coordinates in metres. East increases along the avenue,
// positive offsets point toward the flyover. The road bake, ground and surface
// hydrology all use this profile. Unrelated releases never opt in.
export const WEST = -8294.3;
export const DATUM = 35.72208854740529;
export const AVENUE = 'mere-city:east:8';
export const STREETS = ['Alder Avenue','Foundry Street','Reservoir Road','Pump Street'];
export const clamp01 = t => Math.min(1,Math.max(0,t));
export const ease = (a,b,x) => {
  const t=clamp01((x-a)/(b-a));
  return t*t*(3-2*t);
};
export function crosstownBend(s) {
  if(s<659||s>856)return 0;
  const t=(s-659)/197;
  return -11*64*(t*(1-t))**3;
}
export function avenueZ(s) {
  // Local centreline fit, used for the shoulders. The authoritative road
  // positions and orientation are interpolated from the released survey.
  return -21399-.045*(s-380)+.000021*(s-380)**2+crosstownBend(s);
}
function ramp(a,b,x) {
  // Integrate a trapezoidal grade with eased vertical curves at both ends.
  const t=clamp01((x-a)/(b-a)),u=Math.min(t,1-t),k=.21;
  const rise=(u<k?.5*u*u/k:u-k*.5)/(1-k);
  return t<.5?rise:1-rise;
}
export function hill(s) {
  if(s<=142||s>=854)return 0;
  return 3.5*(ramp(142,358,s)-ramp(662,854,s))
    +5*(ramp(401,510,s)-ramp(510,619,s));
}
export function hillGround(x,z) {
  const s=x-WEST;
  if(s<142||s>854||z< -21555||z> -21272)return 0;
  const d=z-avenueZ(s);
  return hill(s)*(1-ease(21,d>0?99:145,Math.abs(d)));
}
export function avenueAt(county, metres) {
  const cuts=county.manifest.crosstown?.sections;
  if(!cuts)return null;
  const p=county.points, s=Math.max(0,Math.min(metres,1000));
  const ref=cuts.find(c=>s<=c.end);
  const road=county.roads.get(ref.road), off=s-ref.start;
  let k=road.start*8;
  while(k<(road.start+road.count-2)*8 && p[k+11]<off)k+=8;
  const t=clamp01((off-p[k+3])/(p[k+11]-p[k+3]));
  const at=i=>p[k+i]+t*(p[k+i+8]-p[k+i]),tx=at(4),tz=at(5),n=Math.hypot(tx,tz);
  return {x:at(0),y:at(1),z:at(2),tx:tx/n,tz:tz/n,road:road.id,station:off};
}
export function avenuePose(county,dir=1) {
  const a=avenueAt(county,dir===1?0:1000);
  if(!a)return null;
  const x=a.x+a.tz*1.925*dir,z=a.z-a.tx*1.925*dir;
  const q=county.candidates(x,z).find(v=>v.edge===a.road&&v.structure==='ground');
  if(!q||county.waterLevelAt(x,z)!==null)return null;
  return {x,z,y:q.surfaceY,id:'crosstown',direction:dir,roadId:a.road,yaw:Math.atan2(-a.tx*dir,-a.tz*dir)};
}
