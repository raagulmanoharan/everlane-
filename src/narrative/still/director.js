import {script} from './script.js';
import {minute,ease} from '../v7/minute.js';

// One active clock. Each line keeps its recorded length, including breaths.
// Only the spaces between conversations have changed.
export const END=20*60, OPENING=9, CHECKOUT=1105, DAWN=END-1.5;
// Finish on their shared look. Hold black between the memory and the
// player's own empty car, so the return to driving isn't a third departure.
const CLOSE=DAWN-3.6;
export const endTitle=t=>ease(CLOSE+.25,CLOSE+.85,t)*(1-ease(DAWN-.95,DAWN-.3,t));
const pauseBefore={
  m010:1.34,m014:.35,m017:1.4,m018:1.05,m022:1.45,m159:2.4,m163:2.1,
  m049:1.28,m062:1.52,m064:1.4,m072:1.76,m094:1.22,m095:1.75,
  m074:1.61,m079:2.4,m080:1.18,m082:1.6,m083:3.4,m164:1.8,m090:1.2,m097:1.32,m170:1.72,
  m055:1.85,m056:2.4,m166:3.5,m169:1.8,m123:.11,m124:.09,m125:.24,
  m115:1.45,m116:1.7,m117:1.65,m118:1.35,m132:.32,
  m145:2.1,m173:2.6,m177:1.35,m178:1.8,m179:2.6
};
export const score=[],asides={};
for(const [id,time,beat,actor,text,seconds,take=id] of script){
  const list=time?score:(asides[beat]??=[]),last=list.at(-1);
  const at=last?.beat===beat?last.at+last.seconds+(pauseBefore[id]??(last.actor===actor?.92:.56)):time;
  const phone=beat==='invite'||actor==='Mum';
  const role=phone?'Message':actor==='Desk'?'Reception':
    actor==='Daniel'&&time<65?'Driver':actor==='Clara'&&time<65?'Passenger':actor;
  list.push({id,at,beat,text,seconds,actor,role,recorded:true,file:'/audio/still/'+take+'.mp3',
    medium:phone?'tape':'inside',seated:actor==='Clara'&&!phone,
    pan:actor==='Noah'?.04:phone?-.24:actor==='Desk'?-.13:undefined,
    cutoff:phone?3150:actor==='Desk'?4700:actor==='Noah'?7300:0});
}
// Keep the actual recordings and all starts intact. With the player's eyes
// on the road, even "Now" needs a little longer on the glass. Reserve a
// clean gap for each reply. Nothing here can start a voice early.
for(const group of [score,...Object.values(asides)]){
  for(const [i,line] of group.entries()){
    const available=(group[i+1]?.at??END)-line.at-.15;
    const reading=Math.max(1.45,.25+line.text.length/16);
    line.captionSeconds=Math.max(line.seconds,Math.min(available,reading));
  }
}
const cue=id=>score.find(line=>line.id===id).at;
const first=cue('first-now'),second=cue('m117'),slip=cue('m122')-.42;
const firstHouse=366,secondHouse=675,last=1168;
const latch=5.85,shut=7.4,hall=13;
const bell=cue('m046')+4.7;

// Daniel leaves twice. The third time the key and belt are identical,
// down to the seat fabric. Nothing plays in place of the missing latch.
export const effects=[
  [172,'window',.47],[190,'window',.59],
  ...[0,.22,.44,2.6,2.82,3.04].map(d=>[bell+d,'phone']),
  [cue('m048')-.6,'record',.4],[slip,'lid',.77],[cue('m137')-.66,'record',.46],
  ...[firstHouse,secondHouse,last].flatMap(at=>[[at,'key'],[at+2.65,'unbuckle'],[at+4.5,'fabric',.75]]),
  ...[firstHouse,secondHouse].flatMap(at=>[[at+latch,'hinge'],[at+6.55,'seat'],[at+shut,'door'],
    ...[8,8.64,9.2,9.75,10.47,11.1,11.95].map((offset,i)=>[at+offset,'step',[.84,.69,.75,.54,.4,.38,.23][i]]),[at+hall,'key',.4]])
].sort((a,b)=>a[0]-b[0]);

const open=(a,b,t)=>ease(a,a+2,t)*(1-ease(b,b+2,t));
export const pane=t=>.73*open(172,190,t);
export function weather(t){
  const rain=[196,325,631].reduce((n,a)=>n+ease(a,a+11,t)*(1-ease(a+58,a+98,t)),0);
  const summer=ease(785,828,t)*(1-ease(1065,CHECKOUT,t));
  return {rain,summer,day:.49+.241*ease(9,615,t)-summer*.187};
}

export function pose(t,line){
  if(line&&t>=line.at+line.seconds)line=null;
  let look=line?.seated?'driver':'window';
  const leaving=[firstHouse,secondHouse].some(at=>t>=at+3.7&&t<at+19);
  if(t<OPENING||leaving||t>=last+3.7&&t<last+15)look='window';
  else if(t>=first-2&&t<first+3||t>=second-2&&t<second+3)look='across';
  else if(t>=188&&t<195||t>=313&&t<322||t>=451&&t<464||t>=729&&t<737||
          t>=firstHouse-6&&t<firstHouse+3.7||t>=secondHouse-6&&t<secondHouse+3.7||
          t>=last&&t<last+3.7||t>=last+15&&t<last+21)look='down';
  else if(t>=1138&&t<last||t>=last+21||t>=664&&t<secondHouse-6)look='driver';
  else if(t>=820&&t<CHECKOUT&&line?.actor==='Noah')look='across';
  const smile=t>820&&t<1102?.18+.36*open(876,883,t)+.31*open(925,932,t):t<90&&line?.seated?.24:0;
  const liftAge=t>=last+15?51-3*ease(last+15,last+20,t):48+Math.min(3,t-slip+.72);
  return {look,smile,liftAge,speaking:!!line?.seated};
}

function departure(t,at,final=false){
  const age=t-at;
  return {key:open(-1,.65,age),motor:1-ease(0,.9,age),
    reach:ease(4.26,latch,age)*(1-ease(final?10.5:6.2,final?14.5:7.1,age))};
}

// Only these fragments take the camera. They share the existing cockpit.
// The two approaches see precisely the same stretch of tarmac at "Now".
const shots=[
  {a:0,b:OPENING,kind:'outside'},
  {a:first-5,b:first+8,kind:'coast',at:first},
  {a:firstHouse-13,b:firstHouse+19,kind:'house',at:firstHouse},
  {a:secondHouse-13,b:secondHouse+19,kind:'house',at:secondHouse},
  {a:second-10,b:second+13,kind:'coast',at:second},
  {a:CHECKOUT,b:DAWN,kind:'facility'}
];
export function sceneAt(t){
  const shot=shots.find(s=>t>=s.a&&t<s.b);
  if(!shot)return null;
  const {a,b,at,kind}=shot;
  let view;
  if(kind==='outside'){
    view={kind,light:ease(2.8,3.12,t),motor:0};
  }else if(kind==='coast'){
    const local=54+(t-at);
    view={kind,...minute(local),local,lamp:0};
  }else if(kind==='house'){
    const age=t-at;
    view={...departure(t,at),kind:age<shut?'inside':'outside',light:ease(hall,hall+.32,age)};
  }else{
    // Same view, same beat as the first two door closures. This time
    // there are two people behind the glass. Return before her eyes lift.
    view={...departure(t,last,true),kind,light:ease(1136,1139,t),vanish:ease(1108,1118,t),
      together:t>=last+shut&&t<last+17};
  }
  const black=Math.max(1-ease(a,a+1,t),b===DAWN?ease(CLOSE-1.9,CLOSE,t):ease(b-1,b,t));
  return {t,light:0,reach:0,vanish:0,key:0,kph:0,shelter:0,motor:1,...view,black,stationary:kind!=='coast'};
}
export function curtain(t){
  if(t>=DAWN)return 1-ease(DAWN,END,t);
  for(const {a,b} of shots){
    if(t<a&&t>a-.65)return ease(a-.65,a,t);
    if(t>=b&&t<b+.85)return 1-ease(b,b+.85,t);
  }
  return 0;
}

export function fresh(){return {version:7,story:'still-20',elapsed:0,camera:'cockpit',seen:{},roads:[]};}
export function read(raw){
  try{
    const s=JSON.parse(raw);
    if(s?.story==='still-20'&&s.version===7&&Number.isFinite(s.elapsed)&&s.elapsed>=0&&s.elapsed<=END&&
      ['cockpit','third-person'].includes(s.camera)&&s.seen&&typeof s.seen==='object'&&!Array.isArray(s.seen)&&
      Object.entries(s.seen).every(([k,v])=>Object.hasOwn(asides,k)&&Number.isFinite(v)&&v>0&&v<=s.elapsed)&&
      Array.isArray(s.roads)&&s.roads.length<=180&&s.roads.every(r=>typeof r?.road==='string'&&Number.isFinite(r.m)&&Number.isFinite(r.x)&&Number.isFinite(r.z)&&
        Number.isFinite(r.t)&&r.t<=s.elapsed&&typeof r.left==='boolean'))return s;
  }catch{}
}
export const validStoryRecord=raw=>!!read(raw);
export function lines(s){
  const out=score.slice();
  for(const [k,at] of Object.entries(s.seen))for(const l of asides[k])out.push({...l,at:at+l.at,role:at>=65?l.actor:l.role});
  return out.sort((a,b)=>a.at-b.at);
}
export function active(list,t){
  const i=list.findIndex(l=>l.at+l.captionSeconds>t),l=list[i];
  if(!l)return {};
  return t>=l.at?{line:l,next:list[i+1]}:{next:l};
}

// This ledger only records road stations actually travelled. A road name
// alone cannot establish the same bend. Parking there is not a return.
export function observe(s,{point,metre,west,portal,where,parked,moving,position}){
  const t=s.elapsed,seen=s.seen;
  if(t<93||t>=1010)return;
  let returned=false;
  if(point&&moving&&!seen.liveback&&Number.isFinite(metre)){
    let close=false;
    for(const p of s.roads){
      if(Math.hypot(position.x-p.x,position.z-p.z)>410)p.left=true;
      else if(p.road===point&&Math.abs(p.m-metre)<60){
        close=true;
        if(p.left&&t-p.t>45)returned=true;
      }
    }
    if(!close&&(!s.roads.length||t-s.roads.at(-1).t>14)){
      if(s.roads.length>=180)s.roads.shift();
      s.roads.push({road:point,m:metre,x:position.x,z:position.z,t,left:false});
    }
  }
  if(t<785&&where.houseFacing&&!seen.livehouse)return 'livehouse';
  if(t<785&&where.inField&&!seen.livefield)return 'livefield';
  if(returned)return 'liveback';
  if(t<350&&parked&&!seen.livewait)return 'livewait';
  if(t>520&&t<775&&portal==='inside'&&!seen.tunnel)return 'tunnel';
  if(t>second+13&&west&&!seen.sea)return 'sea';
}
export function insert(s,list,key){
  if(!key||s.seen[key])return list;
  const t=s.elapsed;
  if(list.some(l=>t>l.at-10&&t<l.at+l.captionSeconds+6)||effects.some(([at])=>Math.abs(at-t)<7)||
     sceneAt(t)||sceneAt(t+10))return list;
  s.seen[key]=t;
  return lines(s);
}
