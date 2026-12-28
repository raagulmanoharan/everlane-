// Links to specific drives and older isolated encounter labs keep their poses.
// No history belonging to the county, photos or previous introductions is read.
export const INTRO_KEY='elsewhere.recollection.v1';
export function narrativeFlags(params,mode='elsewhere') {
  const inLab=['homecoming','second-bell'].includes(params.get('encounter'));
  const flags={narrative:mode!=='free'&&params.get('narrative')!=='0'&&!inLab};
  if(flags.narrative&&params.get('story')==='still'&&!params.has('preview'))flags.still=true;
  if(flags.narrative&&(flags.still||params.get('story')==='v7')&&!params.has('preview'))flags.v7=true;
  flags.v6=flags.narrative&&!flags.v7;
  for(const key of ['intro','passenger','radio','variants','memory','ending']){
    flags[key]=flags.narrative&&params.get(key)!=='0';
  }
  if(flags.v7)flags.intro=false; // A0 uses the same hour and car as A1.
  return Object.freeze(flags);
}

export function firstLaunch(flags,params,storage) {
  const address=['destination','route','seed','mood','encounter'].some(k=>params.has(k));
  const request=params.get('opening');
  const explicit=request==='replay'||request==='1';
  const key=INTRO_KEY+(params.has('qa')?'.qa':'');
  let seen=false;
  try{seen=storage?.getItem(key)==='seen';}catch{}
  const play=flags.intro&&!address&&request!=='0'&&(explicit||(!seen&&!params.has('qa')));
  return {play,finish(){
    if(play&&!seen&&request!=='replay')try{storage?.setItem(key,'seen');}catch{}
  }};
}
