// Fixed addresses in the authored county; only the session's arrival changes.
// Keep selection small and local: never scan the full road graph at startup.
export const DRIVE_STARTS=Object.freeze([
  {id:'northshore',road:'cross-0-1',index:170},
  {id:'west-coast',road:'belt--24-3',index:470},
  {id:'forest-circuit',road:'regional-136',index:120},
  {id:'west-reach',road:'cross-4-1/part-2-1',index:340},
  {id:'mere-downs',road:'regional-149/part-0-2',index:150},
  {id:'north-fell',road:'regional-119',index:130},
  {id:'pine-highway',road:'belt-8-3',index:550},
  {id:'greyhaven-approach',road:'greyhaven-mere-highway',index:470},
].map(Object.freeze));
export const DRIVE_HISTORY_KEY='everwild.drive-starts.v1';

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
  // Shared locations and reproducible QA/weather/seed links keep their starts.
  if(['destination','route','mood','qa','seed'].some(key=>params.has(key)))return null;
  let history=[];
  try{const saved=JSON.parse(storage?.getItem(DRIVE_HISTORY_KEY)||'[]');if(Array.isArray(saved))history=saved.filter(id=>typeof id==='string').slice(-4);}catch{}
  const candidates=DRIVE_STARTS.filter(s=>!history.includes(s.id));
  const index=Math.min(candidates.length-1,Math.max(0,Math.floor(random()*candidates.length)));
  const direction=random()<.5?1:-1;
  // Defensive fallback for a future atlas retiring one of the catalog roads.
  for(let n=0;n<candidates.length;n++){
    const start=candidates[(index+n)%candidates.length],pose=driveStartPose(county,start,direction);
    if(!pose)continue;
    try{storage?.setItem(DRIVE_HISTORY_KEY,JSON.stringify([...history,start.id].slice(-4)));}catch{}
    return pose;
  }
  return null;
}
