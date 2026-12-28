import test from 'node:test';
import assert from 'node:assert/strict';
import {createDriveSession} from '../src/narrative/modes.js';
import {firstLaunch,narrativeFlags} from '../src/narrative/flags.js';
import {validStoryRecord} from '../src/narrative/v6-director.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {driveStartPose,DRIVE_STARTS} from '../src/drive-starts.js';

const session=(store,q='')=>createDriveSession(new URLSearchParams(q),store,validStoryRecord);
const prior=[
  ['elsewhere.journey.slot.v6','unknown'],['elsewhere.mode.v1','elsewhere'],
  ['everwild-night-survey-v1','prior survey'],['v6.elsewhere.position.v1','old lane'],
  ['elsewhere.geography.v1','old map'],['elsewhere.free.position.v1','malformed']
];
function memory(){
  const data=new Map(prior);
  return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}

test('one open drive ignores story preferences and leaves old progress intact',()=>{
  for(const q of ['','menu=1','graphics=safe','route=sound','destination=keeper_pier','qa=1&mode=free&entry=drive']){
    const store=memory(),j=session(store,q);
    assert.ok(j.openRoad&&j.free&&!j.hasJourney&&!j.blocked,q);
    const params=new URLSearchParams(q),flags=narrativeFlags(params,j.mode);
    assert.equal(flags.narrative,false);
    assert.equal(firstLaunch(flags,params,store).play,false);
    assert.ok(j.begin());
    assert.ok(j.hasJourney);
    assert.equal(j.startOver(),false);
    assert.deepEqual([...store.data],prior);
  }
});

test('only a valid parked lane enables Continue, addressed and QA drives stay independent',()=>{
  const county=readAtlas(),store=memory(),first=session(store);
  assert.equal(first.resume(county),null);
  assert.equal(first.hasJourney,false);
  const pose=driveStartPose(county,DRIVE_STARTS[0],-1);
  assert.ok(pose);
  first.begin();
  first.checkpoint(county,pose,pose.yaw,0,true);
  const again=session(store);
  const lane=again.resume(county);
  assert.ok(lane&&again.hasJourney);
  assert.equal(lane.roadId,pose.roadId);
  assert.equal(lane.direction,pose.direction);
  assert.ok(Math.hypot(lane.x-pose.x,lane.z-pose.z)<18);
  assert.equal(session(store,'route=crescent').resume(county),null);
  assert.equal(session(store,'qa=1&mode=free&entry=drive').resume(county),null);
  assert.deepEqual([...store.data].slice(0,-1),prior.slice(0,-1));
});

test('old story and QA rehearsal URLs remain opt-in',()=>{
  const store=memory();
  store.setItem('elsewhere.mode.v1','free');
  for(const q of ['mode=elsewhere','story=v7','story=still','preview=opening','qa=1&story=final','qa=1&roadTest=1']){
    const j=session(store,q);
    assert.ok(!j.openRoad&&!j.free,q);
  }
  assert.ok(session(store,'story=still&mode=free').openRoad);
  assert.equal(session(undefined).free,true);
});
