import {script} from './script.js';
import {minute,ease} from '../v7/minute.js';

// All take times are in seconds of the same active hour. The radio, glass,
// engine, hand and gaze cues below share this clock, including after a load.
export const END=3600;
const pauseBefore={
  m055:1.85,m056:2.4,m060:.24,m095:2,m115:1.45,m116:1.7,m117:1.65,m118:1.35,
  m123:.11,m124:.09,m125:.24,m128:.31,m129:.15,m130:.37,
  m145:2.1,m159:2.4,m163:2.7,m166:3.5,m169:1.8,m173:3.2,m178:1.8,m179:2.6
};
export const score=[],asides={};
for(const [id,time,beat,actor,text,seconds,take=id] of script){
  const list=time?score:(asides[beat]??=[]),last=list.at(-1);
  const at=last?.beat===beat?last.at+last.seconds+(pauseBefore[id]??(last.actor===actor?.92:.56)):time;
  const phone=beat==='invite'||actor==='Mum',broadcast=beat==='programme'||beat==='blanket'&&actor==='Desk';
  const role=phone?'Message':broadcast?'Greyhaven FM':actor==='Desk'?'Reception':
    actor==='Daniel'&&time<208?'Driver':actor==='Clara'&&time<220?'Passenger':actor;
  list.push({id,at,beat,text,seconds,actor,role,recorded:true,file:'/audio/still/'+take+'.mp3',
    medium:phone?'tape':'inside',seated:actor==='Clara'&&!phone,
    pan:actor==='Noah'?.04:phone?-.24:actor==='Desk'?-.13:undefined,
    cutoff:phone?3150:actor==='Desk'?4700:actor==='Noah'?7300:0});
}
const cue=id=>score.find(line=>line.id===id).at;
const mouth=cue('m117'),slip=cue('m040')-.32;
const echoes=['m053','m056'].map(id=>score.find(l=>l.id===id)).map(l=>l.at+l.seconds+.88);
export const radio=[548,1364,3107,3330];
for(const at of radio)score.push({at,id:'ident'+at,channel:'radio',actor:'Radio',text:'',seconds:at===3330?4.3:13,
  beat:'ident',file:'/audio/still/greyhaven.mp3',recorded:true});
score.sort((a,b)=>a.at-b.at);
export const effects=[
  [slip,'lid'],[803,'window',.47],[833,'window',.59],[1619,'window',.47],[1649,'window',.59],
  ...[1095,1842].flatMap(at=>[0,.22,.44,2.6,2.82,3.04].map(d=>[at+d,'phone'])),
  [1102,'record',.4],[1849,'record',.4],[3026,'lid',.7],[3469,'record',.46],
  ...echoes.flatMap(at=>[[at,'key'],[at+1.85,'unbuckle'],[at+4.25,'door']]),
  ...[2370,2659,3545].flatMap(at=>[[at,'key'],[at+5,'unbuckle'],[at+8,'fabric',.75]]),
  ...[2370,2659].flatMap(at=>[[at+9.4,'hinge'],[at+10.5,'seat'],[at+11.4,'door'],
    ...[12.1,12.76,13.28,13.86,14.67,15.3,16.35].map((offset,i)=>[at+offset,'step',[.84,.69,.75,.54,.4,.38,.23][i]]),[at+19,'key',.4]])
].sort((a,b)=>a[0]-b[0]);

const open=(a,b,t)=>ease(a,a+2,t)*(1-ease(b,b+2,t));
export const pane=t=>.73*(open(803,833,t)+open(1619,1649,t));
export function weather(t){
  const rain=[816,1632,2274].reduce((n,a)=>n+ease(a,a+12,t)*(1-ease(a+99,a+144,t)),0);
  const summer=ease(2696,2732,t)*(1-ease(3270,3330,t));
  return {rain,summer,day:.49+.241*ease(15,2292,t)-summer*.187};
}

export function pose(t,line){
  let look=line?.seated?'driver':'window';
  if(t<15||t>=2376&&t<2406||t>=2664&&t<2693)look='window';
  else if(t>=529&&t<535||t>=mouth-2&&t<mouth+3)look='across';
  else if(t>=832&&t<841||t>=1647&&t<1654||t>=1669&&t<1681||t>=1278&&t<1289||
          t>=2359&&t<2376||t>=2654&&t<2664||t>=3549&&t<3555||t>=3573&&t<3584)look='down';
  else if(t>=3506&&t<3549||t>=3584||t>=1270&&t<1278)look='driver';
  else if(t>=2700&&t<3300&&line?.actor==='Noah')look='across';
  const smile=t>2700&&t<3290?.18+.36*open(2939,2954,t)+.31*open(3028,3038,t):t<200&&line?.seated?.24:0;
  // She loosens the grip she took to stop the lid sliding. Her eyes come
  // back to the rim before she is ready to look at Daniel again.
  const liftAge=t>=3573?51-3*ease(3573,3581,t):48+Math.min(3,t-slip+.72);
  return {look,smile,liftAge,speaking:!!line?.seated};
}

// The car never leaves its road address. Only the view through the glass
// changes. Both memories of leaving use the same choreography as the last
// minute, up to the exact frame where the latch would have lifted.
function departure(t,at,final){
  const age=t-at;
  return {key:open(-1,1.1,age),motor:1-ease(0,.9,age),
    reach:ease(7.7,9.4,age)*(1-ease(final?21:10,final?26:11,age))};
}
function coast(t,local){
  return {kind:'coast',...minute(local),local,t,lamp:0,black:0};
}
export function sceneAt(t){
  if(t>=END)return null;
  let a,b,view;
  if(t<14){
    a=0;b=14;
    view={kind:'outside',light:ease(2.8,3.1,t),motor:0};
  }else if(t>=521&&t<544||t>=947&&t<980||t>=mouth-15&&t<mouth+18){
    a=t<544?521:t<980?947:mouth-15;
    b=a+(a===521?23:33);
    view=coast(t,(a===521?44:39)+t-a);
  }else if(t>=2355&&t<2404||t>=2646&&t<2693){
    const first=t<2404,key=first?2370:2659;
    a=first?2355:2646;b=key+34;
    const age=t-key;
    view={...departure(t,key,false),kind:age<11.4?'inside':'outside',
      light:ease(19,19.32,age),vanish:0};
  }else if(t>=3328){
    a=3328;b=END;
    if(t<3410)view=coast(t,6+t-a);
    else view={...departure(t,3545,true),kind:'facility',light:ease(3504,3507,t),
      vanish:ease(3412,3452,t)};
  }else return null;
  const cross=t>=3328?ease(3407,3410,t)*(1-ease(3410,3411.2,t)):0;
  const black=t<14?Math.max(1-ease(0,1.8,t),ease(12,14,t)):
    Math.max(1-ease(a,a+1.05,t),ease(b-(b===END?2.6:1.35),b,t),cross);
  return {t,light:0,reach:0,vanish:0,key:0,kph:0,shelter:0,motor:1,...view,black,stationary:view.kind!=='coast'};
}
export function curtain(t){
  for(const at of [14,544,980,mouth+18,2404,2693])if(t>=at&&t<at+1.6)return 1-ease(at,at+1.6,t);
  for(const at of [521,947,mouth-15,2355,2646,3328])if(t<at&&t>=at-1.2)return ease(at-1.2,at,t);
  return 0;
}

export function fresh(){return {version:7,story:'still-1',elapsed:0,camera:'cockpit',seen:{},roads:[]};}
export function read(raw){
  try{
    const s=JSON.parse(raw);
    if(s?.story==='still-1'&&s.version===7&&Number.isFinite(s.elapsed)&&s.elapsed>=0&&s.elapsed<=END&&
      ['cockpit','third-person'].includes(s.camera)&&s.seen&&typeof s.seen==='object'&&!Array.isArray(s.seen)&&
      Object.entries(s.seen).every(([k,v])=>Object.hasOwn(asides,k)&&Number.isFinite(v)&&v>0&&v<=s.elapsed)&&
      Array.isArray(s.roads)&&s.roads.length<=180&&s.roads.every(r=>typeof r?.road==='string'&&Number.isFinite(r.m)&&Number.isFinite(r.x)&&Number.isFinite(r.z)&&
        Number.isFinite(r.t)&&r.t<=s.elapsed&&typeof r.left==='boolean'))return s;
  }catch{}
}
export const validStoryRecord=raw=>!!read(raw);
export function lines(s){
  const out=score.slice();
  for(const [k,at] of Object.entries(s.seen))for(const l of asides[k])out.push({...l,at:at+l.at,role:at>=220?l.actor:l.role});
  return out.sort((a,b)=>a.at-b.at);
}
export function active(list,t){
  const i=list.findIndex(l=>l.at+l.seconds>t),l=list[i];
  if(!l)return {};
  return t>=l.at?{line:l,next:list[i+1]}:{next:l};
}

// This ledger only records road stations actually travelled. A road name
// alone cannot establish the same bend. Parking there is not a return.
export function observe(s,{point,metre,west,portal,where,parked,moving,position}){
  const t=s.elapsed,seen=s.seen;
  if(t<35||t>=3270)return;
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
  if(t>350&&where.houseFacing&&!seen.livehouse)return 'livehouse';
  if(where.inField&&!seen.livefield)return 'livefield';
  if(returned)return 'liveback';
  if(parked&&!seen.livewait)return 'livewait';
  if(t>=2740&&portal==='inside'&&!seen.tunnel)return 'tunnel';
  if(t>=2740&&west&&!seen.sea)return 'sea';
}
export function insert(s,list,key){
  if(!key||s.seen[key])return list;
  const t=s.elapsed;
  if(list.some(l=>t>l.at-10&&t<l.at+l.seconds+6)||effects.some(([at])=>Math.abs(at-t)<7)||
     radio.some(at=>t>at-8&&t<at+14)||sceneAt(t)||sceneAt(t+10))return list;
  s.seen[key]=t;
  return lines(s);
}
