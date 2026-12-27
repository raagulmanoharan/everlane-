import {sites,keyFor,decodeTrace,hz} from './field-records.js';

// Only URL references are bundled. A single recording is fetched per choice.
const files=import.meta.glob('../../docs/art-direction/site-design/replay/*.json',
  {query:'?url',import:'default',eager:true});
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const site=$('site'),clip=$('clip'),view=$('view'),seek=$('seek'),notice=$('notice');
const controls=document.querySelectorAll('button, input, select');
const clock=i=>Math.floor(i/hz/60)+':'+String(Math.floor(i/hz)%60).padStart(2,'0');
let player,playing=false;

function lock(state){
  for(const node of controls)node.disabled=state;
  if(clip.length===1)clip.disabled=true;
}
function fail(error){
  console.error(error);
  lock(true);
  notice.hidden=false;
  notice.textContent='Could not open this drive. ';
  const retry=document.createElement('a');
  const url=new URL(location.href);
  url.searchParams.set('graphics','safe');
  retry.href=url.href;
  retry.textContent=params.get('graphics')==='safe'?'Reload':'Try reduced graphics';
  notice.append(retry);
}
function update(index,running){
  playing=running;
  $('play').textContent=running?'Pause':index===Number(seek.max)?'Replay':'Play';
  seek.value=index;
  seek.setAttribute('aria-valuetext',clock(index));
  $('time').textContent=clock(index)+' / '+clock(seek.max);
}
function ready(){
  lock(false);
  notice.hidden=true;
}
async function openDrive(selected){
  player?.pause();
  lock(true);
  const entry=sites[site.selectedIndex];
  const kind=entry.clips.includes(selected)?selected:entry.clips[0];
  const title={street:'Drive-by',drive:'Full drive',approach:'Approach',parking:'Parking'};
  clip.replaceChildren(...entry.clips.map(id=>new Option(title[id],id)));
  clip.value=kind;
  $('count').textContent=(site.selectedIndex+1)+' / '+sites.length;
  document.title=entry.name+' · Elsewhere';
  params.set('site',entry.id);
  params.set('clip',kind);
  history.replaceState(null,'','?'+params);
  notice.textContent='Loading '+entry.name+'…';
  notice.hidden=false;
  const key=keyFor(entry,kind);
  const response=await fetch(files['../../docs/art-direction/site-design/replay/'+key+'.json']);
  if(!response.ok)throw Error('Missing drive '+key);
  const frames=decodeTrace(await response.json());
  seek.max=frames.length-1;
  update(0,false);
  if(player){
    await player.load(frames);
    ready();
  }else{
    window.fieldDriveGallery={first:frames,update,fail,ready(api){
      player=api;
      delete window.fieldDriveGallery.first;
      ready();
    }};
    view.addEventListener('load',()=>{
      const body=view.contentDocument?.body;
      if(!body)return;
      const check=()=>{
        if(['error','mobile'].includes(body.dataset.uiState))fail(Error('Game view unavailable'));
      };
      new MutationObserver(check).observe(body,{attributes:true,attributeFilter:['data-ui-state']});
      check();
    });
    view.src='/?qa=1&fieldReview=1&mode=free&entry=drive&view=chase'+
      (params.get('graphics')==='safe'?'&graphics=safe':'');
    notice.hidden=true;
  }
}

for(const [group,label] of [['scenic','Roadside stops'],['street','Town streets'],['campus','Campuses']]){
  const options=document.createElement('optgroup');
  options.label=label;
  for(const {id,name} of sites.filter(s=>s.group===group))options.append(new Option(name,id));
  site.append(options);
}
site.selectedIndex=Math.max(0,sites.findIndex(s=>s.id===params.get('site')));
for(const el of [clip,site])el.onchange=()=>openDrive(clip.value).catch(fail);
for(const [name,d] of [['previous',-1],['next',1]])$(name).onclick=()=>{
  site.selectedIndex=(site.selectedIndex+sites.length+d)%sites.length;
  site.onchange();
};
$('play').onclick=()=>playing?player.pause():player.play();
$('restart').onclick=()=>{player.seek(0);player.play();};
seek.oninput=()=>player.seek(Number(seek.value));
$('expand').hidden=!document.fullscreenEnabled;
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.addEventListener('fullscreenchange',()=>$('expand').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen');
document.addEventListener('keydown',event=>{
  if(event.code==='Space'&&event.target===document.body){event.preventDefault();$('play').click();}
});
if(__FIELD_REVIEW__)openDrive(params.get('clip')).catch(fail);
else notice.textContent='Field drives are available in the review build.';
