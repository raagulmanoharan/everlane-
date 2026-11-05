// Construction-only habitat for the wet Ash Basin. This is local rainfall
// convergence and terrain wind shelter, not a watershed or flood simulation.
export const BADLANDS_ECOLOGY_STEP=16;
export const BADLANDS_ECOLOGY_BYTES=5*5*2*Float32Array.BYTES_PER_ELEMENT;
export const BADLANDS_ECOLOGY_EXTRA_READS=56;
const size=64,step=BADLANDS_ECOLOGY_STEP,stride=9;
const directions=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
const windLength=Math.hypot(.92,.39),windX=.92/windLength,windZ=.39/windLength;
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

function heightAt(heights,x,z){
 const ix=Math.min(7,Math.max(0,Math.floor(x))),iz=Math.min(7,Math.max(0,Math.floor(z))),u=clamp(x-ix),v=clamp(z-iz),i=iz*stride+ix;
 return (heights[i]*(1-u)+heights[i+1]*u)*(1-v)+(heights[i+stride]*(1-u)+heights[i+stride+1]*u)*v;
}

/** A two-cell halo gives shared tile edges exactly the same neighborhood. */
export function deriveBadlandsEcology(heights,ox,oz){
 const values=new Float32Array(50);
 for(let iz=2;iz<=6;iz++)for(let ix=2;ix<=6;ix++){
  const center=iz*stride+ix,h=heights[center];let incoming=0;
  for(const [dx,dz] of directions){
   const nx=ix+dx,nz=iz+dz,nh=heights[nz*stride+nx];let steepest=.0005,destination=-1;
   for(const [tx,tz] of directions){
    const next=(nz+tz)*stride+nx+tx,slope=(nh-heights[next])/(step*Math.hypot(tx,tz));
    if(slope>steepest){steepest=slope;destination=next;}
   }
   if(destination===center)incoming++;
  }
  const runoff=clamp((incoming-.65)/3.35);
  // Positive horizon slope upwind means a lee pocket. The prevailing direction
  // is stable habitat; transient gust animation does not rebuild plant colonies.
  let horizon=0;
  for(const distance of [16,32])horizon=Math.max(horizon,(heightAt(heights,ix-windX*distance/step,iz-windZ*distance/step)-h)/distance);
  const i=((iz-2)*5+ix-2)*2;values[i]=runoff;values[i+1]=smooth(.014,.14,horizon);
 }
 return {ox,oz,values};
}

export function* buildBadlandsEcology(world,geometry,ox,oz){
 const aridity=geometry.attributes.aridity;
 if(!world.county||world.size!==size||!aridity?.array.some(v=>v>0))return null;
 const positions=geometry.attributes.position,segments=Math.round(Math.sqrt(positions.count))-1;
 if(segments!==16)return null;
 const heights=new Float32Array(stride*stride);let reads=0;
 for(let iz=0;iz<stride;iz++)for(let ix=0;ix<stride;ix++){
  const inner=ix>=2&&ix<=6&&iz>=2&&iz<=6;
  // Float32 on both paths matches the rendered terrain vertices and prevents
  // an interior/halo precision difference at a neighboring tile's shared edge.
  heights[iz*stride+ix]=inner?positions.getY((iz-2)*4*17+(ix-2)*4):world.heightAt(ox+(ix-4)*step,oz+(iz-4)*step);
  if(!inner&&++reads%4===0)yield;
 }
 return deriveBadlandsEcology(heights,ox,oz);
}

/** Bilinear habitat keeps stature and species probabilities free of grid edges. */
export function sampleBadlandsEcology(field,x,z,out){
 const gx=Math.max(0,Math.min(4,(x-field.ox+32)/step)),gz=Math.max(0,Math.min(4,(z-field.oz+32)/step)),ix=Math.min(3,Math.floor(gx)),iz=Math.min(3,Math.floor(gz)),u=gx-ix,v=gz-iz,i=(iz*5+ix)*2,a=field.values;
 for(let c=0;c<2;c++)out[c]=(a[i+c]*(1-u)+a[i+2+c]*u)*(1-v)+(a[i+10+c]*(1-u)+a[i+12+c]*u)*v;
 return out;
}
