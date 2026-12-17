import {createMountainField,mountainNoise} from './mountain-field.js';
import {coastHeight} from './county-coast.js';

const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export const COUNTY_HIGHLANDS=Object.freeze({start:650,full:1600,mix:.55,exteriorBlend:18800,edgeSlopeReach:2048,fineSlopeReach:16,rangeDistance:10500,base:200});

export function countyExteriorDistance(x,z,bounds){
 if(x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ)return 0;
 return Math.hypot(Math.max(bounds.minX-x,0,x-bounds.maxX),Math.max(bounds.minZ-z,0,z-bounds.maxZ));
}

// Axial coordinates in metres, two radii, strike (radians) and relief.
// Branches continue both sides of the release boundary. The openings line
// up with Bracken, the Greywater drainage, the basin and the sound.
const ridges=[
  [-30100,7400,7350,2500,-.65,1230],[-21800,4800,4400,2440,.86,1780],
  [-11100,8100,7600,3570,-.42,1980],[-6500,4940,3200,1700,-.9,840],
  [6800,6650,8700,2940,.46,1580],[14800,5450,5100,2150,-.63,2470],
  [19200,7850,4300,3000,1.14,1620],[29700,8400,7000,2800,.81,2100],
  [32200,-4200,9000,3360,1.04,1890],[30600,-11500,4200,1850,-1.28,1420],
  [33700,-23000,11400,3590,.98,2540],[31500,-28900,6300,2390,-.93,1540],
  [31100,-41500,5000,2770,1.08,2160],[34300,-48700,8500,3130,-1.27,1880],
  [32900,-61500,7500,3330,.87,1380],[30100,-65000,4200,1630,-1.03,920],
  [23200,-72600,8400,3280,.89,1980],[17500,-78600,6800,2500,.68,1160],
  [2700,-74300,5840,3140,-1.02,1810],[-2300,-79100,6600,2590,.91,850],
  [-18600,-73800,8100,3600,.76,2260],[-22500,-77400,5400,2210,-.67,1050],
  [-29900,-75000,3900,2300,.94,420],
  [39100,-37300,10400,4230,-1.11,1830],[-1900,14300,8800,4100,.53,2210],
  [-13500,16600,7400,2960,.75,1610],
].map(([x,z,a,b,t,h])=>({x,z,a,b,h,c:Math.cos(t),s:Math.sin(t)}));

export function createCountyHighlands(seed,bounds){
 const mountains=createMountainField(seed+7117),s=COUNTY_HIGHLANDS;
 const sample=new Float64Array(3);
 function skyline(x,z,raw){
  const fold=mountainNoise(x/4810+.7,z/6150,seed+117,sample)[0];
  const tributary=mountainNoise(x/2830,z/2230-.4,seed+521,sample)[0];
  const u=x+fold*1160+tributary*260,v=z+tributary*480-fold*743;
  let peak=0;
  for(const r of ridges){
   const dx=u-r.x,dz=v-r.z;
   if(Math.abs(dx)>r.a||Math.abs(dz)>r.a)continue;
   const along=(dx*r.c+dz*r.s)/r.a,across=(dx*r.s-dz*r.c)/r.b;
   const falloff=1-along*along-across*across;
   if(falloff>0)peak=Math.hypot(peak,r.h*falloff*falloff);
  }
  return coastHeight(x,z,126+68*fold+42*tributary+raw*.075+peak*(.46+raw*.00034));
 }
 return (x,z,height,edgeProfiled=false)=>{
  const inset=Math.min(bounds.maxX-x,bounds.maxZ-z,z-bounds.minZ);
  // No admitted road or shoulder enters this strip. Keep the lowland hot
  // path free of new sampling, caches and allocations.
  if(inset>=3380&&x>=bounds.minX&&height<=s.start)return height;
  const distance=countyExteriorDistance(x,z,bounds);
  const raw=mountains.height(x,z,s.rangeDistance,true);
  const range=coastHeight(x,z,s.base+raw);
  if(distance>0){
   if(distance>=s.exteriorBlend)return range;
   const next=skyline(x,z,raw);
   const shoulder=height+(next-height)*smooth(0,940,distance);
   // The back range does not start along a parallel offset either.
   // Drainages carry through the silhouette for several kilometres.
   const valley=mountainNoise(x/11300+12.1,z/8600-4.7,seed+349,sample)[0];
   const lee=mountainNoise(x/19700,z/14600,seed+991,sample)[0];
   const saddle=smooth(-.54,.62,valley*.7+lee*.6);
   const onset=3200+5750*saddle;
   return shoulder+(range-shoulder)*smooth(onset,onset+9500,distance);
  }
  const massif=edgeProfiled?height:height+(range-height)*s.mix*smooth(s.start,s.full,height);
  if(inset>=3380||height<0)return massif;
  // Ease the old perimeter uplift into several independently oriented
  // catchments long before its old summit row. No extrusion along the coast.
  const weight=1-smooth(1750,3380,inset);
  const toe=massif+(Math.min(235,massif)-massif)*(1-smooth(2510,3380,inset));
  return toe+(skyline(x,z,raw)-toe)*weight;
 };
}

// Clamped data has zero outward derivative. Preserve the boundary sample's
// slope for the short continuation before the independent 2D field takes over.
// The smooth bounded decay cannot extrapolate a cliff across the far world.
export function extendCountyEdgeSlope(x,z,height,dx,dz,bounds,fineDx=dx,fineDz=dz){
 const ox=x-Math.max(bounds.minX,Math.min(bounds.maxX,x)),oz=z-Math.max(bounds.minZ,Math.min(bounds.maxZ,z)),distance=Math.hypot(ox,oz);
 if(distance===0)return height;
 const fine=Math.exp(-distance/COUNTY_HIGHLANDS.fineSlopeReach)*(1-smooth(128,256,distance));
 return height+(ox*dx+oz*dz)*Math.exp(-distance/COUNTY_HIGHLANDS.edgeSlopeReach)+(ox*(fineDx-dx)+oz*(fineDz-dz))*fine;
}
