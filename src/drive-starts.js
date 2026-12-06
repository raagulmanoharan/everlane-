// Fixed addresses in the authored county; only the session's arrival changes.
// Keep selection small and local: never scan the full road graph at startup.
// Offline startup census excludes the unusually heavy forest/city approaches.
// See docs/performance/RESTORED-DRIVES.md; this is not a runtime foliage cap.
export const DRIVE_STARTS=Object.freeze([
  {id:'northshore',road:'cross-0-1',index:269},
  {id:'west-reach',road:'cross-4-1/part-2-1',index:340},
  {id:'mere-downs',road:'regional-149/part-0-2',index:173},
  {id:'pine-highway',road:'belt-8-3',index:532},
].map(Object.freeze));
// The opening is an authored reveal, not another arbitrary starting direction:
// West Coast Road → existing survey sign → optional Wharf turn → lookout/quay.
// Indices refer to the immutable shipped county release, not generated geo.
export const OPENING_DRIVE=Object.freeze({id:'lantern-coast',road:'belt--24-5',index:376,direction:1});
export const OPENING_DRIVE_KEY='everwild.opening-drive.lantern-coast.v1';
export const DRIVE_HISTORY_KEY='everwild.drive-starts.v1';
export const DRIVE_HISTORY_LENGTH=2;

export function driveStartPose(county,start,direction=1){
  const road=county.roads.get(start.road);
  if(!road||start.index<1||start.index>=road.count-1)return null;
  const i=(road.start+start.index)*8,p=county.points;
  const dx=p[i+8]-p[i],dz=p[i+10]-p[i+2],length=Math.hypot(dx,dz);
  if(length<.01||road.width<5||p[i+6]&4)return null;
  const tx=dx/length*direction,tz=dz/length*direction,lane=Math.min(1.8,road.width*.25);
  const x=p[i]+tz*lane,z=p[i+2]-tx*lane;
  const surface=county.candidates(x,z).find(q=>q.edge===road.id);
  if(!surface||surface.structure!=='ground'||county.waterLevelAt(x,z)!==null)return null;
  return {x,z,y:surface.surfaceY,yaw:Math.atan2(-tx,-tz),id:start.id,roadId:road.id,index:start.index,direction};
}

export function chooseDriveStart(county,params,{storage,random=Math.random}={}){
  // Shared places, routes, and moods keep their spawn logic even if a stale
  // opening link parameter survives in the URL.
  if(['destination','route','mood'].some(key=>params.has(key)))return null;
  // Named opt-in works with QA/seed for matched captures and does not consume
  // the player's ordinary first-drive visit.
  if(params.get('drive')===OPENING_DRIVE.id)return driveStartPose(county,OPENING_DRIVE,OPENING_DRIVE.direction);
  if(['qa','seed'].some(key=>params.has(key)))return null;
  let hasSeenOpening=false;
  try{hasSeenOpening=storage?.getItem(OPENING_DRIVE_KEY)==='1';}catch{}
  if(!hasSeenOpening){
    const pose=driveStartPose(county,OPENING_DRIVE,OPENING_DRIVE.direction);
    if(pose){
      try{storage?.setItem(OPENING_DRIVE_KEY,'1');}catch{}
      return pose;
    }
    // Defensively fall through to the four established starts if a future
    // atlas moves or retires the opening road.
  }
  let history=[];
  try{const saved=JSON.parse(storage?.getItem(DRIVE_HISTORY_KEY)||'[]');if(Array.isArray(saved))history=saved.filter(id=>DRIVE_STARTS.some(s=>s.id===id)).slice(-DRIVE_HISTORY_LENGTH);}catch{}
  const candidates=DRIVE_STARTS.filter(s=>!history.includes(s.id));
  const index=Math.min(candidates.length-1,Math.max(0,Math.floor(random()*candidates.length)));
  const direction=random()<.5?1:-1;
  // Defensive fallback for a future atlas retiring one of the catalog roads.
  const ordered=candidates.slice(index).concat(candidates.slice(0,index),DRIVE_STARTS.filter(s=>history.includes(s.id)));
  for(const start of ordered){
    const pose=driveStartPose(county,start,direction);
    if(!pose)continue;
    try{storage?.setItem(DRIVE_HISTORY_KEY,JSON.stringify([...history,start.id].slice(-DRIVE_HISTORY_LENGTH)));}catch{}
    return pose;
  }
  return null;
}
