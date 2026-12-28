import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {narrativeFlags} from '../src/narrative/flags.js';
import {createJourneySession,journeyLink} from '../src/narrative/modes.js';
import {active,asides,curtain,effects,END,fresh,insert,lines,observe,pane,pose,read,sceneAt,score,validStoryRecord,weather} from '../src/narrative/still/director.js';

const params=new URLSearchParams('story=still&mode=elsewhere');
assert.equal(narrativeFlags(params).still,true);
for(const p of ['story=v7','story=still&narrative=0','story=still&preview=opening','']){
  assert.equal(narrativeFlags(new URLSearchParams(p)).still,undefined);
}
assert.equal(narrativeFlags(params,'free').still,undefined);
const url=journeyLink('https://game.local/?story=still&qa&route=greywater','free',true);
assert.equal(new URL(url).searchParams.get('story'),'still');
const map=new Map([['v7.elsewhere.main-session.v1','old']]);
const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
const session=()=>createJourneySession(params,store,validStoryRecord,true);
const a=session();
assert.equal(a.hasJourney,false);
assert(a.begin());
const keep={...fresh(),elapsed:2598.4,camera:'third-person'};
a.storage.setItem('elsewhere.main-session.v1',JSON.stringify(keep));
const b=session();assert(b.hasJourney&&!b.blocked);
assert.deepEqual(read(b.storage.getItem('elsewhere.main-session.v1')),keep);
assert(b.startOver());assert.equal(map.get('v7.elsewhere.main-session.v1'),'old');
for(const value of [null,'',{},'{}','{',JSON.stringify({...fresh(),elapsed:3601}),JSON.stringify({...fresh(),seen:{bad:4}})])
  assert(!validStoryRecord(value));

const everything=score.concat(...Object.values(asides));
assert.equal(new Set(everything.map(l=>l.id)).size,everything.length);
for(const l of everything){
  assert(l.seconds>0&&statSync('public'+l.file).size>1024,l.id);
  if(l.actor==='Noah')assert(l.at>=2700&&l.at<3341);
  if(l.text.includes('stairs')||l.text.includes('I didn’t go to bed'))assert(l.at>3504);
}
const beat=id=>score.find(l=>l.id===id);
for(const ids of [['m052','m055','m093'],['m048','m075'],['m028','m058'],['first-now','m117']]){
  assert.equal(new Set(ids.map(id=>beat(id).file)).size,1);
}
assert(beat('m059').at<beat('m060').at);
assert(beat('m146').at<beat('m145').at);
assert.equal(score.at(-1).id,'m179');
assert(score.at(-1).at+score.at(-1).seconds<3540);
for(const [i,l] of score.entries()){
  if(i)assert(score[i-1].at+score[i-1].seconds<=l.at,l.id);
  assert.equal(active(score,l.at+l.seconds*.5).line.id,l.id);
}
const q=fresh();
const road=(at,point,metre,x)=>{
  q.elapsed=at;
  return observe(q,{point,metre,position:{x,z:10},moving:true,where:{}});
};
assert(!road(90,'A',10,0));assert(!road(195,'B',0,15));
assert(!road(232,'A',10,0));assert(!road(259,'B',99,610));
assert(!road(292,'A',590,625));assert.equal(road(311,'A',10,0),'liveback');
const longer=insert(q,score,'liveback');
assert.equal(longer.length,score.length+2);
assert.deepEqual(lines(read(JSON.stringify(q))),longer);
assert.equal(insert(q,longer,'liveback'),longer);
for(const [delta,kind] of [[-2,'inside'],[9.4,'inside'],[21,'outside']]){
  const p=sceneAt(2370+delta),r=sceneAt(2659+delta);
  assert.equal(p.kind,kind);assert.equal(r.kind,kind);
  assert(Math.abs(p.reach-r.reach)<1e-6);
  assert(Math.abs(sceneAt(3545+9.4).reach-sceneAt(2370+9.4).reach)<1e-6);
}
assert.deepEqual(effects.filter(([t])=>t>=3540).map(e=>e[1]),['key','unbuckle','fabric']);
assert.equal(pose(3555).look,'window');
assert.equal(pose(3576).look,'down');
assert.equal(pose(3585).look,'driver');
assert(pose(3574).liftAge>pose(3581).liftAge);
assert.equal(sceneAt(3599.99).kind,'facility');assert(sceneAt(3599.99).black>.99);
assert.equal(sceneAt(END),null);
assert(pane(829)>.6&&pane(838)===0&&weather(841).rain>.9);
for(const t of [531,beat('m117').at]){
  assert.equal(sceneAt(t).local,54);
  assert(sceneAt(t-.75).shelter>.99&&sceneAt(t+.75).shelter===0);
}
for(const mode of ['parked','other roads','visits','reverse']){
  let s=fresh(),list=score,prior,hidden=0;
  const heard=[];
  for(let i=1;i<=4*END;i++){
    const t=s.elapsed=i/4;
    const m=mode==='reverse'?Math.abs(1500-t)*9:t*9;
    const event=observe(s,{point:'ridge',metre:m,position:{x:m,z:18},moving:mode!=='parked',
      where:{houseFacing:mode==='visits'&&t>1205&&t<1212,inField:mode==='visits'&&t>1320&&t<1330},
      parked:mode==='parked',west:mode==='visits',portal:mode==='visits'&&t>2800?'inside':null});
    if(event)list=insert(s,list,event);
    if(i%127===0){s=read(JSON.stringify(s));list=lines(s);}
    const l=active(list,t).line;
    if(l&&prior!==l.id)heard.push(l.id);
    prior=l?.id;
    const shot=sceneAt(t);
    if(shot)hidden+=.25;
    const black=shot?.black??curtain(t);
    assert(black>=0&&black<=1);
  }
  assert.deepEqual(heard,list.map(l=>l.id));
  assert.deepEqual(list.filter(l=>!asides[l.beat]),score);
  if(mode==='other roads')assert.deepEqual(s.seen,{});
  if(mode==='parked')assert.deepEqual(Object.keys(s.seen),['livewait']);
  if(mode==='reverse')assert(s.seen.liveback);
  if(mode==='visits')assert(s.seen.livefield&&s.seen.livehouse&&s.seen.sea&&s.seen.tunnel);
  console.log(mode,heard.length,'cues,',s.roads.length,'stations,',END-hidden,'seconds free');
}
