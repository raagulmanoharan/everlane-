import {mountainNoise} from './mountain-field.js';

import {COUNTY_DISTRICTS,districtWeight} from './county-districts.js';

const basin=COUNTY_DISTRICTS.find(d=>d.id==='ash-basin');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// Terrain and its collider use a 4 m grid. Every triangle touching the road
// needs its three corners below the pavement, including diagonally adjacent
// samples. This support bed is soil geometry, not a six-metre visible shoulder.
export const COUNTY_ROAD_SUPPORT_MARGIN=Math.SQRT2*4+.35;
export const COUNTY_GRADING_RADIUS=100;

/** Coherent high-massif spurs at scales the distant grid can resolve. The
 * county's roads are all below 250 m; the smooth 650 m gate keeps their
 * engineered terrain untouched. Render and collision use this same field. */
export function createCountySummitDetail(seed){
 const n=new Float64Array(3);
 return function summit(x,z,height){
  if(height<=650)return 0;
  mountainNoise((x+15731)/1850,(z-8137)/1420,seed+4831,n);
  const broad=n[0],spur=(1-Math.min(1,Math.sqrt(broad*broad+.0036)))**2-.62;
  mountainNoise((x+15731)/710+broad*.55,(z-8137)/920-broad*.4,seed+4837,n);
  const fold=(1-Math.min(1,Math.sqrt(n[0]*n[0]+.0064)))**2-.60;
  // Rounded ridge kernels and warped subsidiary folds break broad cones into
  // linked buttresses. No tiny teeth, camera displacement or extra triangles.
  // The analytic range is [-196.8,82.976] m before the altitude fade.
  return smooth(650,1600,height)*(spur*240+fold*80);
 };
}

/** Bounded point-evaluable erosion appearance below the baked terrain scale.
 * This is geometry, sampled identically by visible terrain and collision. It
 * is not a hydraulic simulation and does not grow a cache during exploration. */
export function createCountyTerrainDetail(seed,passRelief){
 const n=new Float64Array(3),summit=createCountySummitDetail(seed);
 return function relief(x,z,height,slope){
  if(height<-.8)return 0;
  const rock=smooth(.035,.32,slope),shore=smooth(-.8,9,height);
  mountainNoise(x/510+19.3,z/630-8.7,seed+4801,n);const warp=n[0];
  mountainNoise(x/145+warp*.75,z/188-warp*.43,seed+4813,n);
  const ridge=Math.pow(1-Math.min(1,Math.abs(n[0])),2.5)-.55;
  // A connected erosion channel network is narrow at the bottom and blends
  // into shoulders: broad gullies remain legible beneath the material maps.
  mountainNoise(x/53+warp*.35,z/79+warp*.62,seed+4817,n);
  const channel=Math.exp(-Math.abs(n[0])*12),talus=n[0];
  mountainNoise(x/13.7+31,z/19.1-17,seed+4829,n);
  const soil=n[0];
  // Undulate low country too. Reuse the existing four noise octaves,
  // keeping the coastline and the measured highlands free of extra folds.
  const foothill=smooth(14,72,height)*(1-smooth(320,600,height));
  // Ash Basin has its own sculpted gullies and engineered road setbacks.
  const ordinary=Math.abs(z-basin.z)>1.1*basin.rz?1:1-districtWeight(basin,x,z);
  const rolling=ordinary*foothill*(warp*13+ridge*5.4+talus*1.8-channel*1.1);
  const detail=shore*(ridge*(1.8+rock*10.5)-channel*rock*3.4+talus*(.35+rock*.9)+soil*(.16+rock*.28))+summit(x,z,height)+rolling;
  return passRelief&&foothill ? passRelief(x,z,height+detail,warp,ridge,talus)-height : detail;
 };
}

// The road-to-ground transition follows an engineered bench, then an irregular
// eroded cutting or a shallower fill slope, instead of a smooth symmetric bowl.
export function gradedRoadBank(base,roadY,distance,width,{surface='asphalt',x=0,z=0,seed=0,maxRadius=COUNTY_GRADING_RADIUS,cutRatio=1.65}={}){
 const shoulder=surface==='gravel'||surface==='dirt'?1.05:1.55;
 const beyond=distance-width*.5;
 if(beyond<=shoulder)return roadY;
 if(beyond<=COUNTY_ROAD_SUPPORT_MARGIN){
  const t=(beyond-shoulder)/(COUNTY_ROAD_SUPPORT_MARGIN-shoulder);
  // A shallow drainage swale belongs beside the visible shoulder. Keeping
  // this bed at or below the datum prevents coarse land triangles piercing
  // the carriageway when it crosses a steep cut at an oblique angle.
  return roadY-.13*Math.sin(t*Math.PI)**2;
 }
 const cut=base-roadY,d=beyond-COUNTY_ROAD_SUPPORT_MARGIN;
 const irregular=1.02+.25*Math.sin(x*.008+Math.sin(z*.011)*1.7)+.12*Math.sin(z*.019+x*.007+seed*.001);
 const reach=Math.min(maxRadius-width*.5-COUNTY_ROAD_SUPPORT_MARGIN-1,Math.max(13,Math.abs(cut)*(cut>0?cutRatio:1.8))*irregular);
 if(d>=reach)return base;
 const t=clamp(d/reach);
 // A cut has a narrow talus toe and a steeper exposed face; an embankment
// uses a gentler fill slope. Both end with zero slope against natural terrain.
 // Two differently placed weathered benches replace the steep identical
 // wall rising immediately from each verge. C1 kernels keep wheel-adjacent
 // soil and the natural upper slope continuous; spatial phase makes opposite
 // banks and successive stations differ without editing the road alignment.
 const split=.38+.13*Math.sin(x*.006-z*.009+seed*.0001),ledge=.1+.035*Math.sin(z*.013+x*.004),
   ordinary=smooth(0,1,t),benched=.44*smooth(0,split-ledge,t)+.56*smooth(split+ledge,1,t),
   bank=ordinary+(benched-ordinary)*smooth(12,30,cut);
 const weathering=Math.sin(x*.19+Math.sin(z*.09))*Math.sin(z*.13+x*.037)*Math.min(1.5,Math.abs(cut)*.07)*Math.sin(t*Math.PI)**2;
 const strata=Math.sin((roadY+cut*bank)*.86+Math.sin(x*.011+z*.007)*.7)*.22*smooth(12,28,cut)*Math.sin(t*Math.PI)**2;
 // Vary the height of the cut in the exposed middle of the bank. The
 // grade, shoulder and the far end of the blend remain exactly anchored.
 const erosion=cut>10 ? Math.sin(t*Math.PI)**2*smooth(10,29,cut)*
    (1.6*Math.sin(x*.058+z*.094+Math.sin(z*.17))+.88*Math.sin(x*.166-z*.129+seed*.001)) : 0;
 return roadY+cut*bank+weathering+strata+erosion;
}
