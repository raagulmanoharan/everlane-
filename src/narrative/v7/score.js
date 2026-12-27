import dialogue from './dialogue.js';

// A recording is shared between lift slots, but only one slot can choose it.
const takes = new Map();
for(const [id,role,actor,text,duration,recorded] of dialogue){
  const take=id.slice(0,-3);
  const seated=take.endsWith('-full')&&take.startsWith(actor);
  const medium=seated?'seat':take.startsWith('D4-')?'inside':
    /^A|^Arthur|^Clara|^C2|^D7|^E1/.test(take)||actor==='Daniel'?'tape':'room';
  if(!takes.has(take))takes.set(take,[]);
  takes.get(take).push({id,role,actor,text,duration,recorded,seated,medium,file:'/audio/story-v7/'+id+'.mp3'});
}
// Target editorial spans. Short answers have a reading floor. Scale only the
// air between takes, preserving the scripted holds and actual performances.
const spans={
  A0:27.85,A1:37,A2:26,A4:42,full:99,radio:34,B2:33,B4:49,
  C1:84,C2:58,C3:29,C4:51,D1:42,D2:33,D4:19,D5:43,D6:79,D7:23,
  E1:83,E2:22,E3:52
};
const holds={
  'Arthur-full-08':3,'Clara-full-09':3,'C1-07':2,'C1-10':8,
  'C4-05':5,'D6-03':5,'D6-07':8,'E1-08':3,'E1-14':4,'E3-03':6
};
function layout(cue,key,at){
  const lines=key.startsWith('D2-')?[...takes.get(key),...takes.get('D2')]:takes.get(key);
  if(!lines)return [];
  const lift=cue==='B1'||cue==='B3';
  const full=key.endsWith('-full');
  const span=lift?spans[full?'full':'radio']:spans[cue];
  const pinned=cue==='E4'?[6,20,54]:cue==='E5'?[8,15,29]:key==='C3-field'?[16]:null;
  const offset=full?7.5:cue==='A0'?5:0;
  const raw=lines.map(l=>Math.max(l.duration+.08,Math.min(12, .68+l.text.length/17)));
  const exact=lines.map(l=>l.duration+.05);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const fixed=sum(lines.map(l=>holds[l.id]||0));
  const available=span-fixed;
  const fit=pinned?1:Math.min(1,Math.max(0,(available-sum(exact)-.22*(lines.length-1))/(sum(raw)-sum(exact))));
  const lengths=raw.map((s,i)=>exact[i]+fit*(s-exact[i]));
  const weights=lines.slice(0,-1).map(l=>holds[l.id]?0:l.text.endsWith('?')?.76:1.18);
  const unit=Math.max(.1,Math.min(3.1,(available-sum(lengths))/(sum(weights)||1)));
  let start=at+offset;
  return lines.map((l,i)=>{
    if(pinned)start=at+pinned[i];
    const seconds=lengths[i];
    const line={...l,cue,key,at:start,seconds,end:start+seconds};
    start=line.end+(holds[l.id]||unit*(weights[i]||0));
    return line;
  });
}
// A full interview contains three voices. Only the owner of the
// visible seat should receive jaw motion, even between prepared takes.
export function speakingRider(line){
  if(line?.seated||line?.cue==='E1'&&line.actor==='Elias')return line.actor;
  return null;
}
export const slots=[['B1',720],['B3',1110]];
export const priority=['stop','return','west','tunnel','gate','drive','rain'];
const ordinary=[
  ['A0',0],['A1',140],['A4',615],['B4',1380],['C1',1530],['C2',1710],['C4',2100],
  ['D1',2295],['D5',2775],['D6',2940],['D7',3060],['E1',3130],['E2',3255],
  ['E3',3340],['E4',3450],['E5',3540]
].flatMap(([id,t])=>layout(id,id,t));
export function score(s){
  const script=[...ordinary];
  if(s.local)script.push(...layout('A2','A2-'+s.local,300));
  if(s.first)script.push(...layout('B2','B2-'+s.first,975));
  for(const [id] of slots){
    const slot=s.lifts[id];
    if(slot)script.push(...layout(id,slot.who+'-'+slot.take,slot.at));
  }
  if(s.cinema)script.push(...layout('C3','C3-'+s.cinema.take,s.cinema.at));
  if(s.memory)for(const [cue,t] of [['D2',2430],['D4',2640]])script.push(...layout(cue,cue+'-'+s.memory,t));
  return script.sort((a,b)=>a.at-b.at);
}

// Unknown branches can still prepare one likely file. A late qualifying
// stop abandons the radio decode, leaving the seat shot to cover loading.
export function anticipate(s){
  const t=s.elapsed;
  if(t>=294&&t<300)return takes.get('A2-'+(s.district||'garden'))[0];
  if(t>=1919&&t<1925&&!s.cinema)return takes.get('C3-radio')[0];
  for(const [cue,at] of slots){
    if(t<at+84||t>=at+90||s.lifts[cue])continue;
    const who=cue==='B1'?s.first:s.first==='Clara'?'Arthur':'Clara';
    return takes.get(who+'-radio')[0];
  }
}
