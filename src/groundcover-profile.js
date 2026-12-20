// Shared near mesh / far stand-in transition. Never changes world residency.
export const GROUND_DETAIL=Object.freeze({capacity:2048,forms:3,full:18,end:30,reserve:34,updateDistance:2});
// The first three ribbons already span the full height and azimuth range.
// Collapse their companions continuously before a patch may omit those indices.
export const TUFT_LOD=Object.freeze({start:32,end:54,indices:18});
// At coastal driving speed the third ribbon is below its useful footprint
// sooner. Preserve all six near the car and fade before changing indices.
export const COAST_TUFT=Object.freeze({start:25,end:43,indices:12,fade:[65,111]});
const random=(a,b)=>{const n=Math.sin(a*91.7+b*127.1)*43758.5453;return n-Math.floor(n);};
export function groundDetailVariant(x,z){
 const colony=((Math.floor((x+Math.sin(z*.16)*2)/5)+Math.floor((z+Math.sin(x*.13)*2)/5)*2)%3+3)%3;
 return random(x,z)<.7?colony:Math.floor(random(z+17,x-23)*GROUND_DETAIL.forms);
}
