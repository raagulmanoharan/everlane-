import {mountainNoise} from './mountain-field.js';
import {COUNTY_DISTRICTS,districtWeight} from './county-districts.js';
import {COUNTY_ROAD_SUPPORT_MARGIN} from './county-terrain-detail.js';

const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const basin=COUNTY_DISTRICTS.find(d=>d.id==='ash-basin');
export const COUNTY_BADLANDS=Object.freeze({
 minimum:-3,maximum:10,altitudeStart:300,altitudeEnd:500,
 slopeStart:.16,slopeEnd:.36,roadMargin:COUNTY_ROAD_SUPPORT_MARGIN+8,
 roadFeather:72,queryRadius:112,districtFade:.82,districtEdge:1,
});

/** Low basin spurs and connected drainage, between small soil relief and the
 * distant range. This returns metres, never a render-only displacement. The
 * supplied clearance is to the actual road edge (including junction pads),
 * so terrain, plants and collision retain one protected support surface. */
export function createCountyBadlandRelief(seed,roadClearance=()=>Infinity){
 const n=new Float64Array(3),s=COUNTY_BADLANDS;
 return (x,z,height,slope)=>{
  if(Math.abs(x-basin.x)>=basin.rx||Math.abs(z-basin.z)>=basin.rz||height<=0||height>=s.altitudeEnd||slope>=s.slopeEnd)return 0;
  // Landform changes stop at the geographic basin edge. Its climate/planting
  // weight has a wider10% fringe that also belongs to neighbouring lowlands.
  const basinWeight=1-smooth(s.districtFade,s.districtEdge,Math.hypot((x-basin.x)/basin.rx,(z-basin.z)/basin.rz)),
    gate=districtWeight(basin,x,z)*basinWeight*smooth(0,20,height)*(1-smooth(s.altitudeStart,s.altitudeEnd,height))*(1-smooth(s.slopeStart,s.slopeEnd,slope));
  if(gate===0)return 0;
  const road=smooth(s.roadMargin,s.roadMargin+s.roadFeather,roadClearance(x,z,s.queryRadius));
  if(road===0)return 0;
  mountainNoise((x+8137)/590,(z-1973)/710,seed+4861,n);const warp=n[0];
  mountainNoise((x+8137)/215+warp*.68,(z-1973)/305-warp*.42,seed+4871,n);
  const channel=Math.abs(n[0]),bench=smooth(.15,.56,channel),swale=1-smooth(.015,.15,channel);
  mountainNoise((x+8137)/78+warp*.29,(z-1973)/113-warp*.21,seed+4889,n);
  const tributary=1-Math.min(1,Math.abs(n[0]));
  // Bench and channel kernels have disjoint support: their analytic range is
  // [-3,+10] m without a clipped crest or a discontinuous terrace step.
  const relief=10*bench*(.78+.22*tributary)-3*swale*(.65+.35*tributary);
  return relief*gate*road;
 };
}
