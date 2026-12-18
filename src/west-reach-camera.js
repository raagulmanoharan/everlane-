import {PORTAL_WEST,PORTAL_EAST,westReach} from './west-reach.js';

// Match westBore's 5.94 x 4.16 m barrel vault above the vertical walls.
// Inset the lens path for the projecting lamps, ribs and near-plane corners.
const halfWidth=5.18,rise=3.62,spring=2.66;

export function createBoreClip(atlas){
  const route=atlas?.roads?.get&&westReach(atlas);
  if(!route)return null;
  const {station,west,east}=route,spans=[];
  for(let i=PORTAL_WEST;i<PORTAL_EAST;i++){
    const a=station(i),b=station(i+1),length=Math.hypot(b.x-a.x,b.z-a.z);
    // Overlap adjoining sections on the outside of bends. Continue the
    // two portal tangents out over the approaches for a gradual pull-in.
    spans.push({a,tx:(b.x-a.x)/length,tz:(b.z-a.z)/length,grade:(b.y-a.y)/length,
      start:i===PORTAL_WEST?-30:-.15,end:length+(i===PORTAL_EAST-1?30:.15)});
  }
  return function clip(from,to,limit){
    if(from.x<west.x-31||from.x>east.x+31||Math.abs(from.z-west.z)>24)return limit;
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
    // Ease in before the closest end of a full boom can reach a portal.
    // Base this on the pivot, so looking back along a wing wall cannot
    // snap the lens several metres as the car passes the opening.
    const approach=Math.max((from.x-west.x)*west.tx+(from.z-west.z)*west.tz,
      (east.x-from.x)*east.tx+(east.z-from.z)*east.tz);
    const scale=1+Math.max(0,approach-8)*.075;
    for(const {a,tx,tz,grade,start,end} of spans){
      const x=from.x-a.x,z=from.z-a.z;
      const along=x*tx+z*tz,travel=dx*tx+dz*tz;
      // Clip the boom to this finite span before testing its cross-section.
      let lo=0,hi=limit;
      if(Math.abs(travel)<1e-7){
        if(along<start||along>end)continue;
      }else{
        const u=(start-along)/travel,v=(end-along)/travel;
        lo=Math.max(0,Math.min(u,v));hi=Math.min(limit,Math.max(u,v));
        if(lo>hi)continue;
      }
      const inside=t=>{
        const station=along+t*travel;
        const side=((x+t*dx)*tz-(z+t*dz)*tx)/halfWidth;
        const top=Math.max(0,from.y+t*dy-a.y-grade*station-spring)/rise;
        return side*side+top*top<=scale*scale;
      };
      // Each inset span is convex. Only solve for a crossing when the
      // endpoint leaves the vault, avoiding visible steps on a slow orbit.
      if(inside(lo)){
        if(inside(hi))continue;
        for(let i=0;i<10;i++){
          const mid=(lo+hi)*.5;
          if(inside(mid))lo=mid;else hi=mid;
        }
      }
      limit=Math.max(0,lo-.005);
    }
    return limit;
  };
}
