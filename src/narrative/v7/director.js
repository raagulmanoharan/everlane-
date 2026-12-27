import {slots,priority,score} from './score.js';

export const fresh=()=>({
  version:7,elapsed:0,phase:'opening',camera:'cockpit',district:null,affinity:null,
  local:null,first:null,lifts:{},cinema:null,effects:{},facts:{},progress:{},memory:null,
  heard:{},line:null,offset:0,offer:null
});
const roles=['Arthur','Clara'];
const districts=['station','west','port','town','hill','garden'];
const time=t=>Number.isFinite(t)&&t>=0&&t<=3600;
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function read(raw){
  try{
    const s=JSON.parse(raw);
    if(s?.version!==7||!time(s.elapsed)||![s.lifts,s.facts,s.progress,s.heard,s.effects].every(record)||
      ![null,...roles].includes(s.affinity)||![null,...roles].includes(s.first)||
      ![null,...districts].includes(s.local)||![null,...districts].includes(s.district)||
      ![null,...priority].includes(s.memory)||!['cockpit','third-person'].includes(s.camera))return;
    if((s.elapsed>=300)!==!!s.local||(s.elapsed>=720)!==!!s.first||
      (s.elapsed>=2280)!==!!s.memory||s.memory&&s.memory!=='rain'&&!s.facts[s.memory])return;
    for(const [cue,at] of slots){
      const slot=s.lifts[cue];
      if(!slot){if(s.elapsed>=at+90)return;continue;}
      if(slot.who!==actor(s,cue)||!['full','radio'].includes(slot.take)||!time(slot.at)||
          slot.at<at||slot.at>Math.min(s.elapsed,at+90)||slot.take==='radio'&&slot.at!==at+90)return;
    }
    const phase=s.elapsed<40?'opening':s.elapsed<3450?'drive':s.elapsed<3600?'film':'continued';
    if(s.phase!==phase||s.offer&&(!record(s.offer)||typeof s.offer.site!=='string'||
       !slots.some(([cue,at])=>s.offer.cue===cue&&s.elapsed>=at&&s.elapsed<at+90&&!s.lifts[cue])))return;
    const film=s.cinema;
    if(film?(!time(film.at)||film.at<1875||film.at>Math.min(s.elapsed,1925)||
       !['radio','field'].includes(film.take)||film.take==='radio'&&film.at!==1925):s.elapsed>=1925)return;
    return s;
  }catch{return;}
}
export const validStoryRecord=raw=>!!read(raw);
export const actor=(s,id)=>id==='B1'?s.first:roles.find(x=>x!==s.first);
export function activeLift(s){
  for(const [id] of slots){
    const r=s.lifts[id];
    if(r?.take==='full'&&s.elapsed-r.at<115)return r;
  }
}
export function timeline(state,emit=()=>{}){
  let lines=score(state),cursor=0;
  while(lines[cursor]?.end<=state.elapsed)cursor++;
  // Web Audio can speak a prepared reply while the renderer is stalled.
  // Never advance the visible clock past a whole caption on the next draw.
  // Ordinary frame times, QA seeks and explicit skips keep their own deltas.
  function frameStep(dt){
    if(dt<=.25)return dt;
    const t=state.elapsed;
    const upcoming=lines[cursor+(lines[cursor]?.at<=t?1:0)];
    let at=upcoming?.at??Infinity;
    // These first lines are resolved only when we cross the deadline.
    if(!state.local&&t<300)at=Math.min(at,300);
    if(!state.cinema&&t<1925)at=Math.min(at,1925);
    for(const [cue,start] of slots)
      if(!state.lifts[cue]&&t<start+90)at=Math.min(at,start+90);
    // Round upward to the timeline's microsecond precision so the same
    // cue is never approached asymptotically on consecutive long frames.
    return t+dt>at+.25?Math.ceil(at*1e6)/1e6-t:dt;
  }
  function advance(dt,signals={}){
    const s=state,prev=s.elapsed;
    const t=s.elapsed=Math.min(3600,Math.round((prev+dt)*1e6)/1e6);
    let changed=false;
    function choose(cue,take,at,reason){
      changed=true;
      emit({cue,take,at,reason,type:'choice',road:signals.road});
    }
    if(prev<300&&signals.district)s.district=signals.district;
    if(prev<720&&signals.affinity)s.affinity=signals.affinity;
    if(t>=300&&!s.local){
      s.local=s.district||'garden';choose('A2',s.local,300,'last district');
    }
    if(t>=465&&t<=510&&!s.effects.ferry&&signals.sea){
      s.effects.ferry={...signals.sea,at:t};choose('A3','sea',t,'visible');
    }
    if(t>=720&&!s.first){
      s.first=s.affinity||'Arthur';choose('B1',s.first,720,'district or default');
    }
    for(const [id,at] of slots){
      if(t<at||s.lifts[id])continue;
      const full=signals.accept===id&&t<=at+90;
      if(!full&&t<at+90)continue;
      const who=actor(s,id),take=full?'full':'radio';
      s.lifts[id]={who,take,at:full?t:at+90,site:full?s.offer?.site:null};
      s.offer=null;
      choose(id,who+'-'+take,s.lifts[id].at,full?'stopped':'deadline');
    }
    if(!s.cinema&&t>=1875&&(signals.screen||t>=1925)){
      const field=signals.screen&&t<=1925;
      s.cinema={take:field?'field':'radio',at:field?t:1925};
      choose('C3',s.cinema.take,s.cinema.at,field?'stopped facing field':'deadline');
    }
    // Only a witnessed return earns the second house. An absent
    // road sample or a reload at the screen cannot imply a departure.
    if(signals.screen&&s.effects.away)s.effects.back=true;
    if(signals.field)s.effects.visited=true;
    if(s.effects.visited&&signals.road&&!signals.field&&!signals.cinemaDistrict)s.effects.away=true;
    if(s.effects.second&&!signals.screen&&t>s.effects.second)s.effects.secondLeft=true;
    if(t>=2850&&t<=2900&&s.cinema?.take==='radio'&&s.effects.back&&signals.screen&&
        !s.effects.second&&Object.values(s.lifts).some(r=>r.who==='Clara')){
      s.effects.second=t;choose('R2','screen',t,'second visit');
    }
    if(t>=2280&&!s.memory){
      s.memory=priority.find(k=>s.facts[k])||'rain';choose('D2+D4',s.memory,2280,'first eligible fact by priority');
    }
    if(changed)lines=score(s);
    s.phase=t<40?'opening':t<3450?'drive':t<3600?'film':'continued';
    while(lines[cursor]?.end<=t){
      const l=lines[cursor++];
      emit({type:'end',id:l.id,at:l.end});
    }
    const next=lines[cursor],line=next?.at<=t?next:null;
    if(line&&!s.heard[line.id]){
      s.heard[line.id]=line.at;
      emit({type:'line',id:line.id,take:line.key,at:line.at,end:line.end,actual:t,road:signals.road});
    }
    s.line=line?.id??null;s.offset=line?t-line.at:0;
    return {line,next:line?lines[cursor+1]:next,changed};
  }
  return {advance,frameStep,get lines(){return lines;}};
}
