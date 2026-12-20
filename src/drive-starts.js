import {SAW_CREEK} from './saw-creek.js';
import {GREYWATER_START} from './greywater.js';
import {sampleJourney} from './authored-journeys.js';
import {worldRoadPoint} from './destination-road-network.js';
import {avenuePose} from './crosstown.js';
import {HIGH_PASS} from './upland-passes.js';

// Fixed addresses in the authored county; only the session's arrival changes.
// Keep selection small and local: never scan the full road graph at startup.
// Offline startup census excludes the unusually heavy forest/city approaches.
// See docs/performance/RESTORED-DRIVES.md; this is not a runtime foliage cap.
export const DRIVE_STARTS=Object.freeze([
  {id:'northshore',road:'cross-0-1',index:272},
  {id:'west-reach',road:'cross-4-1/part-2-1',index:396},
  {id:'mere-downs',road:'regional-149/part-0-2',index:174},
  {id:'pine-highway',road:'belt-8-3',index:530},
  HIGH_PASS,
  {id:'salt-bluff',road:'peninsula-sound',index:122},
  {id:'lake-switchbacks',road:'peninsula-crescent',index:690},
  {id:'black-fell',road:'belt-24-3',index:456},
  {id:'ash-basin',road:'cross-5-4',index:308},
  {id:'millstead-uplands',road:'regional-167',index:154},
].map(Object.freeze));
export const DRIVE_HISTORY_KEY='everwild.drive-starts.v1';
export const DRIVE_HISTORY_LENGTH=7;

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

const INTRO_KEY='everwild.crosstown.v1';
// First-drive state is committed on Play, never at page load or for a shared
// address. Existing random-start history also identifies returning players.
export function crosstownIntro(county,params,storage){
  if(!county.manifest?.crosstown||['destination','route','mood','qa','seed','encounter'].some(k=>params.has(k)))return null;
  try{
    if(storage?.getItem(INTRO_KEY)||storage?.getItem(DRIVE_HISTORY_KEY))return null;
  }catch{return null;}
  const pose=avenuePose(county);
  if(!pose)return null;
  return {pose,play(){try{storage?.setItem(INTRO_KEY,'played');}catch{/* private browser */}}};
}

export function chooseDriveStart(county,params,{storage,random=Math.random}={}){
  if(params.get('route')==='crosstown')return avenuePose(county,params.get('direction')==='return'?-1:1);
  if(params.get('route')==='high-pass')return driveStartPose(county,HIGH_PASS,params.get('direction')==='return'?-1:1);
  // Shared locations and reproducible QA/weather/seed links keep their starts.
  if(['destination','route','mood','qa','seed'].some(key=>params.has(key)))return null;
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

// These public bookmarks use ordinary validated ground poses. Avoid adding
// heavy forest tiles or bridge spans to the random first-drive pool.
const countyDrives=new Map([
  ['greywater', GREYWATER_START],
  [SAW_CREEK.id,{road:SAW_CREEK.road,index:SAW_CREEK.start-14}],
  ['forest-fork', {road:'regional-108/part-1-1',index:5,direction:-1}],
  ['forest-circuit', {road:'regional-88',index:87}],
  ['blackwater', {road:'detour-3--1',index:212}],
  ['northshore-bridge', {road:'cross-0-3',index:255}],
  ['headland-fork', {road:'coast-feeder-128',index:459}],
]);

// Scenic links start after the highway decision. Shared ?destination= links
// continue to start on the regional road, before the signed turn.
export function scenicDriveStart(world,route){
  const start=countyDrives.get(route);
  if(start){
    const pose=driveStartPose(world.county,{id:route,...start},start.direction);
    return pose?{...pose,scenic:true}:null;
  }
  if(route==='sound'||route==='crescent'){
    const pose=driveStartPose(world.county,{id:route,road:'peninsula-'+route,index:20});
    return pose?{...pose,scenic:true}:null;
  }
  const address=route==='meridian'?'north_observatory':route==='keeper'?'keeper_pier':null;
  if(!address)return null;
  const p=world.authored().plan(address);
  if(!p?.headland)return null;
  const main=p.journey.edges.find(e=>e.id==='main');
  const station=route==='meridian'?main.length-2140:348;
  const q=sampleJourney(p,'main',station/main.length);
  const w=worldRoadPoint(p,q.x+q.tz*1.52,q.z-q.tx*1.52);
  return {...w,y:q.y+.055,yaw:p.angle+Math.atan2(-q.tx,-q.tz),id:route,scenic:true};
}
