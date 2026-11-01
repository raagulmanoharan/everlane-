// Connected ridges and point-evaluable, slope-directed erosion. No height-map
// simulation, per-tile random state or growing cache: render/collision agree.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const gradients=[1,0,-1,0,0,1,0,-1,.70710678,.70710678,-.70710678,.70710678,.70710678,-.70710678,-.70710678,-.70710678];
function hash(x,z,seed){let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^seed;h=Math.imul(h^(h>>>13),1274126177);return(h^(h>>>16))>>>0;}
// Quintic gradient noise with its analytic first derivatives. Caller owns out.
export function mountainNoise(x,z,seed,out){
 const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;
 const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fz*fz*fz*(fz*(fz*6-15)+10),du=30*fx*fx*(fx-1)*(fx-1),dv=30*fz*fz*(fz-1)*(fz-1);
 const a=(hash(ix,iz,seed)&7)*2,b=(hash(ix+1,iz,seed)&7)*2,c=(hash(ix,iz+1,seed)&7)*2,d=(hash(ix+1,iz+1,seed)&7)*2;
 const na=gradients[a]*fx+gradients[a+1]*fz,nb=gradients[b]*(fx-1)+gradients[b+1]*fz,nc=gradients[c]*fx+gradients[c+1]*(fz-1),nd=gradients[d]*(fx-1)+gradients[d+1]*(fz-1);
 const lo=na+(nb-na)*u,hi=nc+(nd-nc)*u;
 const lx=gradients[a]+(gradients[b]-gradients[a])*u+(nb-na)*du,hx=gradients[c]+(gradients[d]-gradients[c])*u+(nd-nc)*du;
 const lz=gradients[a+1]+(gradients[b+1]-gradients[a+1])*u,hz=gradients[c+1]+(gradients[d+1]-gradients[c+1])*u;
 out[0]=(lo+(hi-lo)*v)*1.41421356;out[1]=(lx+(hx-lx)*v)*1.41421356;out[2]=(lz+(hz-lz)*v+(hi-lo)*dv)*1.41421356;return out;
}
export function createMountainField(seed){
 const sample=new Float64Array(3),ridge=new Float64Array(3);
 // Gradient noise is zero on every lattice corner. Offset the field per seed
 // so that a world origin is not always a ridge summit beside the spawn road.
 const originX=hash(53,79,seed+1601)/4294967296*70000,originZ=hash(97,31,seed+1607)/4294967296*70000;
 function ridges(x,z){
  mountainNoise(x/12000,z/12000,seed+1709,sample);
  const wx=sample[0]*1300,jxx=1+sample[1]*1300/12000,jxz=sample[2]*1300/12000;
  mountainNoise(x/15000+31,z/15000-17,seed+1721,sample);
  const wz=sample[0]*1300,jzx=sample[1]*1300/15000,jzz=1+sample[2]*1300/15000;
  let px=(x+wx)/8000,pz=(z+wz)/8000,xx=jxx/8000,xz=jxz/8000,zx=jzx/8000,zz=jzz/8000;
  let total=0,gx=0,gz=0,flowX=0,flowZ=0,amp=.54,weight=1,weightX=0,weightZ=0;
  for(let octave=0;octave<5;octave++){
   mountainNoise(px,pz,seed+octave*193,sample);
   const n=sample[0],a=Math.sqrt(n*n+(octave<2?.0036:.0144)),r=1-a,dx=(sample[1]*xx+sample[2]*zx)*(-n/a),dz=(sample[1]*xz+sample[2]*zz)*(-n/a);
   const signal=r*r,sx=2*r*dx,sz=2*r*dz;
   total+=signal*amp*weight;gx+=(sx*weight+signal*weightX)*amp;gz+=(sz*weight+signal*weightZ)*amp;
   // Keep drainage direction on the broad slopes; tiny crest gradients
   // must not flip a whole gully as the sample crosses a summit.
   if(octave===1){flowX=gx;flowZ=gz;}
   weight=.45+.55*signal;weightX=.55*sx;weightZ=.55*sz;amp*=.49;
   const oldX=px,oldXX=xx,oldXZ=xz;
   px=(px*.8-pz*.6)*2.09+13.7;pz=(oldX*.6+pz*.8)*2.09-9.1;
   xx=(xx*.8-zx*.6)*2.09;xz=(xz*.8-zz*.6)*2.09;zx=(oldXX*.6+zx*.8)*2.09;zz=(oldXZ*.6+zz*.8)*2.09;
  }
  const h=Math.max(0,(total-.12)/.76),derivative=h>0?1.32*Math.pow(h,.32)/.76:0;
  ridge[0]=Math.pow(h,1.32);ridge[1]=flowX*derivative;ridge[2]=flowZ*derivative;
 }
 function height(x,z,d,eroded=true){
  const gate=smooth(200,2200,d),amplitude=gate*(1100+1500*smooth(1400,6500,d)+3900*smooth(6500,21000,d));
  if(amplitude===0)return 0;
  ridges(x+originX,z+originZ);let h=ridge[0]*amplitude,gx=ridge[1]*amplitude,gz=ridge[2]*amplitude;
  const cragWeight=smooth(300,900,d)*(1-smooth(4500,8000,d));
  const crags=cragWeight?foothillRelief(x,z,d)*cragWeight:0;
  if(!eroded)return Math.max(0,h+crags);
  // Compact cellular kernels carry stripes downhill. Each octave follows the
  // preceding slope, creating tributary-like gullies instead of random dents.
  // This is an erosion appearance filter, not a hydraulic sediment simulation.
  let cell=1000,depth=185*Math.min(1.6,amplitude/3000);
  for(let octave=0;octave<3;octave++){
   const slope=Math.hypot(gx,gz),gate=1-(1-clamp(slope*.85))**2;
   if(gate<.0001)break;
   const directionLength=Math.sqrt(slope*slope+.16);
   const dirX=-gz/directionLength,dirZ=gx/directionLength,px=x/cell,pz=z/cell,ix=Math.floor(px),iz=Math.floor(pz);
   let sum=0,weights=0,gradX=0,gradZ=0,weightX=0,weightZ=0;
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
    const cx=ix+dx,cz=iz+dz,tx=px-cx-(.30+.4*hash(cx,cz,seed+3109+octave*73)/4294967296),tz=pz-cz-(.30+.4*hash(cx,cz,seed+3181+octave*73)/4294967296);
    const fall=1-tx*tx-tz*tz;if(fall<=0)continue;
    const w=fall*fall*fall,wx=-6*tx*fall*fall,wz=-6*tz*fall*fall,phase=(tx*dirX+tz*dirZ)*4.5,c=Math.cos(phase),s=-Math.sin(phase)*4.5;
    sum+=w*c;weights+=w;gradX+=wx*c+w*s*dirX;gradZ+=wz*c+w*s*dirZ;weightX+=wx;weightZ+=wz;
   }
   if(weights>.00001){
    const v=sum/weights,scale=depth*gate*.5;
    h-=(1-v)*scale;
    gx+=(gradX-v*weightX)/weights*scale/cell;gz+=(gradZ-v*weightZ)/weights*scale/cell;
   }
   cell*=.47;depth*=.46;
  }
  return Math.max(0,h+crags);
 }
 function foothillRelief(x,z,d){
  const gate=smooth(80,240,d);if(!gate)return 0;
  mountainNoise((x+originX)/240,(z+originZ)/310,seed+3509,sample);
  const crest=1-Math.sqrt(sample[0]*sample[0]+.0025);
  mountainNoise((x+originX)/82,(z+originZ)/115,seed+3517,sample);
  const fractures=1-Math.sqrt(sample[0]*sample[0]+.0064);
  // Real geometry on the nearer 4–43 m grids: broken buttresses and angular
  // crests survive silhouetting, while the first 80 m remain untouched.
  return gate*((crest*crest*crest-.50)*105+(fractures*fractures-.52)*26);
 }
 return Object.freeze({height,foothillRelief});
}
