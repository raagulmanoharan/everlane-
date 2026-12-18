import {driveStartPose} from '../drive-starts.js';

// Imported only by Vite development sessions with ?qa=1. A bookmarked
// rehearsal never resets ordinary progression or overwrites its ignition.
export function rehearsal(params,places,county){
  const beat=params.get('story');
  if(!beat)return null;
  if(beat==='window'||beat==='final'){
    const pose=driveStartPose(county,{id:'crest',road:'coast-feeder-88',index:47},-1);
    return {pose,prepare(qa){
      qa.reset();
      if(beat==='final')qa.force('reversal');
      qa.advance(270);
    }};
  }
  if(['disconnect','decline','credits'].includes(beat)){
    return {prepare(qa){qa.reset();qa.force(beat);}};
  }
  const site=places.site(params.get('site'))||[...places.sites.values()].find(e=>e.roles.includes(beat));
  if(!site||!site.roles.includes(beat))return null;
  const parked=params.get('stop')==='1';
  const pose=parked?site.stop:driveStartPose(county,{
    id:site.id,road:site.road,index:site.index-site.direction*9
  },site.direction);
  if(!pose)return null;
  return {pose,parked,prepare(qa){
    qa.reset();
    qa.force(beat,site);
  }};
}
