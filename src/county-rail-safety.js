// Grade along the carriageway is not a roadside hazard: a straight road can
// climb through open ground without needing two continuous steel fences.
export const COUNTY_RAIL_CURVATURE=1/900;
export const COUNTY_RAIL_PROBES=Object.freeze([10,22]);
export const COUNTY_RAIL_RUNOUT=20;
export function countyRailSideRequired({deck=false,urban=false,curvature=0,dropNear=0,dropFar=0,water=false}={}){
 if(deck)return true;
 if(urban)return false;
 return curvature>COUNTY_RAIL_CURVATURE||dropNear>3||dropFar>5.5||water;
}
