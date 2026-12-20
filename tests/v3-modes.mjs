import assert from 'node:assert/strict';
import test from 'node:test';
import {createJourneySession,journeyLink} from '../src/narrative/modes.js';
import {narrativeFlags,firstLaunch,INTRO_KEY} from '../src/narrative/flags.js';
import {KNOWLEDGE_KEY,knowledgeKeys} from '../src/narrative/knowledge.js';
import {STORY_KEY,createDirector,readNarrativeState} from '../src/narrative/director.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {driveStartPose,DRIVE_STARTS} from '../src/drive-starts.js';

const memory=()=>{
  const data=new Map();
  return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
};
const session=(store,query='')=>createJourneySession(new URLSearchParams(query),store);
const play=(store,params=new URLSearchParams())=>firstLaunch(narrativeFlags(params),params,store);
const oldSave=()=>{
  const store=memory();
  const d=createDirector({storage:store});
  d.state.elapsed=721;
  d.state.heard.W02=true;
  d.save();
  store.setItem(INTRO_KEY,'seen');
  store.setItem('everwild-night-survey-v1','old survey');
  store.setItem('settings','original');
  return store;
};

test('first visit is read-only until play, existing story and the free survey migrate independently',()=>{
  const s=memory(),j=session(s);
  assert.equal(j.mode,'elsewhere');
  assert(!j.hasJourney);
  createDirector({storage:j.storage}).save();
  assert.equal(s.data.size,0);
  assert(play(j.storage).play);
  j.begin();play(j.storage).finish();
  assert.equal(s.getItem(INTRO_KEY),'seen');
  const legacy=oldSave(),resume=session(legacy);
  assert(resume.hasJourney&&!resume.blocked);
  assert.equal(readNarrativeState(resume.storage).elapsed,721);
  assert.equal(legacy.getItem(KNOWLEDGE_KEY),null);
  assert(!play(resume.storage).play);
});

test('Free Drive and every public location shortcut leave story, hints and positions isolated',()=>{
  const store=oldSave();
  const ids=[STORY_KEY,INTRO_KEY,...knowledgeKeys()];
  for(const key of knowledgeKeys())store.setItem(key,'original '+key);
  const state=ids.map(k=>store.getItem(k));
  for(const query of ['mode=free','route=meridian&mode=elsewhere','destination=keeper_pier','seed=3','mood=meadow','encounter=homecoming','narrative=0']){
    const f=session(store,query);
    assert(f.free);f.begin();
    assert(Object.values(narrativeFlags(new URLSearchParams(query),f.mode)).every(x=>!x));
    for(const key of ids){f.storage.setItem(key,'Free Drive');f.storage.removeItem(key);}
    assert.deepEqual(ids.map(k=>store.getItem(k)),state);
  }
  assert(session(store).free);
  const url=new URL(journeyLink('https://localhost/?encounter=homecoming&stop=1&opening=0&route=keeper&destination=foo&narrative=0&qa=1','elsewhere'));
  assert.deepEqual([...url.searchParams.keys()].sort(),['entry','mode','qa']);
  const resumed=session(store,'mode=elsewhere');
  resumed.begin();
  assert(!session(store).free);
  assert.deepEqual(ids.map(k=>store.getItem(k)),state);
});

test('confirmed restart publishes an empty slot and protects the previous generation and QA',()=>{
  const store=oldSave(),original=store.getItem(STORY_KEY);
  store.setItem(KNOWLEDGE_KEY,'remembered');
  const other=session(store);other.begin();
  const current=session(store);
  assert(current.startOver());
  assert.throws(()=>other.storage.setItem(STORY_KEY,'stale'));
  assert.equal(store.getItem(STORY_KEY),original);
  for(let i=0;i<4;i++){
    const fresh=session(store);
    assert(!fresh.hasJourney);
    assert(play(fresh.storage).play);
    assert(knowledgeKeys().every(k=>fresh.storage.getItem(k)===null));
    fresh.begin();play(fresh.storage).finish();
    fresh.storage.setItem(KNOWLEDGE_KEY,'iteration '+i);
    const qa=session(store,'qa=1');
    assert(!qa.hasJourney);
    qa.begin();qa.storage.setItem(KNOWLEDGE_KEY+'.qa','test');assert(qa.startOver());
    assert.equal(fresh.storage.getItem(KNOWLEDGE_KEY),'iteration '+i);
    assert(fresh.startOver());
  }
  assert.equal(store.getItem('settings'),'original');
  assert.equal(store.getItem('everwild-night-survey-v1'),'old survey');
  assert.equal(store.getItem(KNOWLEDGE_KEY),'remembered');
});

test('unsupported data, storage quota and private windows never silently replace a journey',()=>{
  const store=oldSave();
  store.setItem(STORY_KEY,'{"version":867}');
  const j=session(store);
  assert(j.blocked&&j.hasJourney);
  assert.equal(j.begin(),false);
  createDirector({storage:j.storage}).save();
  assert.equal(store.getItem(STORY_KEY),'{"version":867}');
  assert(session(store,'mode=free').begin());
  store.setItem=()=>{throw Error('full');};
  assert.equal(j.startOver(),false);
  assert(j.blocked,'failed confirmation must not unblock a corrupt save');
  assert.equal(store.getItem(STORY_KEY),'{"version":867}');
  const blocked=session({getItem(){throw Error('disabled');},setItem(){throw Error('disabled');}});
  assert.equal(blocked.error,'unavailable');
  assert(blocked.begin());
  assert(play(blocked.storage).play);
  assert(session(null).begin());
});

test('safe lane checkpoint returns to actual road and direction across mode changes',()=>{
  const atlas=readAtlas(),store=memory();
  const save=(query,i,dir)=>{
    const j=session(store,query),position=driveStartPose(atlas,DRIVE_STARTS[i],dir);
    j.begin();
    j.checkpoint(atlas,position,position.yaw,1,true);
    return position;
  };
  const a=save('mode=elsewhere',0,-1),b=save('mode=free',1,1);
  for(const [mode,position] of [['elsewhere',a],['free',b]]){
    const pose=session(store,'mode='+mode).resume(atlas);
    assert.equal(pose?.roadId,position.roadId);
    assert.equal(pose.direction,position.direction);
    assert(Math.hypot(position.x-pose.x,position.z-pose.z)<20);
  }
  assert.equal(session(store,'route=keeper').resume(atlas),null);
  assert.equal(session(store,'qa&route=keeper').resume(atlas),null);
  store.setItem('elsewhere.position.v1','{"road":"removed","direction":1,"index":10}');
  assert.equal(session(store,'mode=elsewhere').resume(atlas),null);
});
