import assert from 'node:assert/strict';
import test from 'node:test';
import {createJourneySession,journeyLink} from '../src/narrative/modes.js';
import {narrativeFlags,firstLaunch,INTRO_KEY} from '../src/narrative/flags.js';
import {KNOWLEDGE_KEY,knowledgeKeys} from '../src/narrative/knowledge.js';
import {STORY_KEY,createDirector,readNarrativeState} from '../src/narrative/director.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {driveStartPose,DRIVE_STARTS} from '../src/drive-starts.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {worldRoadPoint} from '../src/destination-road-network.js';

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

for(const type of ['photographer','opening'])test(type+' preview leaves the journey, Free Drive bookmark and selected mode alone',()=>{
  const store=oldSave();
  store.setItem('elsewhere.mode.v1','free');
  store.setItem('elsewhere.free.position.v1','previous');
  store.setItem(KNOWLEDGE_KEY,'known lanes');
  const before=[...store.data];
  const q='preview='+type;
  const j=session(store,q);
  assert.equal(j.preview,type);
  assert(!j.free&&!j.hasJourney);
  if(type==='opening'){
    assert(play(j.storage,new URLSearchParams(q)).play);
    assert(!session(store,q+'&intro=0').preview);
    assert(!session(store,q+'&opening=0').preview);
  }
  assert.equal(j.storage.getItem(KNOWLEDGE_KEY),null);
  assert(j.begin());
  const director=createDirector({storage:j.storage});
  director.state.elapsed=130;
  director.save();
  j.storage.setItem(KNOWLEDGE_KEY,'other lanes');
  j.storage.removeItem(INTRO_KEY);
  assert.equal(readNarrativeState(j.storage).elapsed,130);
  assert.deepEqual([...store.data],before);
  assert.equal(readNarrativeState(session(store,'mode=elsewhere').storage).elapsed,721);
  assert(!session(store,q+'&route=greywater').preview);
  assert(!session(store,q+'&mode=free').preview);
  assert(!session(store,q+'&qa=1').preview);
  assert(!new URL(journeyLink('https://localhost/?'+q,'elsewhere')).searchParams.has('preview'));
});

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

test('a menu-only legacy record still launches fresh. A returning driver without an intro flag continues',()=>{
  const store=memory();
  createDirector({storage:store}).save();
  const title=session(store);
  assert(!title.hasJourney&&play(title.storage).play);
  const old=oldSave();old.removeItem(INTRO_KEY);
  const returning=session(old);
  assert(returning.hasJourney&&!play(returning.storage).play);
  assert(play(returning.storage,new URLSearchParams('opening=replay')).play);
  assert.equal(old.getItem(INTRO_KEY),null,'no migration writes on home');
});

test('stale tabs in one generation cannot replace later story or geography, even through restart',()=>{
  const store=oldSave(),stale=session(store),inactive=session(store),current=session(store);
  stale.begin();current.begin();
  const director=createDirector({storage:current.storage});
  director.state.elapsed+=1500;
  director.save();
  current.storage.setItem(KNOWLEDGE_KEY,'new geography');
  assert.throws(()=>stale.storage.setItem(KNOWLEDGE_KEY,'prior geography'));
  assert.equal(stale.error,'changed');
  assert.equal(inactive.begin(),false);
  assert(!stale.startOver());
  assert.equal(store.getItem(KNOWLEDGE_KEY),'new geography');
  assert.equal(readNarrativeState(current.storage).elapsed,2221);
});

test('a transient read failure leaves the session read only and preserves original bytes',()=>{
  const store=oldSave(),snapshot=[...store.data],read=store.getItem;
  store.getItem=k=>{if(k===STORY_KEY)throw Error('blocked');return read(k);};
  const j=session(store);
  store.getItem=read;
  assert.equal(j.error,'unavailable');
  assert(j.begin());
  createDirector({storage:j.storage}).save();
  j.storage.setItem(KNOWLEDGE_KEY,'empty');
  assert(!j.startOver());
  assert.deepEqual([...store.data],snapshot);
});

test('QA storage and route settings cannot leak across a mode transition',()=>{
  const store=oldSave(),snapshot=[...store.data];
  const rehearsal=session(store,'qa=1&story=photographer');
  rehearsal.begin();
  rehearsal.storage.setItem(STORY_KEY,'QA');
  for(const [id,value] of snapshot)assert.equal(store.getItem(id),value);
  assert.equal(store.getItem(STORY_KEY+'.qa'),'QA');
  const link=journeyLink('https://example.test/?mode=free&qa=1&story=final&site=forest&time=night&weather=rain&view=cockpit&route=sound','elsewhere');
  assert.deepEqual([...new URL(link).searchParams.keys()].sort(),['entry','mode','qa']);
});

const atlas=readAtlas();
test('safe lane checkpoint returns to actual road and direction across mode changes',()=>{
  const store=memory();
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

test('both directions on all twelve authored approaches and the north/south trunk restore on the same surface',()=>{
  const world=Object.assign(Object.create(World.prototype),{
    county:atlas,route:createCountyRoute(atlas),seed:atlas.manifest.seedNumber,size:64
  });
  const store=memory(),j=session(store);
  j.begin();
  function check(id,position,heading,direction){
    j.checkpoint(atlas,position,heading,1,true,world);
    const p=session(store).resume(atlas,world);
    assert.equal(p?.roadId,id);
    assert.equal(p.direction,direction);
    assert(Math.cos(p.yaw-heading)>.99);
    assert(Math.hypot(p.x-position.x,p.z-position.z)<1);
    assert(Math.abs(p.y-position.y)<1);
  }
  assert.equal(world.authored().all().length,12);
  for(const d of [1,-1]){
    for(const road of ['mere-city:east:0','dunwich:east:15','coast:88/turn-0-2']){
      const pose=driveStartPose(atlas,{road,index:Math.floor(atlas.roads.get(road).count/2)},d);
      store.setItem('elsewhere.position.v1',JSON.stringify({road,index:pose.index,direction:d}));
      assert.equal(session(store).resume(atlas,world)?.roadId,road,'atlas IDs can contain a colon');
    }
    for(const plan of world.authored().all()){
      const q=sampleJourney(plan,'main',.72);
      const pos=worldRoadPoint(plan,q.x+q.tz*1.4*d,q.z-q.tx*1.4*d);
      check(plan.id+':main',{...pos,y:q.y+.6},plan.angle+Math.atan2(-d*q.tx,-d*q.tz),d);
    }
    for(const z of [800,-5000,-35000,-50000]){
      const lane=atlas.trunkAt(z);
      check('trunk',{x:lane.x+1.8*d,y:lane.y+.65,z},Math.atan2(-d*world.route.derivative(z),-d),d);
    }
  }
  const keep=store.getItem('elsewhere.position.v1');
  const sky=driveStartPose(atlas,DRIVE_STARTS[1]);
  j.checkpoint(atlas,{...sky,y:sky.y+120},sky.yaw,1,true,world);
  const bridge=atlas.manifest.bridges[0],z=(bridge.start+bridge.end)/2;
  j.checkpoint(atlas,{...atlas.trunkAt(z),z},Math.PI,1,true,world);
  assert.equal(store.getItem('elsewhere.position.v1'),keep,'unsupported surface cannot replace a safe lane');
});

test('Free Drive save writes across all atlas roads leave all journey keys intact',()=>{
  const store=oldSave(),story=session(store);
  story.begin();
  for(const k of knowledgeKeys())story.storage.setItem(k,'unchanged');
  const start=driveStartPose(atlas,DRIVE_STARTS[0]);
  story.checkpoint(atlas,start,start.yaw,1,true);
  const protectedKeys=[...store.data].filter(([k])=>k!=='elsewhere.mode.v1');
  const free=session(store,'mode=free');
  free.begin();
  let sampled=0;
  for(const r of atlas.roads.values()){
    const i=8*(r.start+Math.floor((r.count-1)/2)),p=atlas.points;
    free.checkpoint(atlas,{x:p[i],y:p[i+1]+.65,z:p[i+2]},Math.atan2(-p[i+4],-p[i+5]),12);
    sampled++;
  }
  assert.equal(sampled,atlas.roads.size);
  assert(free.resume(atlas));
  const resumed=session(store,'mode=elsewhere');
  assert(resumed.begin());
  assert.equal(resumed.resume(atlas).roadId,start.roadId);
  for(const [k,v] of protectedKeys)assert.equal(store.getItem(k),v);
});
