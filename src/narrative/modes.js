import {driveStartPose} from '../drive-starts.js';
import {authoredSurfaceCandidates} from '../authored-road-surfaces.js';
import {sampleJourney} from '../authored-journeys.js';
import {worldRoadPoint,ROAD_SURFACE_OFFSET} from '../destination-road-network.js';
import {INTRO_KEY} from './flags.js';
import {STORY_KEY,validStoryRecord} from './director.js';
import {KNOWLEDGE_KEY,knowledgeKeys} from './knowledge.js';
import {RETURN_KEY} from './return.js';

const ADDRESS=['destination','route','seed','mood','encounter'];
const POSITION='elsewhere.position.v1';
const FREE_POSITION='elsewhere.free.position.v1';

// The atlas, north/south highway and site approach roads use different
// addresses. Keep their native station systems instead of snapping a car
// on the summit access road to an unrelated valley road under it.
function resolveLane(county,world,{road,index,direction}){
  // Several baked urban links carry colons too. The canonical atlas
  // always takes precedence over a site/edge address.
  if(county.roads.has(road))return driveStartPose(county,{id:'continue',road,index},direction);
  if(road==='trunk'){
    if(!county.trunkActive(index-4)||!county.trunkActive(index+4)||
        county.manifest.bridges.some(b=>index>=b.start-4&&index<=b.end+4))return null;
    const lane=county.trunkAt(index),x=lane.x+1.8*direction;
    if(county.waterLevelAt(x,index)!==null)return null;
    const slope=(county.trunkAt(index+4).x-county.trunkAt(index-4).x)/8;
    return {id:'continue',roadId:road,index,direction,x,y:lane.y,z:index,
      yaw:Math.atan2(-direction*slope,-direction)};
  }
  if(road.includes(':')){
    if(!world)return null;
    const [site,edge]=road.split(':'),plan=world.authored().plan(site);
    const segment=plan?.journey.edges.find(e=>e.id===edge);
    if(!segment||index<4||index>segment.length-4||segment.width<5)return null;
    const p=sampleJourney(plan,edge,index/segment.length);
    if(p.structure!=='ground')return null;
    const offset=direction*Math.min(1.52,segment.width*.25);
    const point=worldRoadPoint(plan,p.x+p.tz*offset,p.z-p.tx*offset);
    if(county.waterLevelAt(point.x,point.z)!==null)return null;
    return {id:'continue',roadId:road,index,direction,...point,y:p.y+ROAD_SURFACE_OFFSET,
      yaw:plan.angle+Math.atan2(-direction*p.tx,-direction*p.tz)};
  }
  return null;
}

function laneAddress(county,world,{x,y,z},heading){
  if(![x,y,z,heading].every(Number.isFinite))return;
  const options=world?authoredSurfaceCandidates(world,x,z):county.candidates(x,z);
  if(county.trunkActive(z)){
    const t=county.trunkAt(z),dx=Math.abs(t.x-x);
    if(dx<=t.halfWidth+.45)options.push({id:'trunk',structure:'ground',distance:dx,
      tx:(county.trunkAt(z+4).x-county.trunkAt(z-4).x)/8,tz:1,s:z,surfaceY:t.y});
  }
  let best=Infinity,address;
  for(const p of options){
    const diff=y-p.surfaceY;
    if(diff<-.65||diff>2.2||p.structure!=='ground')continue;
    const dot=(-Math.sin(heading)*p.tx-Math.cos(heading)*p.tz)/Math.hypot(p.tx,p.tz);
    const score=p.distance+7*(1-Math.abs(dot))+Math.abs(diff-.65);
    if(score>=best||Math.abs(dot)<.4)continue;
    best=score;
    address={road:p.id,index:p.road?p.index-p.road.start:Math.round(p.s),direction:Math.sign(dot)};
  }
  return address;
}

// Regular launches, including old free-drive and scenic links, share the
// existing lane bookmark. Only explicit story links and rehearsals use the
// archived menu, survey and saves. A previous mode choice cannot opt us in.
export function createDriveSession(params,store,storyV6,v7=false){
  const explicit=params.has('story')||['photographer','opening'].includes(params.get('preview'))||
    ['1','replay'].includes(params.get('opening'))||params.get('narrative')==='1'||
    params.has('roadTest')||params.has('lab');
  const archive=params.get('mode')==='elsewhere'||params.has('encounter')||
    params.get('narrative')==='0'||(explicit&&params.get('mode')!=='free');
  if(explicit&&!params.has('mode')){
    params=new URLSearchParams(params);
    params.set('mode','elsewhere');
  }
  return createJourneySession(params,store,storyV6,v7,!archive);
}

// The unprefixed slot is the original game. Keep reading it in place so an
// upgrade doesn't require copying any saves or guessing which survey was June's.
export function createJourneySession(params,store,storyV6,v7=false,openRoad=false){
  // The journey and map are incompatible with the legacy five-rider clock.
  // Leave those slots intact. Mode settings and Free Roam use their old keys.
  const qa=params.has('qa'), suffix=qa?'.qa':'';
  const edition=v7&&params.get('story')==='still'?'still20':v7?'v7':null;
  const slotKey='elsewhere.journey.slot.'+ (edition||(storyV6?'v6':'v1'))+suffix,modeKey='elsewhere.mode.'+(edition||'v1')+suffix;
  const addressed=ADDRESS.some(k=>params.has(k));
  // Shared rehearsals never read or write a previous journey, Free Drive
  // preference or last parked position. A normal first launch still saves.
  const requested=params.get('preview');
  const enabled=requested==='photographer'?params.get('passenger')!=='0':
    requested==='opening'&&params.get('intro')!=='0'&&params.get('opening')!=='0';
  const preview=enabled&&!qa&&!addressed&&params.get('mode')!=='free'&&params.get('narrative')!=='0'
    ?requested:null;
  if(preview){
    const local=new Map();
    store={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
  }
  const lab=['homecoming','second-bell'].includes(params.get('encounter'));
  const storyKey=STORY_KEY+suffix;
  let generation=0,preferred,issue=store?null:'unavailable',active=false,leaving=false;
  let expectedStory=null,alreadyDrove=false;
  if(!openRoad)try{
    preferred=store?.getItem(modeKey);
    const pointer=store?.getItem(slotKey)??'0';
    generation=Number(pointer);
    if(!Number.isSafeInteger(generation)||generation<0||String(generation)!==pointer)issue='unsupported';
  }catch{issue='unavailable';}
  const free=openRoad||lab||params.get('narrative')==='0'||(!qa&&addressed)||
    (params.get('mode')??(qa?'elsewhere':preferred))==='free';
  const mode=free?'free':'elsewhere';
  const prefix=n=>(edition?edition+'.':storyV6?'v6.':'')+(n?'journey.'+(1+n%2)+'.':'');
  const key=id=>prefix(generation)+id+(qa&&!id.endsWith('.qa')?'.qa':'');
  // A different tab can advance the same journey without rotating slots.
  // Compare its last published story only on entry, reset or a batched save.
  function current(){
    if(openRoad||!store||issue==='unavailable')return true;
    try{
      if((store.getItem(slotKey)??'0')===String(generation)&&
          store.getItem(key(storyKey))===expectedStory)return true;
      issue='changed';
      return false;
    }catch{issue='unavailable';return true;}
  }
  function write(id,value,remove=false){
    if(!active||leaving||free||!store||issue==='corrupt'||issue==='unsupported'||issue==='unavailable')return;
    try{
      if(!current()||issue==='changed')throw Error('Journey changed in a different tab');
      if(issue==='unavailable')return;
      if(remove)store.removeItem(key(id));else store.setItem(key(id),value);
      if(id===storyKey)expectedStory=remove?null:value;
    }catch(error){issue??='write-failed';throw error;}
  }
  const storage=store&&{
    getItem(id){
      try{
        const result=store.getItem(key(id));
        // Legacy and explicitly skipped openings can lack a seen flag.
        // Returning drivers should resume their lane without a forced replay.
        return result==null&&alreadyDrove&&id===INTRO_KEY+suffix?'seen':result;
      }catch(error){issue='unavailable';throw error;}
    },
    setItem:(id,value)=>write(id,value),
    removeItem:id=>write(id,null,true)
  };
  let existing=false;
  if(!openRoad)try{
    expectedStory=storage?.getItem(storyKey)??null;
    if(expectedStory!=null){
      if(!(storyV6||validStoryRecord)(expectedStory))issue='corrupt';
      else alreadyDrove=JSON.parse(expectedStory).elapsed>0;
    }
    existing=alreadyDrove||[INTRO_KEY,KNOWLEDGE_KEY,POSITION].some(k=>storage?.getItem(k+suffix)!=null);
  }catch{issue='unavailable';}

  // Only called by the explicit confirmation button. Publish the new
  // generation in one write, after clearing the *inactive* slot. Stale
  // pagehide handlers and other tabs cannot overwrite the new journey.
  function startOver(){
    if(openRoad||!store||leaving||!Number.isSafeInteger(generation+1)||generation<0)return false;
    try{
      if(!current()||issue==='unavailable'||issue==='changed')return false;
      const target=prefix(generation+1);
      for(const id of [STORY_KEY+suffix,INTRO_KEY+suffix,RETURN_KEY+suffix,POSITION+suffix,...knowledgeKeys(qa)])
        store.removeItem(target+id);
      store.setItem(slotKey,String(generation+1));
      leaving=true;
      return true;
    }catch{issue??='write-failed';return false;}
  }

  const bookmark=(free?FREE_POSITION:POSITION)+suffix;
  function resume(county,world){
    if(addressed||params.has('opening')||qa&&params.get('entry')!=='drive')return null;
    try{
      const saved=JSON.parse((free?store:storage)?.getItem(bookmark)??'null');
      if(!saved||typeof saved.road!=='string'||!Number.isSafeInteger(saved.index)||
         ![-1,1].includes(saved.direction))return null;
      const pose=resolveLane(county,world,saved);
      if(openRoad&&pose)existing=true;
      return pose;
    }catch{return null;}
  }
  // Save only a safe road address. Resume uses the normal lane constructor,
  // never a stored rigid body transform on a cliff, bridge or in an incident.
  let due=0,previous;
  function checkpoint(county,position,heading,dt,force=false,world){
    if(!active||leaving||!store||lab||qa&&addressed||issue==='unavailable')return;
    if(!force&&(due-=dt)>0)return;
    due=12;
    const local=laneAddress(county,world,position,heading);
    if(!local)return;
    const {road,index,direction}=local;
    if(previous&&previous.road===road&&previous.index===index&&previous.direction===direction)return;
    for(const shift of [0,-1,1,-2,2]){
      const address={road,index:index+shift,direction};
      const pose=resolveLane(county,world,address);
      if(!pose||Math.hypot(pose.x-position.x,pose.z-position.z)>18||Math.abs(pose.y-position.y)>2.5)continue;
      try{
        (free?store:storage).setItem(bookmark,JSON.stringify(address));
        previous=address;
      }catch{issue??='write-failed';}
      return;
    }
  }
  return {
    free,mode,preview,storage,resume,checkpoint,startOver,addressed,current,openRoad,
    shortDrive:edition==='still20',
    get hasJourney(){return existing||((openRoad||!free)&&active)||this.blocked;},
    get blocked(){return ['unsupported','corrupt','changed'].includes(issue);},
    get error(){return issue;},
    protect(reason){if(reason&&!this.blocked)issue=reason;},
    begin(){
      if(!free&&(this.blocked||!current()))return false;
      active=true;
      if(!openRoad&&issue!=='unavailable')try{store?.setItem(modeKey,mode);}catch{issue??='write-failed';}
      return true;
    }
  };
}

// On the long approach to The Narrows. No teleport, automatic pickup or
// change to the normal braking and boarding rules after the initial spawn.
export function photographerPreview(county,places){
  const site=places.site('narrows');
  const start={id:'photographer',road:site.road,index:site.index-30*site.direction};
  return {site,pose:driveStartPose(county,start,site.direction)};
}

export function journeyLink(href,mode,v7=false){
  const url=new URL(href);
  const story=url.searchParams.get('story')==='still'?'still':'v7';
  for(const k of [...ADDRESS,'preview','menu','direction','stop','opening','narrative','lab','legacy',
      'passenger','intro','radio','memory','ending','variants','tune','start','story','site',
      'time','weather','view'])url.searchParams.delete(k);
  if(v7)url.searchParams.set('story',story);
  url.searchParams.set('mode',mode);
  url.searchParams.set('entry','drive');
  return url.href;
}
