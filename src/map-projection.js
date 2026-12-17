import {COUNTY} from './county-config.js';

const {minX,maxZ}=COUNTY.bounds;
const columns=384,rows=400,step=200;
const sinElevation=.52;
const metresPerUnit=12.5*Math.sqrt(1-sinElevation**2)/sinElevation;

// Orthographic camera in atlas_blender.py. The same quantised grade carries
// the roadbed in the 3D model and this overlay. Only the northing changes.
export function mapElevation(bytes){
  if(bytes.length!==columns*rows)throw new Error('Incomplete map survey');
  return (x,z)=>{
    const u=Math.min(columns-1,Math.max(0,(x-minX)/step));
    const v=Math.min(rows-1,Math.max(0,(maxZ-z)/step));
    const i=Math.min(columns-2,Math.floor(u)),j=Math.min(rows-2,Math.floor(v));
    const k=j*columns+i,dx=u-i,dy=v-j;
    const a=bytes[k]+dx*(bytes[k+1]-bytes[k]);
    const b=bytes[k+columns]+dx*(bytes[k+columns+1]-bytes[k+columns]);
    return metresPerUnit*(a+dy*(b-a));
  };
}

export const northing=(view,x,z)=>view.regional&&view.rise?z+view.rise(x,z):z;

export function offset({angle,tilt},dx,dz){
  const c=Math.cos(angle),s=Math.sin(angle);
  return [c*dx+s*dz,(s*dx-c*dz)*tilt];
}
export function ground({angle,tilt},u,v){
  const c=Math.cos(angle),s=Math.sin(angle);
  return {x:c*u+s*v/tilt,z:s*u-c*v/tilt};
}
export function project(view,x,z){
  const [u,v]=offset(view,x-view.x,northing(view,x,z)-view.z);
  return [view.width*.5+u*view.scale,view.height*.5+v*view.scale];
}
export function unproject(view,u,v){
  const d=ground(view,(u-view.width*.5)/view.scale,(v-view.height*.5)/view.scale);
  const x=view.x+d.x,height=view.z+d.z;
  if(!view.regional||!view.rise)return {x,z:height};
  // The grade limit in the bake guarantees one solution even in hairpins.
  let a=height-5400,b=height;
  for(let i=0;i<20;i++){
    const mid=(a+b)*.5;
    if(northing(view,x,mid)>height)b=mid;else a=mid;
  }
  return {x,z:(a+b)*.5};
}
