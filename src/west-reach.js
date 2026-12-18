/** Numbered stations on the westbound approach. Keep scenery, collision,
 * route planning and story in the survey's actual metres and directions. */
export const REACH='cross-4-5/part-1-2';
export const STOP=288, PORTAL_EAST=146, PORTAL_WEST=120;
export const DUNWICH={id:'dunwich',name:'Dunwich',road:'dunwich:east:8/part-8-2',index:13};
export const CUTTING={id:'west-reach',name:'West Reach Tunnel',road:REACH,index:PORTAL_EAST+2};
export function westReach(atlas){
  const road=atlas.roads.get(REACH);
  if(!road||road.count<STOP+9)return null;
  const p=atlas.points;
  function station(n,left=0,forward=0){
    const i=8*(road.start+n),c=p[i+4],s=p[i+5];
    return {x:p[i]-c*forward-s*left,z:p[i+2]-s*forward+c*left,y:p[i+1]+.055,
      yaw:Math.atan2(c,s),s:p[i+3],tx:-c,tz:-s};
  }
  const stop=station(STOP),man=station(STOP,6.45);
  const east=station(PORTAL_EAST),west=station(PORTAL_WEST);
  function coverage(q){
    if(q.x>east.x+12||q.x<west.x-12||Math.abs(q.z-west.z)>33)return 0;
    const r=atlas.nearest(q.x,q.z,{radius:14});
    if(!r||r.edge!==REACH||r.distance>6.5||Math.abs(q.y-r.y)>4)return 0;
    return Math.min(1,Math.max(0,Math.min(east.s-r.s,r.s-west.s)/22));
  }
  // A private review start. Neither variant grants progress in ordinary play.
  function start(parked){
    return {...station(parked?STOP:STOP+5,parked?3.7:2.85),id:'west-reach'};
  }
  return {station,man,stop,east,west,start,coverage};
}

export function reachClearance(x,z,margin=0){
  if(x<16230-margin||x>17640+margin||z< -53090-margin||z> -52788+margin)return false;
  if(x>17588-margin&&x<17630+margin)
    return Math.abs(z-(-52812.32+.102*(x-17610)))<3.6+margin;
  return x>16276-margin&&x<16526+margin&&Math.abs(z+53056)<14+margin;
}
