// Surveyed in local metres. Negative X faces the road. See roads.md for
// the footprints, the westbound reversal and the Dunwich podium datum.
export const ROAD_SITE_ANCHORS = [
  {id:'high-pass', x:11495.384, y:144.507, foundation:1.009, z:-6175.672, yaw:2.675357},
  {id:'west-reach', x:16531.617, y:155.459, z:-53038.277, yaw:-1.717928},
  {id:'dunwich', x:7947.724, y:57.267, z:-54782.198, yaw:1.370044},
  {id:'sound', x:-31548.745, y:20.313, z:-8161.076, yaw:2.972200},
  {id:'crescent', x:5700.619, y:129.983, z:-41142.620, yaw:-2.370973},
  {id:'crosstown', x:-7758.219, y:43.809, z:-21424.459, yaw:1.605465}
];

// Local X and Z half-spans including roof, fence, ladder or steps. The
// daymark's open frame and the hanging clock leave the ground below clear.
const spans = {
  'high-pass':[3.45,6.95], 'west-reach':[3.27,6], dunwich:[2.41,5.58],
  sound:[4.16,5.86], crescent:[2.97,4.66], crosstown:[5.03,4.97]
};
const footprints = ROAD_SITE_ANCHORS.map(({id,x,z,yaw}) => ({
  x,z,rotationY:yaw,halfExtents:[spans[id][0],0,spans[id][1]],
  minHeight:id==='sound'?1.5:id==='dunwich'?4:0
}));

// The six sites are kilometres apart. Pick once per 64 m surface bucket.
// 24 m covers the largest diagonal and the 14 m distant forest setback.
export function roadSiteInBucket(x,z,halfSize){
  return footprints.find(p => Math.abs(p.z-z)<=halfSize+24 && Math.abs(p.x-x)<=halfSize+24);
}

// Only the fire station fronts an open verge. Its two distinct volumes
// follow the appliance bay and hose tower in tools/site_design/roads.py.
const hall = ROAD_SITE_ANCHORS.find(a => a.id==='crosstown');
function solid(u,v,w,h,d,y){
  const c=Math.cos(hall.yaw),s=Math.sin(hall.yaw);
  return {x:hall.x+u*c+v*s, y:hall.y+y, z:hall.z-u*s+v*c,
    rotationY:hall.yaw, halfExtents:[w/2,h/2,d/2]};
}
export const FIRE_HALL_SOLIDS = [
  solid(-.07,-1.51,9.25,9.54,6.38,3.44),
  solid(-.67,3.12,7.52,15,2.89,6.15)
];
