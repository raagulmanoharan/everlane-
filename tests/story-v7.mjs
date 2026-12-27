import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fresh,read,timeline,validStoryRecord} from '../src/narrative/v7/director.js';
import {priority,score,speakingRider} from '../src/narrative/v7/score.js';
import table from '../src/narrative/v7/dialogue.js';
import {createJourneySession} from '../src/narrative/modes.js';

const script=readFileSync('docs/elsewhere-narrative/v7/SCRIPT.md','utf8');
assert.deepEqual(table.slice(0,-1).map(([,role,,text])=>[role,text]),[...script.matchAll(/^\*\*([A-Z]+)\*\*  (.+)$/gm)].map(m=>m.slice(1)));
assert.equal(table.at(-1)[3],'I want him to know I can see him.');
assert.equal(new Set(table.map(l=>l[0])).size,200);
const all=new Set();
let count=0;
for(const district of ['station','west','port','town','hill',null]){
  for(const [i,memory] of priority.entries()){
    for(const first of ['Arthur','Clara'])for(let pair=0;pair<4;pair++){
      let s=fresh();
      for(const key of priority.slice(i,-1))s.facts[key]={at:80};
      const events=[],trace=e=>events.push(e);
      let clock=timeline(s,trace);
      const screens=i%2===1;
      const boundary=[40,810,1200,1925,2280,2434,2644,2943,3060,3449,3524,3560,3572];
      for(let t=0;t<3600;t+=.5){
        const id=t===809.5&&pair&1?'B1':t===1199.5&&pair&2?'B3':null;
        clock.advance(.5,{district,affinity:first,accept:id,screen:screens&&t===1924.5});
        if(boundary.includes(s.elapsed)){
          s=read(JSON.stringify(s));assert(s,`save at ${t+.5}`);
          clock=timeline(s,trace);
        }
      }
      const lines=score(s),seen=events.filter(x=>x.type==='line');
      assert.equal(s.phase,'continued');
      assert.equal(s.memory,memory);
      assert.equal(s.local,district||'garden');
      assert.equal(s.first,first);
      assert.equal(s.lifts.B1.take,pair&1?'full':'radio');
      assert.equal(s.lifts.B3.take,pair&2?'full':'radio');
      assert.notEqual(s.lifts.B1.who,s.lifts.B3.who);
      assert.equal(s.cinema.take,screens?'field':'radio');
      assert.equal(lines.length,seen.length);
      for(const [j,l] of lines.entries()){
        all.add(l.id);
        assert.equal(seen[j].id,l.id);
        assert(l.seconds>=l.duration);
        assert(l.end<=(lines[j+1]?.at??3600),l.id+' overlaps');
        if(l.at<2940)assert(!/Daniel|Elias/i.test(l.text+' '+l.role));
        if(l.cue==='D4')assert(l.end<=2660);
        if(l.cue==='A0')assert(l.end<=33);
        if(l.cue==='B1'||l.cue==='B3')assert(l.end<=s.lifts[l.cue].at+(l.key.endsWith('full')?109:40),l.id+' late');
      }
      assert.deepEqual(lines.slice(-6).map(l=>l.at),[3456,3470,3504,3548,3555,3569]);
      count++;
    }
  }
}
assert.equal(all.size,200);
const store=new Map([['v6.elsewhere.main-session.v1','prior'],['elsewhere.free.position.v1','road']]);
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const session=()=>createJourneySession(new URLSearchParams('story=v7'),storage,validStoryRecord,true);
const tab=session(),duplicate=session();
assert(tab.begin());assert(duplicate.begin());
tab.storage.setItem('elsewhere.main-session.v1',JSON.stringify(fresh()));
assert(!duplicate.current());assert(tab.startOver());
assert.equal(store.get('v6.elsewhere.main-session.v1'),'prior');
assert.equal(store.get('elsewhere.free.position.v1'),'road');
assert.equal(session().hasJourney,false);
for(const bad of [null,'{}','bad','{"version":6}',JSON.stringify({...fresh(),elapsed:3200})])assert(!validStoryRecord(bad));
console.log(count,'complete alternate hours,',all.size,'performances, 13 resumes per hour, generation isolation passed');

// The tape contains off-screen questions and a third voice. Do not lip-sync
// either of them onto the seated passenger's face, even when no audio loads.
const parts=score({...fresh(),lifts:{
  B1:{at:721,who:'Arthur',take:'full'},B3:{at:1112,who:'Clara',take:'full'}
}});
assert.equal(speakingRider(),null);
for(const line of parts){
  const who=({B1:'Arthur',B3:'Clara',E1:'Elias'})[line.cue];
  assert.equal(speakingRider(line),who&&line.actor===who?who:null,line.id);
}
assert.deepEqual(['Arthur','Clara','Elias'].map(name=>parts.filter(l=>speakingRider(l)===name).length),
  ['Arthur','Clara','Elias'].map((name,i)=>table.filter(([id,,actor])=>id.startsWith(['Arthur-full-','Clara-full-','E1-'][i])&&actor===name).length));

// A 0.54-second question played on the audio clock, but a 2-second
// draw erased the caption. Exercise the actual runtime step filter with
// every lift combination, including deadlines that insert new lines.
for(const first of ['Arthur','Clara'])for(let mask=0;mask<4;mask++){
  const s=fresh(),seen=[],clock=timeline(s,e=>{if(e.type==='line')seen.push(e.id);});
  let i=0;
  while(s.elapsed<3600){
    assert.equal(clock.frameStep(.016),.016);
    const dt=clock.frameStep([2,1.94,.07,1.6,.55][i++%5]);
    assert.ok(dt>0&&dt<=2);
    const t=s.elapsed+dt;
    clock.advance(dt,{affinity:first,district:'west',screen:mask===3,
      accept:mask&1&&t>=721&&t<810?'B1':mask&2&&t>=1111&&t<1200?'B3':null});
    if(s.line)assert.ok(s.offset<=.250001||s.heard[s.line]<s.elapsed-dt+.000001,s.line);
  }
  assert.deepEqual(seen,clock.lines.map(l=>l.id));
  assert.ok(seen.includes('A4-06'));
}
console.log('Eight stalled hours retained all cues with no repeats.');

// At this saved clock on the first real-time parked drive, the next
// checkpoint was 4.4997 s away. "Probably" played between the two draws.
{
  const s=fresh(),clock=timeline(s);
  clock.advance(3146.594);
  const resumed=read(JSON.stringify(s));
  for(const [state,d] of [[s,clock],[resumed,timeline(resumed)]]){
    d.advance(d.frameStep(4.4997));
    assert.equal(state.line,'E1-05');
    assert.ok(state.offset>=0&&state.offset<.25);
    assert.ok(Object.hasOwn(state.heard,'E1-05'));
  }
}
