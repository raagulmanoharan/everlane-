import {PASSES} from './upland-passes.js';

const smooth=(a,b,x)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
};

// Metres above sea level. Air is attached to a saddle, never to the
// suspension, current route selection or the most recently streamed tile.
export function cloudBelts(county){
  const belts=[];
  if(!county?.manifest?.peninsula)return belts;
  const north=county.sites.find(p=>p.id==='north_observatory');
  if(north?.journey?.flyover)belts.push({x:north.x,z:north.z,
    level:north.journey.flyover.deckY+100,radius:1110,depth:21,strength:1});
  for(const {road,index,radius} of [...PASSES,{road:'peninsula-crescent',index:692,radius:980}]){
    const segment=county.roads.get(road);
    if(!segment||index>=segment.count)continue;
    const k=(segment.start+index)*8,a=county.points;
    belts.push({x:a[k],z:a[k+2],level:a[k+1]+6,radius,depth:14,strength:.78});
  }
  return belts;
}

// x is cloud height, y is half-depth, z is extra extinction per metre and
// w is the vertical displacement of the ragged boundary in the volume pass.
export function sampleCloudBelt(belts,eye,time,mist,rain,out){
  for(const belt of belts){
    const dx=eye.x-belt.x,dz=eye.z-belt.z,r=belt.radius;
    if(Math.abs(dx)>=r||Math.abs(dz)>=r)continue;
    const distance=Math.hypot(dx,dz);
    if(distance>=r)continue;
    const coverage=1-smooth(r*.41,r,distance);
    const level=belt.level+4*Math.sin(time*.023+belt.x*.03)+2*Math.sin(time*.051);
    const amount=coverage*belt.strength*(.028+.019*mist+.010*rain);
    out.set(level,belt.depth,amount,14);
    return coverage*belt.strength*(1-smooth(belt.depth*.41,belt.depth+11,Math.abs(eye.y-level)));
  }
  out.set(0,0,0,0);
  return 0;
}
