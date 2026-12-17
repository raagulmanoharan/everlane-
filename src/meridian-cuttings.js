// Local metres on the west face. Shape three concave catchments below the
// switchbacks. The gullies overlap around the spurs, with different floors.
const smooth=(a,b,x)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
function bowl(x,z,cx,cz,rx,rz){
  const dx=(x-cx)/rx,dz=(z-cz)/rz;
  return 1-smooth(.48,1,dx*dx+dz*dz);
}
function basins(x,z){
  return Math.max(bowl(x,z,-650,-3,130,172),
    bowl(x,z,-502,-44,100,162),bowl(x,z,-374,4,113,154));
}

// The upper faces are visible from the previous leg. A positive side is
// the right normal (tz, -tx) of the surveyed centreline.
function revetment(s,side){
  return side>0
    ? Math.max(smooth(1240,1290,s)*(1-smooth(1500,1535,s)),
               smooth(1930,1980,s)*(1-smooth(2180,2240,s)))
    : smooth(1595,1645,s)*(1-smooth(1875,1910,s));
}

export function cuttingHeight(plan,local,lane,h){
  const {x,z}=local;
  if(x< -785||x> -246||z< -210||z>175)return h;
  const mask=basins(x,z);
  if(!mask)return h;
  const floor=plan.journey.flyover.deckY+4+(x+712)*.156+z*.036+
    Math.sin(x*.119+z*.064)*2.1+Math.sin(z*.102-x*.038)*3.3;
  let target=Math.min(floor,h);
  if(lane?.edge==='main'){
    // Four-metre triangles span up to 5.66 m on the diagonal. Keep the
    // asphalt and 5.7 m of ground support before cutting back the slope.
    const d=lane.distance-lane.width*.5;
    if(d<=5.7)return h;
    const wall=revetment(lane.s,lane.lateral);
    const cut=smooth(5.7,37,d),wallFace=smooth(5.7,8.65,d)*wall;
    target=Math.min(h+(target-h)*cut,lane.y+.35-wallFace*11.2);
  }
  return h+(target-h)*mask;
}

// Keep low growth on the floor and groups of tall firs at the two ends.
// This only affects the hand-planted ridge reserve, never nearby county woods.
export function gullyCanopy(x,z){
  if(x< -785||x> -246||z< -210||z>175)return 1;
  return 1-smooth(.12,.78,basins(x,z));
}

export function retainingFace(cell){
  if(cell.headland!=='meridian'||cell.edge!=='main')return;
  const i=cell.station<1550||cell.station>1920?0:1;
  const cross=(k,s)=>{
    const p=cell.points[i+2*k],c=cell.centers[k],h=revetment(s,i===0?1:-1);
    const point=(offset,dy)=>[p[0]+(p[0]-c[0])*offset*2/cell.width,
      p[1]+dy,p[2]+(p[2]-c[2])*offset*2/cell.width];
    // Leave the 4 m terrain lattice behind a battered masonry face. The
    // paved shoulder is carried by a gravel bench with a concrete coping.
    return [point(10.15,-.7-11.9*h),point(9.22,-.7+.46*h),
      point(9.26,-.7+.8*h),point(8.63,-.7+.8*h),point(5.6,-.08)];
  };
  if(!revetment(cell.station,i===0?1:-1))return;
  const a=cross(0,cell.fromS),b=cross(1,cell.toS);
  const span=i=>[a[i],a[i+1],b[i],b[i+1]];
  return {face:span(0),lip:span(1),coping:span(2),bench:span(3)};
}
