// One bounded visual test beside the existing Lantern Wharf. No world rebake,
// new meshes or render passes. These numbers are metres in the released atlas.
const smooth=(value,start,end)=>{
 const t=Math.min(1,Math.max(0,(value-start)/(end-start)));
 return t*t*(3-2*t);
};
export function lanternCoastWeight(x,z){
 return 1-smooth(Math.hypot(x+24400,z+58380),900,1270);
}
export function coastalVergeWeight(coast,roadDistance){
 return coast*(1-smooth(roadDistance,15,34));
}
export function coastalGrassDensity(verge,colony){
 return 1-verge*.68*(1-colony);
}
