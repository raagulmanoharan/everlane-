import {surveyDirections} from './survey-wayfinding.js';
import {discoveryDirections} from './authored-sites.js';
const STORAGE='everwild-night-survey-v1';
/** Bounded local notebook; sharing preserves both the world and the authored address. */
export function createDiscoveryJournal({world,seed,pauseMenu,origin=location.href}){
 let saved={};try{saved=JSON.parse(localStorage.getItem(STORAGE)||'{}');}catch{}
 const found=new Set(Array.isArray(saved[seed]?.ids)?saved[seed].ids:[]);const hinted=new Set();let elapsed=0,lastId='',previousZ=null;
 const section=document.createElement('section');section.className='field-guide';
 section.innerHTML='<h2>Night Survey</h2><p class="guide-intro">Look for county maps and old advertisements. Places you find are kept here.</p><div class="guide-entries"></div><p class="guide-status" aria-live="polite"></p>';
 pauseMenu.append(section);const intro=section.querySelector('.guide-intro');const entries=section.querySelector('.guide-entries'),status=section.querySelector('.guide-status');
 const notice=document.createElement('div');notice.className='discovery-notice';notice.hidden=true;notice.setAttribute('role','status');document.body.append(notice);let hideTimer;
 function persist(){try{saved[seed]={ids:[...found],time:Date.now()};const records=Object.entries(saved).sort((a,b)=>(b[1].time||0)-(a[1].time||0)).slice(0,8);saved=Object.fromEntries(records);localStorage.setItem(STORAGE,JSON.stringify(saved));}catch{}}
 function render(){
  entries.replaceChildren();
  if(!found.size){const p=document.createElement('p');p.textContent='No places recorded yet.';entries.append(p);return;}
  for(const id of found){const p=world.authored().plan(id);if(!p)continue;const row=document.createElement('div');row.className='guide-entry';
   const label=document.createElement('span');label.textContent=`${p.mapCode} · ${p.name}`;const small=document.createElement('small');small.textContent=`Route ${((180-p.routeZ)/1000).toFixed(2)} km · ${p.approachLength} m · ${p.journey.label}`;
   const button=document.createElement('button');button.type='button';button.textContent='Copy directions';button.addEventListener('click',async()=>{const directions=discoveryDirections(p,seed,origin);try{await navigator.clipboard.writeText(directions.text);status.textContent='Directions copied, with a link to this world and its signed entrance.';}catch{status.textContent=directions.text;}});
   row.append(label,small,button);entries.append(row);
  }
 }
 render();
 return {
  update(dt,position){
   elapsed+=dt;if(elapsed<.5)return;elapsed=0;
   const travel=previousZ===null?-1:Math.sign(position.z-previousZ)||-1;previousZ=position.z;
   intro.textContent=`Route marker ${((180-position.z)/1000).toFixed(2)} km. Look for old routes, local maps and distant landmarks; your recorded places are listed below.`;
   for(const p of world.authored().near(position.z,250)){
    if(found.has(p.id))continue;
    const distance=Math.hypot(position.x-p.x,position.z-p.z);
    if(distance<=Math.max(p.width,p.depth)*.55+12){
     found.add(p.id);lastId=p.id;persist();render();notice.textContent=`${p.mapCode}  /  ${p.name} — recorded in Night Survey [ESC]`;notice.hidden=false;clearTimeout(hideTimer);hideTimer=setTimeout(()=>{notice.hidden=true;},7500);
    }else if(notice.hidden&&!hinted.has(p.id)&&Math.abs(p.routeZ-position.z)<220&&Math.abs(p.routeZ-position.z)>25&&Math.sign(p.routeZ-position.z)===travel&&Math.abs(position.x-world.roadCenter(position.z))<world.roadHalfWidth(position.z)+6){
     const d=surveyDirections(world,p,position.z,travel);hinted.add(p.id);notice.textContent=`${p.mapCode} / ${p.name} · ${d.headline.toLowerCase()} · turn ${d.turn.toLowerCase()} at the blue sign`;notice.hidden=false;clearTimeout(hideTimer);hideTimer=setTimeout(()=>{notice.hidden=true;},6500);
    }
   }
  },
  get state(){return {found:[...found],lastId};},
  dispose(){clearTimeout(hideTimer);notice.remove();section.remove();}
 };
}
