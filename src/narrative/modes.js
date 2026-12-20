import {driveStartPose} from '../drive-starts.js';
import {INTRO_KEY} from './flags.js';
import {STORY_KEY,validStoryRecord} from './director.js';
import {KNOWLEDGE_KEY,knowledgeKeys} from './knowledge.js';
import {RETURN_KEY} from './return.js';

const ADDRESS=['destination','route','seed','mood','encounter'];
const POSITION='elsewhere.position.v1';
const FREE_POSITION='elsewhere.free.position.v1';

// The unprefixed slot is the original game. Keep reading it in place so an
// upgrade doesn't require copying any saves or guessing which survey was June's.
export function createJourneySession(params,store){
  const qa=params.has('qa'), suffix=qa?'.qa':'';
  const slotKey='elsewhere.journey.slot.v1'+suffix,modeKey='elsewhere.mode.v1'+suffix;
  const addressed=ADDRESS.some(k=>params.has(k));
  const lab=['homecoming','second-bell'].includes(params.get('encounter'));
  let generation=0,preferred,issue=store?null:'unavailable',active=false,leaving=false;
  try{
    preferred=store?.getItem(modeKey);
    generation=Number(store?.getItem(slotKey)??0);
    if(!Number.isSafeInteger(generation)||generation<0)issue='unsupported';
  }catch{issue='unavailable';}
  const free=lab||params.get('narrative')==='0'||(!qa&&addressed)||
    (params.get('mode')??(qa?'elsewhere':preferred))==='free';
  const mode=free?'free':'elsewhere';
  const prefix=n=>n?'journey.'+(1+n%2)+'.':'';
  const key=id=>prefix(generation)+id;
  const sameSlot=()=>Number(store.getItem(slotKey)??0)===generation;
  function write(id,value,remove=false){
    if(!active||leaving||free||!store||issue==='corrupt'||issue==='unsupported')return;
    try{
      if(!sameSlot()){issue='changed';throw Error('Journey changed in a different tab');}
      if(remove)store.removeItem(key(id));else store.setItem(key(id),value);
    }catch(error){issue??='write-failed';throw error;}
  }
  const storage=store&&{
    getItem:id=>store.getItem(key(id)),
    setItem:(id,value)=>write(id,value),
    removeItem:id=>write(id,null,true)
  };
  let existing=false;
  try{
    const raw=storage?.getItem(STORY_KEY+suffix);
    existing=raw!=null||[INTRO_KEY,KNOWLEDGE_KEY,POSITION].some(k=>storage?.getItem(k+suffix)!=null);
    if(raw!=null&&!validStoryRecord(raw))issue='corrupt';
  }catch{issue='unavailable';}

  // Only called by the explicit confirmation button. Publish the new
  // generation in one write, after clearing the *inactive* slot. Stale
  // pagehide handlers and other tabs cannot overwrite the new journey.
  function startOver(){
    if(!store||!Number.isSafeInteger(generation+1)||generation<0)return false;
    try{
      if(!sameSlot()){issue='changed';return false;}
      const target=prefix(generation+1);
      for(const id of [STORY_KEY+suffix,INTRO_KEY+suffix,RETURN_KEY+suffix,POSITION+suffix,...knowledgeKeys(qa)])
        store.removeItem(target+id);
      store.setItem(slotKey,String(generation+1));
      leaving=true;
      return true;
    }catch{issue??='write-failed';return false;}
  }

  const bookmark=(free?FREE_POSITION:POSITION)+suffix;
  function resume(county){
    if(addressed||params.has('opening')||qa&&params.get('entry')!=='drive')return null;
    try{
      const saved=JSON.parse((free?store:storage)?.getItem(bookmark)??'null');
      if(!saved||typeof saved.road!=='string'||!Number.isSafeInteger(saved.index)||
         ![-1,1].includes(saved.direction))return null;
      return driveStartPose(county,{id:'continue',road:saved.road,index:saved.index},saved.direction);
    }catch{return null;}
  }
  // Save only a safe road address. Resume uses the normal lane constructor,
  // never a stored rigid body transform on a cliff, bridge or in an incident.
  let due=0,previous;
  function checkpoint(county,position,heading,dt,force=false){
    if(!active||leaving||!store||lab||qa&&addressed)return;
    if(!force&&(due-=dt)>0)return;
    due=12;
    const local=county.nearest(position.x,position.z,{radius:14,y:position.y,ground:true});
    if(!local||local.distance>local.width*.5+3.25||Math.abs(local.surfaceY-position.y)>4)return;
    const direction=(-Math.sin(heading)*local.tx-Math.cos(heading)*local.tz)<0?-1:1;
    const road=local.edge,index=local.index-local.road.start;
    if(previous&&previous.road===road&&previous.index===index&&previous.direction===direction)return;
    for(const shift of [0,-1,1,-2,2]){
      const address={road,index:index+shift,direction};
      if(!driveStartPose(county,address,direction))continue;
      try{
        (free?store:storage).setItem(bookmark,JSON.stringify(address));
        previous=address;
      }catch{issue??='write-failed';}
      return;
    }
  }
  return {
    free,mode,storage,resume,checkpoint,startOver,addressed,
    get hasJourney(){return existing||(!free&&active)||this.blocked;},
    get blocked(){return ['unsupported','corrupt','changed'].includes(issue);},
    get error(){return issue;},
    protect(reason){if(reason&&!this.blocked)issue=reason;},
    begin(){
      if(!free&&this.blocked)return false;
      active=true;
      try{store?.setItem(modeKey,mode);}catch{issue??='write-failed';}
      return true;
    }
  };
}

export function journeyLink(href,mode){
  const url=new URL(href);
  for(const k of [...ADDRESS,'menu','direction','stop','opening','narrative','lab','legacy',
      'passenger','intro','radio','memory','ending','variants','tune','start'])url.searchParams.delete(k);
  url.searchParams.set('mode',mode);
  url.searchParams.set('entry','drive');
  return url.href;
}
