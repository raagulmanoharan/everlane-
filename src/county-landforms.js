import {mountainNoise} from './mountain-field.js';

const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
// Named landscape envelopes, not camera-relative hills. Coordinates follow the
// whole approach valleys and remain fixed when the driver leaves the road.
export const COUNTY_LANDFORMS=Object.freeze({roadMargin:14,roadFeather:286,queryRadius:320,
 regions:Object.freeze([
  {id:'blackwater-hills',x:-25100,z:-26500,angle:-.31,rx:3300,rz:2300,
   ridges:[[-650,-440,1500,430,158],[650,-680,1550,580,205],[-200,570,1700,530,124],[1500,920,1500,600,178]]},
  {id:'ash-valley',x:21200,z:-60580,angle:.28,rx:5200,rz:2800,
   ridges:[[-900,-470,2300,470,194],[1800,-950,2500,780,288],[-400,690,2400,620,156],[2300,1120,2200,820,246]]},
  {id:'black-fell-foothills',x:26300,z:-27300,angle:-.48,rx:3900,rz:3200,
   ridges:[[-450,-450,1300,650,117],[900,340,1700,650,173],[1700,-1050,2100,850,236],[-1550,950,1300,580,88]]},
 ])});

const fell=COUNTY_LANDFORMS.regions[2],fellC=Math.cos(fell.angle),fellS=Math.sin(fell.angle);
export function blackFellReliefWeight(x,z,height){
 const dx=x-fell.x,dz=z-fell.z;
 if(Math.abs(dx)>fell.rx+fell.rz||Math.abs(dz)>fell.rx+fell.rz||height<=2||height>=650)return 0;
 const u=dx*fellC+dz*fellS,v=-dx*fellS+dz*fellC;
 return (1-smooth(.75,1,Math.hypot(u/fell.rx,v/fell.rz)))*smooth(2,22,height)*(1-smooth(450,650,height));
}

/** Broad overcast illumination otherwise hides actual gully geometry. This
 * reuses the finished grid's four neighbours, not extra height queries or a
 * fullscreen effect. Outside Black Fell it is bit-identical to the old term. */
export function countyLandformDamp(x,z,height,around,step){
 const weight=blackFellReliefWeight(x,z,height),cavity=Math.max(0,around-height)/step;
 return 1-Math.min(.10+.22*weight,cavity*(.38+.72*weight));
}

// One diagnosed deep regional-road cutting. The wider grading corridor is
// local and C1; all other routes keep the existing 100 m spatial query.
export function regionalCuttingWeight(x,z){
 const dx=x-24672.435546875,dz=z+26119.41015625;
 if(Math.abs(dx)>1800||Math.abs(dz)>2200)return 0;
 const along=dx*.6019493471657477-dz*.7985342719299718,
   across=dx*.7985342719299718+dz*.6019493471657477;
 return 1-smooth(.55,1,Math.hypot(along/2200,across/500));
}

/** Shared physical terrain. Broad overlapping spurs supply enclosure, while
 * eroded subsidiary folds avoid a smooth dome or identical paired trench.
 * All existing engineered road beds retain exactly their original elevation.
 * The field has no allocations, cache, camera state or additional draw calls. */
export function createCountyLandforms(seed,roadClearance=()=>Infinity){
 const noise=new Float64Array(3),settings=COUNTY_LANDFORMS;
 const regions=settings.regions.map(r=>({...r,c:Math.cos(r.angle),s:Math.sin(r.angle)}));
 return (x,z,height)=>{
  if(height<=2||height>=650)return 0;
  let total=0;
  for(const r of regions){
   const dx=x-r.x,dz=z-r.z,u=dx*r.c+dz*r.s,v=-dx*r.s+dz*r.c;
   if(Math.abs(u)>=r.rx||Math.abs(v)>=r.rz)continue;
   const edge=1-smooth(.75,1,Math.hypot(u/r.rx,v/r.rz));
   if(!edge)continue;
   mountainNoise((x+1371)/420,(z-3371)/580,seed+4921,noise);const warp=noise[0];
   mountainNoise((x+391)/155+warp*.5,(z-1391)/235,seed+4931,noise);
   const tributary=1-Math.exp(-Math.abs(noise[0])*7),fold=.82+.18*tributary;
   let drainage=0;
   if(r.id==='black-fell-foothills'){
    // The old broad middle shelf needs visible channels rather than another
    // dome. Channels run down the cross-slope, with slowly wandering branches
    // and 110–220 m tributary spacing resolved by the existing 16/32 m grids.
    // This changes the shared terrain, not just its normal or snow material.
    mountainNoise(u/190+warp*.42,v/650+17.3,seed+4943,noise);
    const main=1-smooth(.035,.36,Math.abs(noise[0]));
    mountainNoise(u/113+warp*.3,v/410-31.7,seed+4951,noise);
    const branch=1-smooth(.025,.30,Math.abs(noise[0]));
    drainage=42*main+12*branch;
   }
   let sum=0;
   for(const [ru,rv,length,width,amplitude] of r.ridges){
    const across=(v-rv-warp*width*.16)/width,along=(u-ru)/length;
    const radius=Math.hypot(along,across);
    const profile=1-smooth(.04,1,radius),mass=amplitude*profile;
    sum+=r.id==='black-fell-foothills'
      ?mass-Math.min(mass*.52,drainage*smooth(.08,.65,profile))
      :mass*fold;
   }
   total+=sum*edge;
  }
  if(total===0)return 0;
  const clear=roadClearance(x,z,settings.queryRadius),road=smooth(settings.roadMargin,settings.roadMargin+settings.roadFeather,clear);
  return total*road*smooth(2,22,height)*(1-smooth(450,650,height));
 };
}
