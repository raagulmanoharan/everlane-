import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {narrativeFlags} from '../src/narrative/flags.js';
import {createJourneySession,journeyLink} from '../src/narrative/modes.js';
import {active,asides,curtain,DAWN,effects,END,endTitle,fresh,insert,lines,observe,pane,pose,read,sceneAt,score,validStoryRecord,weather} from '../src/narrative/still/director.js';

assert.equal(END,20*60);
const params=new URLSearchParams('story=still&mode=elsewhere');
assert.equal(narrativeFlags(params).still,true);
for(const p of ['story=v7','story=still&narrative=0','story=still&preview=opening','']){
  assert.equal(narrativeFlags(new URLSearchParams(p)).still,undefined);
}
assert.equal(narrativeFlags(params,'free').still,undefined);
const url=journeyLink('https://game.local/?story=still&qa&route=greywater','free',true);
assert.equal(new URL(url).searchParams.get('story'),'still');
const oldKey='still.elsewhere.main-session.v1',oldHour=JSON.stringify({...fresh(),story:'still-1',elapsed:525});
const map=new Map([['v7.elsewhere.main-session.v1','old'],[oldKey,oldHour]]);
const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
const session=()=>createJourneySession(params,store,validStoryRecord,true);
const a=session();
assert.equal(a.hasJourney,false);assert(a.shortDrive);
assert(a.begin());
const keep={...fresh(),elapsed:680.4,camera:'third-person'};
a.storage.setItem('elsewhere.main-session.v1',JSON.stringify(keep));
const b=session();assert(b.hasJourney&&!b.blocked);
assert.deepEqual(read(b.storage.getItem('elsewhere.main-session.v1')),keep);
assert(b.startOver());assert.equal(map.get('v7.elsewhere.main-session.v1'),'old');
assert.equal(map.get(oldKey),oldHour);
for(const value of [oldHour,null,'',{},'{}','{',JSON.stringify({...fresh(),elapsed:1201}),JSON.stringify({...fresh(),seen:{bad:4}})])
  assert(!validStoryRecord(value));

const everything=score.concat(...Object.values(asides));
assert.equal(new Set(everything.map(l=>l.id)).size,everything.length);
for(const l of everything){
  assert(l.seconds>0&&statSync('public'+l.file).size>1024,l.id);
  if(l.actor==='Noah')assert(l.at>810&&l.at<1105.25);
  if(l.text.includes('stairs')||l.text.includes('I didn’t go to bed'))assert(l.at>1140);
}
const beat=id=>score.find(l=>l.id===id);
for(const pair of [['m093','m055'],['first-now','m117']]){
  assert.equal(new Set(pair.map(id=>beat(id).file)).size,1);
}
assert(!score.some(l=>l.text.includes('hour')));
assert(score.reduce((sec,l)=>sec+l.seconds,0)<150);
assert(beat('m161').at<120);
assert(beat('m046').at<effects.find(e=>e[1]==='phone')[0]);
assert(beat('m094').at<beat('m081').at&&beat('m081').at<beat('m056').at);
assert(beat('m134').at+beat('m134').seconds<=beat('m136').at);
assert(beat('m136').at-(beat('m134').at+beat('m134').seconds)<.15);
assert(score.filter(l=>l.beat==='invite').every(l=>l.role==='Message'&&!l.seated));
assert.equal(beat('m009').role,'Driver');
assert.equal(beat('m014').role,'Passenger');
assert(beat('m146').at<beat('m145').at);
assert.equal(score.at(-1).id,'m179');
assert(score.at(-1).at+score.at(-1).seconds<END-35);
for(const [i,l] of score.entries()){
  if(i)assert(score[i-1].at+score[i-1].captionSeconds<=l.at,l.id);
  assert(l.captionSeconds>=l.seconds);
  assert.equal(active(score,l.at+l.seconds*.5).line.id,l.id);
}
const q=fresh();
const road=(at,point,metre,x)=>{
  q.elapsed=at;
  return observe(q,{point,metre,position:{x,z:10},moving:true,where:{}});
};
assert(!road(100,'A',10,0));assert(!road(195,'B',0,15));
assert(!road(232,'A',10,0));assert(!road(259,'B',99,610));
assert(!road(276,'A',590,625));assert.equal(road(288,'A',10,0),'liveback');
const longer=insert(q,score,'liveback');
assert.equal(longer.length,score.length+2);
assert.deepEqual(lines(read(JSON.stringify(q))),longer);
assert.equal(insert(q,longer,'liveback'),longer);
// Each exit is staged on one clock. After the missing door sound, leave
// enough room to read Clara looking away and then finding the driver.
const keys=effects.filter(([,kind,vol])=>kind==='key'&&!vol).map(e=>e[0]);
assert.equal(keys.length,3);
const [first,again,last]=keys;
const exit=at=>effects.filter(([t])=>t>=at&&t<at+18).map(([t,...rest])=>[+(t-at).toFixed(3),...rest]);
assert.deepEqual(exit(first),exit(again));
assert.deepEqual(exit(last),exit(first).slice(0,3));
assert.deepEqual(effects.filter(([t])=>t>=last).map(e=>e[1]),['key','unbuckle','fabric']);
for(const [delta,kind] of [[-2,'inside'],[5.85,'inside'],[8,'outside'],[15,'outside']]){
  const p=sceneAt(first+delta),r=sceneAt(again+delta);
  assert.equal(p.kind,kind);assert.equal(r.kind,kind);
  assert(Math.abs(p.reach-r.reach)<1e-6);
  if(delta<=5.85)assert(Math.abs(sceneAt(last+delta).reach-p.reach)<1e-6);
}
assert.equal(sceneAt(first+15).light,1);
assert.equal(sceneAt(last+8).kind,'facility');
assert.equal(sceneAt(last+8).reach,1);
assert(!sceneAt(first+8).together&&!sceneAt(again+8).together);
assert(!sceneAt(last+7).together&&sceneAt(last+8).together);
assert(!sceneAt(last+18).together);
assert.equal(pose(last+18).look,'down');
assert.equal(sceneAt(last+15).reach,0);
assert.equal(pose(last+6).look,'window');
assert.equal(pose(last+16).look,'down');
assert.equal(pose(last+22).look,'driver');
assert(pose(last+16).liftAge>pose(last+21).liftAge);
assert.equal(sceneAt(DAWN-.01).kind,'facility');assert(sceneAt(DAWN-.01).black>.99);
assert.equal(sceneAt(END),null);
assert.equal(curtain(DAWN),1);
assert.equal(curtain(END),0);
assert.equal(sceneAt(last+24).black,0);
assert.equal(endTitle(DAWN-2),1);
assert.equal(endTitle(DAWN),0);
assert.equal(endTitle(END),0);
for(let t=last;t<=END;t+=.05){
  if(endTitle(t)>0)assert.equal(sceneAt(t).black,1,'the closing title only appears on black');
}
assert.equal(active(score,beat('m117').at+1.15).line.id,'m117');
assert(!pose(beat('m117').at+1.15,beat('m117')).speaking);
assert.equal(observe({...fresh(),elapsed:901},{where:{houseFacing:true},parked:true,portal:'inside'}),undefined);
assert(pane(184)>.6&&pane(192)===0&&weather(209).rain>.9);
for(const t of [beat('first-now').at,beat('m117').at]){
  assert.equal(sceneAt(t).local,54);
  assert(sceneAt(t-.75).shelter>.99&&sceneAt(t+.75).shelter===0);
}
for(const mode of ['parked','other roads','visits','reverse']){
  let s=fresh(),list=score,prior,hidden=0;
  const heard=[];
  for(let i=1;i<=4*END;i++){
    const t=s.elapsed=i/4;
    const m=mode==='reverse'?Math.abs(300-t)*9:t*9;
    const event=observe(s,{point:'ridge',metre:m,position:{x:m,z:18},moving:mode!=='parked',
      where:{houseFacing:mode==='visits'&&t>240&&t<440,inField:mode==='visits'&&t>333&&t<340},
      parked:mode==='parked',west:mode==='visits',portal:mode==='visits'&&t>560&&t<710?'inside':null});
    if(event)list=insert(s,list,event);
    if(i%127===0){s=read(JSON.stringify(s));list=lines(s);}
    const l=active(list,t).line;
    if(l&&prior!==l.id)heard.push(l.id);
    prior=l?.id;
    const shot=sceneAt(t);
    if(shot||curtain(t))hidden+=.25;
    const black=shot?.black??curtain(t);
    assert(black>=0&&black<=1);
  }
  assert.deepEqual(heard,list.map(l=>l.id));
  assert.deepEqual(list.filter(l=>!asides[l.beat]),score);
  if(mode==='other roads')assert.deepEqual(s.seen,{});
  if(mode==='parked')assert.deepEqual(Object.keys(s.seen),['livewait']);
  if(mode==='reverse')assert(s.seen.liveback);
  if(mode==='visits'){
    assert(s.seen.livefield&&s.seen.livehouse&&s.seen.sea&&s.seen.tunnel);
    assert.equal(heard.filter(id=>id==='m147').length,1,'lingering at the house never repeats directions');
  }
  assert(END-hidden>975);
  console.log(mode,heard.length,'cues,',s.roads.length,'stations,',END-hidden,'seconds free');
}
