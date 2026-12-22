import {driveStartPose} from '../drive-starts.js';
import {V6_COAST} from './v6-route.js';
import {SCENES} from './v6-sequence.js';

// Imported only by Vite development sessions with ?qa=1. A bookmarked
// rehearsal never resets ordinary progression or overwrites its ignition.
export function rehearsal(params,places,county){
  const beat=params.get('story');
  if(!beat)return null;
  const scene=({disconnect:'disconnection',decline:'loss',final:'disconnection',reversal:'disconnection'})[beat]||beat;
  if(Object.hasOwn(SCENES,scene)&&!SCENES[scene].rider){
    const pose=driveStartPose(county,V6_COAST,V6_COAST.direction);
    return {pose,prepare(qa){qa.jump(scene);}};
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
