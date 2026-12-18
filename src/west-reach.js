/** Numbered stations on the westbound approach. Keep scenery, collision,
 * route planning and story in the survey's actual metres and directions. */
export const REACH='cross-4-5/part-1-2';
export const STOP=288, PORTAL_EAST=146, PORTAL_WEST=120;
export const DUNWICH={id:'dunwich',name:'Dunwich',road:'dunwich:east:8/part-8-2',index:13};
export const CUTTING={id:'west-reach',name:'West Reach Tunnel',road:REACH,index:PORTAL_EAST+2};
// Surveyed service lamps. Two dead fittings break up the regular pools.
// Both the baked wall shading and the light on the car use this curve.
export const workingLamp=i=>i!==10&&i!==19;
export function lampPool(station){
  const nearest=1+3*Math.round((station-1.5)/3);
  if(nearest<1||nearest>=PORTAL_EAST-PORTAL_WEST||!workingLamp(nearest))return 0;
  const d=(station-nearest-.5)*8;
  return Math.exp(-d*d/35);
}
// Test the swept door and the full side of the car in the bay's coordinates.
// The centre of the left traffic lane is only 2.25 m from the centre line.
export function canBoard(left,ahead,heading,side,local){
  const skew=Math.abs(side);
  return heading>.978 && Math.abs(ahead)<4.65 && left-2.14*skew>4.34 &&
    left+1.99*heading+1.1*skew<8.15 && local.x< -1.75 && Math.abs(local.z)<4.85;
}
export function westReach(atlas){
  const road=atlas.roads.get(REACH);
  if(!road||road.count<STOP+9)return null;
  const p=atlas.points;
  function station(n,left=0,forward=0){
    const i=8*(road.start+n),c=p[i+4],s=p[i+5];
    return {x:p[i]-c*forward-s*left,z:p[i+2]-s*forward+c*left,y:p[i+1]+.055,
      yaw:Math.atan2(c,s),s:p[i+3],tx:-c,tz:-s};
  }
  const stop=station(STOP),man=station(STOP,8.02),shelter=station(STOP,8.86);
  const sign=station(STOP,7.92,12.25);
  // Two outcrops guard a pedestrian recess at the back of the pull-off.
  const stones=[station(STOP,8.86,-1.47),station(STOP,8.9,1.42)];
  const east=station(PORTAL_EAST),west=station(PORTAL_WEST);
  function coverage(q,lighting){
    if(lighting)lighting.pool=0;
    if(q.x>east.x+12||q.x<west.x-12||Math.abs(q.z-west.z)>33)return 0;
    const r=atlas.nearest(q.x,q.z,{radius:14});
    if(!r||r.edge!==REACH||r.distance>6.5||Math.abs(q.y-r.y)>4)return 0;
    if(lighting){
      const a=8*r.index;
      lighting.pool=lampPool(r.index-road.start-PORTAL_WEST+(r.s-p[a+3])/(p[a+11]-p[a+3]));
    }
    return Math.min(1,Math.max(0,Math.min(east.s-r.s,r.s-west.s)/22));
  }
  // A private review start. Neither variant grants progress in ordinary play.
  function start(parked){
    return {...station(parked?STOP:STOP+5,parked?5.25:3.45),id:'west-reach'};
  }
  return {station,man,shelter,sign,stones,stop,east,west,start,coverage};
}

export function reachSolids(world,z,radius){
  if(!world.county?.roads?.get||Math.abs(z+52814)>radius+20)return [];
  const route=westReach(world.county);
  if(!route)return [];
  const {sign,stones}=route;
  const box=(id,p,h,halfExtents,material='rock')=>({
    id,x:p.x,z:p.z,y:world.groundHeightAt(p.x,p.z)+h,rotationY:p.yaw,halfExtents,material
  });
  return [
    box('west-reach-post',route.station(STOP,7.92,12.358),1.04,[.057,1.08,.06],'metal'),
    box('west-reach-board',sign,1.885,[1.03,.223,.032],'metal'),
    ...stones.map((s,i)=>box('west-reach-stone-'+i,s,.24,[.48,.37,.62]))
  ];
}

export function reachClearance(x,z,margin=0){
  if(x<16230-margin||x>17640+margin||z< -53090-margin||z> -52788+margin)return false;
  if(x>17588-margin&&x<17630+margin)
    return Math.abs(z-(-52812.32+.102*(x-17610)))<3.6+margin;
  return x>16276-margin&&x<16526+margin&&Math.abs(z+53056)<14+margin;
}
