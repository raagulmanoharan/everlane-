import {createMountainField} from './mountain-field.js';
import {coastHeight} from './county-coast.js';

const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export const COUNTY_HIGHLANDS=Object.freeze({start:650,full:1600,mix:.55,exteriorBlend:4096,edgeSlopeReach:2048,fineSlopeReach:16,rangeDistance:10500,base:200});

export function countyExteriorDistance(x,z,bounds){
 if(x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ)return 0;
 return Math.hypot(Math.max(bounds.minX-x,0,x-bounds.maxX),Math.max(bounds.minZ-z,0,z-bounds.maxZ));
}

/** Existing baked lowlands remain authoritative. Above the road-free 650 m
 * contour, coherent eroded buttresses replace the old broad cone profile.
 * Beyond the atlas, continue the 2D range instead of extruding the last row
 * forever. This is the shared terrain/collision query, never a camera effect. */
export function createCountyHighlands(seed,bounds){
 const mountains=createMountainField(seed+7117),s=COUNTY_HIGHLANDS;
 return (x,z,height,edgeProfiled=false)=>{
  const distance=countyExteriorDistance(x,z,bounds);
  if(distance===0&&height<=s.start)return height;
  const range=coastHeight(x,z,s.base+mountains.height(x,z,s.rangeDistance,true));
  const massif=edgeProfiled?height:height+(range-height)*s.mix*smooth(s.start,s.full,height);
  return massif+(range-massif)*smooth(0,s.exteriorBlend,distance);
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
