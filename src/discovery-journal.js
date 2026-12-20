import {siteReceivingRoad} from './site-receiving-road.js';
import {surveyDirections,atSurveyArrival,surveyEntrance} from './survey-wayfinding.js';
import {discoveryDirections} from './authored-sites.js';
import {usageEvent} from './usage-analytics.js';
import './ui-journal.css';
import {COUNTY} from './county-config.js';

/** Bounded local notebook; sharing preserves both the world and the authored address. */
export function createDiscoveryJournal({world,seed,pauseMenu,origin=location.href,qa=false}){
 const storageName='everwild-night-survey-v1'+(qa?'.qa':'');
 let saved={};
 try{const stored=JSON.parse(localStorage.getItem(storageName)||'{}');if(stored&&typeof stored==='object'&&!Array.isArray(stored))saved=stored;}catch{}
 const storageKey=world.county?COUNTY.id:seed;
 const previous=world.county?Object.values(saved).flatMap(record=>Array.isArray(record?.ids)?record.ids:[]):saved[seed]?.ids||[];
 const found=new Set(previous.filter(id=>typeof id==='string'&&(!world.county||world.county.manifest.siteIds.includes(id))));
 const hinted=new Set();let elapsed=0,lastId='',previousZ=null;
 const section=document.createElement('section');section.className='field-guide';section.setAttribute('aria-labelledby','field-guide-title');
 section.innerHTML=`<div class="guide-heading"><div><h2 id="field-guide-title">Places</h2></div></div><div class="guide-entries"></div><p class="guide-status" role="status" aria-live="polite" aria-atomic="true"></p>`;
 (pauseMenu.querySelector('.field-guide-host')||pauseMenu).append(section);
 const entries=section.querySelector('.guide-entries'),status=section.querySelector('.guide-status');
 const notice=document.createElement('aside');notice.className='discovery-notice';notice.hidden=true;notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.setAttribute('aria-atomic','true');
 notice.innerHTML='<div class="discovery-notice-place"><span class="discovery-notice-title"></span></div><p class="discovery-notice-description"></p>';
 document.body.append(notice);let hideTimer;
 const noticeTitle=notice.querySelector('.discovery-notice-title'),noticeDescription=notice.querySelector('.discovery-notice-description');
 function persist(){
  try{saved[storageKey]={ids:[...found],time:Date.now()};const records=Object.entries(saved).filter(([,record])=>record&&typeof record==='object').sort((a,b)=>(b[1].time||0)-(a[1].time||0)).slice(0,8);saved=Object.fromEntries(records);localStorage.setItem(storageName,JSON.stringify(saved));}catch{}
 }
 function announce(plan,kind,description,duration){
  notice.dataset.kind=kind;noticeTitle.textContent=plan.name;noticeDescription.textContent=description;noticeDescription.hidden=kind==='recorded';
  notice.hidden=false;clearTimeout(hideTimer);hideTimer=setTimeout(()=>{notice.hidden=true;},duration);
 }
 function render(){
  entries.replaceChildren();status.textContent='';delete status.dataset.state;
  const plans=[...found].map(id=>world.authored().plan(id)).filter(Boolean);
  if(!plans.length){
   const empty=document.createElement('div');empty.className='guide-empty';
   const title=document.createElement('h3');title.textContent='Places you visit will appear here.';
   empty.append(title);entries.append(empty);return;
  }
  for(const plan of plans){
   const row=document.createElement('article');row.className='guide-entry';
   const name=document.createElement('h3');name.className='guide-entry-name';name.textContent=plan.name;
   const button=document.createElement('button');button.type='button';button.className='guide-copy';button.innerHTML='<span>Copy directions</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>';button.setAttribute('aria-label',`Copy directions to ${plan.name}`);
   button.addEventListener('click',async()=>{
    const directions=discoveryDirections(plan,seed,origin);button.disabled=true;
    try{await navigator.clipboard.writeText(directions.text);status.textContent='Directions copied.';delete status.dataset.state;}
    catch{status.textContent=directions.text;status.dataset.state='manual';status.tabIndex=0;status.focus({preventScroll:true});}
    finally{button.disabled=false;}
   });
   const locate=document.createElement('button');
   locate.type='button';locate.className='guide-locate';locate.dataset.mapPlace=plan.id;
   locate.textContent='Set route';locate.setAttribute('aria-label','Set route to '+plan.name);
   row.append(name,button,locate);entries.append(row);
  }
 }
 render();
 return {
  update(dt,position){
   elapsed+=dt;if(elapsed<.5)return;elapsed=0;
   const travel=previousZ===null?-1:Math.sign(position.z-previousZ)||-1;previousZ=position.z;
   for(const plan of world.authored().near(position.z,250)){
    if(found.has(plan.id))continue;
    const entry=surveyEntrance(plan),receiving=siteReceivingRoad(world,plan);
    if(atSurveyArrival(plan,position)){
     found.add(plan.id);lastId=plan.id;persist();render();announce(plan,'recorded','Added to field guide.',7500);
     usageEvent('place_discovered');
    }else if(notice.hidden&&!hinted.has(plan.id)&&Math.abs(entry.routeZ-position.z)<220&&Math.abs(entry.routeZ-position.z)>25&&Math.sign(entry.routeZ-position.z)===travel&&Math.abs(position.x-receiving.roadCenter(position.z))<receiving.roadHalfWidth(position.z)+6){
     const directions=surveyDirections(world,plan,position.z,travel);hinted.add(plan.id);announce(plan,'wayfinding',`${directions.headline.toLowerCase()} · turn ${directions.turn.toLowerCase()}`,6500);
    }
   }
  },
  get state(){return {found:[...found],lastId};},
  dispose(){clearTimeout(hideTimer);notice.remove();section.remove();}
 };
}
