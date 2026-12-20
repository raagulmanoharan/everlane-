import {driveStartPose} from '../drive-starts.js';
import {readNarrativeState} from './director.js';

export const RETURN_KEY='elsewhere.remembered-road.v1';
const ease=t=>{const x=Math.min(1,Math.max(0,t));return x*x*(3-2*x);};
const unit=(n,otherwise)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):otherwise;

// Remember the place, not a vehicle transform. The first subsequent ordinary
// visit starts in a valid lane on this road. Never warp an ongoing drive,
// replay, shared address or test route.
export function personalArrival(county,flags,params,storage){
  if(!flags.ending||!storage||['route','destination','seed','qa','mood','opening','encounter'].some(k=>params.has(k)))return null;
  try{if(storage.getItem(RETURN_KEY))return null;}catch{return null;}
  const state=readNarrativeState(storage);
  const place=state.memories.place;
  if(!state.reversed||!place||![place.x,place.z,place.heading].every(Number.isFinite))return null;
  const local=county.nearest(place.x,place.z,{radius:14,ground:true});
  if(!local||local.edge!==place.road||local.distance>local.width*.5+3.25)return null;
  const direction=(-Math.sin(place.heading)*local.tx-Math.cos(place.heading)*local.tz)<0?-1:1;
  for(const shift of [0,-1,1,-2,2]){
    const pose=driveStartPose(county,{road:local.edge,index:local.index-local.road.start+shift,id:'return'},direction);
    if(pose)return {pose,commit(){try{storage.setItem(RETURN_KEY,'arrived');}catch{}}};
  }
  return null;
}

// During the key turn the sky briefly recalls the weather at the road the
// player most made their own. At that place the same conditions return with
// distance. Affect only the light and mist, never tyres, rain sensors or time.
export function rememberedAir(state,position){
  const place=state.memories.place;
  if(!state.reversed||!place||!Number.isFinite(place.x)||!Number.isFinite(place.z))return null;
  const radius=Math.hypot(position.x-place.x,position.z-place.z);
  const age=state.elapsed-state.reversedAt;
  const returning=Number.isFinite(age)?ease(age/4)*ease((74-age)/52):0;
  const weight=Math.max(returning,ease((560-radius)/460));
  if(!weight)return null;
  return {weight,cloudCover:unit(place.cloudCover,.9),mist:unit(place.mist,.6),
    warmth:unit(place.warmth,.08),weatherAmount:unit(place.weatherAmount,.55)};
}
