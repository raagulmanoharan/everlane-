import assert from 'node:assert/strict';
import test from 'node:test';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {driveStartPose} from '../src/drive-starts.js';
import {createJourneySession} from '../src/narrative/modes.js';
import {narrativeFlags,firstLaunch,INTRO_KEY} from '../src/narrative/flags.js';
import {STORY_KEY,createDirector,validStoryRecord} from '../src/narrative/v6-director.js';
import {KNOWLEDGE_KEY} from '../src/narrative/knowledge.js';
import {rehearsal} from '../src/narrative/lab.js';
import {V6_START} from '../src/narrative/v6-route.js';
import {bindStoryWeather} from '../src/narrative/v6-weather.js';

const session=(storage,q='')=>createJourneySession(new URLSearchParams(q),storage,validStoryRecord);
const flags=mode=>narrativeFlags(new URLSearchParams(),mode);

test('a new V6 journey retains prior journeys, independent Free Roam position and preferences',()=>{
  const slots=new Map([[INTRO_KEY,'seen'],[STORY_KEY,'previous-story'],[KNOWLEDGE_KEY,'previous-map'],
    ['elsewhere.journey.slot.v1','2'],['settings','still here']]);
  const storage={getItem:key=>slots.get(key)??null,setItem:(k,v)=>slots.set(k,v),removeItem:k=>slots.delete(k)};
  const first=session(storage),launch=firstLaunch(flags(first.mode),new URLSearchParams(),first.storage);
  assert(launch.play&&!first.hasJourney&&first.begin());
  launch.finish();
  const county=readAtlas(),pose=driveStartPose(county,V6_START,-1);
  first.checkpoint(county,pose,pose.yaw,10,true);
  first.storage.setItem(KNOWLEDGE_KEY,'my roads');
  const d=createDirector({storage:first.storage,flags:flags(first.mode)});
  d.openingComplete(45);
  d.save();
  const journal=first.storage.getItem(STORY_KEY);
  assert(validStoryRecord(journal));
  const free=session(storage,'mode=free');
  assert(free.free&&free.begin()&&!flags(free.mode).narrative&&!flags(free.mode).v6);
  assert(!firstLaunch(flags(free.mode),new URLSearchParams('opening=1'),free.storage).play);
  free.storage.setItem(KNOWLEDGE_KEY,'all roads');
  const other=driveStartPose(county,{...V6_START,index:776},-1);
  free.checkpoint(county,other,other.yaw,10,true);
  const freeAddress=session(storage).resume(county);
  assert(Math.abs(freeAddress.index-776)<=1);
  const resumed=session(storage,'mode=elsewhere');
  assert(resumed.begin()&&resumed.hasJourney&&!resumed.blocked);
  assert.equal(resumed.storage.getItem(STORY_KEY),journal);
  assert.equal(resumed.storage.getItem(KNOWLEDGE_KEY),'my roads');
  assert(Math.abs(resumed.resume(county).index-V6_START.index)<=1);
  assert(!firstLaunch(flags(resumed.mode),new URLSearchParams(),resumed.storage).play);
  assert(resumed.startOver());
  assert(!session(storage).hasJourney);
  assert.deepEqual(session(storage,'mode=free').resume(county),freeAddress);
  assert.equal(slots.get('settings'),'still here');
  assert.equal(slots.get(STORY_KEY),'previous-story');
  assert.equal(slots.get(KNOWLEDGE_KEY),'previous-map');
  assert.equal(slots.get('elsewhere.journey.slot.v1'),'2');
});

test('the authored weather clock resumes at the same light and preserves a wet coast',()=>{
  const env={},state={elapsed:0};
  bindStoryWeather(env,state);
  const sample=t=>{state.elapsed=t;const a={};a.day=env.storyClimate(a);return a;};
  const coast=sample(240);
  assert(coast.weatherAmount>.42&&coast.day<7.5);
  const trees=sample(2200);
  assert(trees.weatherAmount<.42&&trees.day>coast.day);
  assert.deepEqual(sample(240),coast);
  const dusk=sample(3000),loss=sample(3400);
  assert(dusk.day>7.75&&loss.mist>dusk.mist&&loss.wind<dusk.wind);
  state.blackout=true;
  assert.deepEqual(sample(3410),sample(0));
  state.blackout=false; state.reversed=true;
  assert.deepEqual(sample(3460),sample(0));
  state.phase='continued';
  assert.deepEqual(sample(3500),{day:undefined});
});

test('developer rehearsal bookmarks use V6 gates, including the two key transitions',()=>{
  const county=readAtlas();
  for(const [alias,id] of Object.entries({window:'window',decline:'loss',disconnect:'disconnection',
    final:'disconnection',reversal:'disconnection',credits:'credits'})){
    const lab=rehearsal(new URLSearchParams({qa:1,story:alias}),{},county);
    const director=createDirector({flags:flags('elsewhere'),qa:true});
    lab.prepare(director.qa);
    const state=director.qa.inspect();
    if(id==='disconnection'){
      assert(!state.reversed&&state.phase===id);
      assert(!director.restart());
    }else if(id==='credits')assert.equal(state.finale.stage,'credits');
    else if(id==='window')assert.equal(state.elapsed,180);
    else assert.equal(state.elapsed,3300);
  }
});
