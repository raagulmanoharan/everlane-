// Focused save and order probes. Seed only the history preceding each case,
// then use the public scheduler, real survey and actual memory implementation.
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {createPlaces} from '../src/narrative/places.js';
import {createDirector,readNarrativeState,sourceStage,STORY_KEY,validStoryRecord} from '../src/narrative/director.js';
import {createKnowledge} from '../src/narrative/knowledge.js';
import {createVariants} from '../src/narrative/variants.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const places=createPlaces({world,flags:{passenger:false}});
const key=STORY_KEY+'.qa';
const quiet={radio:false,memory:false};
{
  const old={...readNarrativeState(),elapsed:365,quietUntil:500,offerAt:360};
  delete old.reversed;
  const raw=JSON.stringify(old);
  assert.ok(validStoryRecord(raw));
  const legacy=readNarrativeState({getItem:()=>raw});
  assert.equal(legacy.reversed,false);
  assert.equal(legacy.elapsed,365);
  assert.equal(legacy.quietUntil,500);
  for(const broken of [{phase:'continued'},{phase:'reversal',reversed:true,reversedAt:401},
    {phase:'deterioration',declineAt:300,duration:0},{reversed:null},{offerAt:-5},{decline:1.1}])
    assert.equal(validStoryRecord(JSON.stringify({...old,...broken})),false);
}
function visit(seed={},flags={},data=new Map(),passenger){
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  if(!data.has(key))storage.setItem(key,JSON.stringify({...readNarrativeState(),...seed}));
  const knowledge=createKnowledge({world,storage,qa:true});
  const cues=[],sound={say:line=>cues.push(line.id),cancel(){},setSignal(v){this.signal=v;}};
  const director=createDirector({knowledge,sound,storage,qa:true,flags,passenger});
  const frame={active:true,grounded:true,input:true,speed:12,dt:.25,
    position:{x:0,y:0,z:0},heading:0,places:{road:'trunk',direction:1}};
  function tick(seconds,changes={}){
    Object.assign(frame,changes);
    for(let i=0;i<seconds*4;i++)director.update(frame);
  }
  return {storage,knowledge,director,cues,tick,state:director.state,frame,data,sound};
}

function enter(memory,id){
  memory.interrupt();
  const plan=world.authored().plan(id),edge=plan.journey.edges.find(e=>e.id==='main');
  for(let n=60;n>=0;n-=2){
    const q=sampleJourney(plan,'main',1-n/edge.length);
    memory.update({dt:.2,speed:10,heading:plan.angle+Math.atan2(-q.tx,-q.tz),
      position:{...sitePoint(plan,q.x,q.z),y:q.y+.055}});
  }
  assert.ok(memory.visited(id),id);
}

const coast={places:{road:'coast-feeder-88',direction:-1,seaApproach:'coast-feeder-88'}};
{
  const a=visit({elapsed:40});
  a.tick(7,coast);
  assert.equal(a.state.line,'W02');
  assert.equal(a.knowledge.recalled('keeper_pier'),false);
  a.director.interrupt();a.director.save();
  const b=visit({}, {}, a.data);
  assert.equal(b.knowledge.hints().length,0);
  b.tick(6,coast);
  assert.deepEqual(b.cues,['W02']);
  assert.ok(b.knowledge.recalled('keeper_pier'));
  assert.equal(b.knowledge.level('keeper_pier'),0);
  // Simulate migration before the independent memory file has ever saved.
  b.director.save();
  const old=visit({}, {}, b.data);
  assert.equal(old.knowledge.hints().length,1);
  assert.equal(old.knowledge.visited('keeper_pier'),false);
  assert.ok([...old.knowledge.roads()].every(([,runs])=>runs.every(([lo,hi,w])=>hi-lo<=340.01&&w<1)));
}
{
  const a=visit({elapsed:40});
  enter(a.knowledge,'keeper_pier');
  const revision=a.knowledge.revision;
  a.tick(16,coast);
  assert.deepEqual(a.cues,['W01','W02']);
  assert.equal(a.knowledge.revision,revision);
  assert.deepEqual(a.knowledge.hints(),[]);
  a.director.save();a.knowledge.save();
  const back=visit({}, {}, a.data);
  assert.ok(back.knowledge.visited('keeper_pier'));
  assert.equal(back.knowledge.hints().length,0);
}
{
  const a=visit({elapsed:1800,heard:{R02:true,R03:true}},quiet);
  enter(a.knowledge,'orchard_screen');
  // A known map label alone cannot start the bakery conversation.
  a.tick(10,{places:{cinema:true}});
  assert.deepEqual(a.cues,[]);
  a.tick(1,{places:{}});
  a.tick(7,{places:{cinema:true}});
  assert.deepEqual(a.cues,['C01']);
  assert.ok(!a.state.variants.bakery&&!a.knowledge.recalled('orchard_screen'));
  a.tick(1,{places:{}});
  assert.ok(a.state.variants.bakery);
  a.tick(244,{places:{cinema:true,screenFacing:true}});
  assert.equal(a.state.variants.projection,false);
  a.state.evidence.observed=true;
  a.tick(1000);
  assert.equal(a.state.variants.projection,true);
}
{
  // An initial direct trip to North Meridian carries no evidence of the experiment.
  const a=visit({elapsed:580});
  enter(a.knowledge,'north_observatory');
  const plan=world.authored().plan('north_observatory');
  const eye=sitePoint(plan,-3,-84),target=sitePoint(plan,0,-64);
  const park={dt:.25,speed:0,wetness:.85,position:{...eye,y:plan.y+.055},
    heading:Math.atan2(eye.x-target.x,eye.z-target.z)};
  park.places=places.update(park);
  assert.ok(park.places.summit&&park.places.dome);
  const scene=new Scene(),variants=createVariants({world,scene,places,sound:a.sound,knowledge:a.knowledge});
  a.tick(15,{places:{...park.places,dome:false}});
  a.tick(8,park);
  variants.update(park,a.state);
  assert.equal(a.sound.signal,0);
  assert.equal(a.state.variants.amber,false);
  assert.deepEqual(a.cues,[]);
  assert.equal(sourceStage(a.state),0);
  Object.assign(a.state,{elapsed:31*60,heard:{R01:true,R02:true,window:true}});
  a.tick(1);
  variants.update(park,a.state);
  assert.ok(a.sound.signal>0&&a.sound.signal<1);
  assert.ok(!a.state.variants.amber);
  Object.assign(a.state,{elapsed:52*60,evidence:{relationship:true,observed:true}});
  a.tick(1);
  variants.update(park,a.state);
  assert.ok(a.state.variants.amber);
  assert.equal(a.sound.signal,1);
  variants.dispose();
  assert.equal(scene.children.length,0);
}

const informed={elapsed:81*60,heard:{window:true,R01:true,R02:true,R03:true,R04:true,R05:true},
  evidence:{familiar:true,relationship:true,observed:true}};
const quarry='detour-1--1';
function travel(a,road,seconds){
  a.knowledge.interrupt();
  for(let i=0;i<4*seconds;i++){
    const p=roadStation(county,road,10+i);
    const frame={dt:.25,position:p,heading:p.yaw,speed:36};
    a.knowledge.update(frame);
    frame.places=places.update(frame);
    a.tick(.25,frame);
  }
}
{
  const a=visit(informed);
  travel(a,'regional-148',32);
  assert.deepEqual(a.cues,[]);
  travel(a,quarry,14);
  assert.equal(a.cues.at(-1),'R06a');
  a.director.save();a.knowledge.save();
  const b=visit({}, {}, a.data);
  b.tick(20);
  assert.equal(b.state.sequence,null);
  assert.ok(!b.state.heard.R06);
  assert.deepEqual(b.cues,[]);
  // A map-only preview, an old road re-entered after loading, and actually
  // traversing the other side of the county are distinct situations.
  const c=visit(informed);
  travel(c,quarry,2);
  c.knowledge.save();
  c.data.delete(key);
  const d=visit(informed,{},c.data);
  travel(d,quarry,35);
  assert.ok(!d.knowledge.firstTraversal(quarry)&&!d.state.heard.R06);
  assert.deepEqual(d.cues,[]);
}

// A fresh road can become stale while the observation is being spoken.
// Keep the director stricter than the map's 180 ms sensor cadence.
for(const interruption of ['reverse','turn','relocate']){
  const a=visit(informed);
  travel(a,quarry,14);
  assert.deepEqual(a.cues,['R06a']);
  const here=a.frame.places;
  if(interruption==='reverse')a.tick(.25,{speed:-1});
  if(interruption==='turn')a.tick(.25,{places:{...here,direction:-here.direction}});
  if(interruption==='relocate'){
    // Re-establish forward motion on the SAME edge before the director
    // observes the new pose. A matching road ID alone cannot rescue R06.
    a.knowledge.interrupt();
    for(const index of [110,111]){
      const p=roadStation(county,quarry,index);
      a.knowledge.update({position:p,heading:p.yaw,speed:36,dt:.25});
    }
    assert.ok(a.knowledge.independent(quarry)&&!a.knowledge.firstTraversal(quarry));
    a.tick(.25);
  }
  assert.equal(a.state.sequence,null,interruption);
  a.tick(18);
  assert.deepEqual(a.cues,['R06a']);
  assert.ok(!a.state.heard.R06);
}

{
  // A real early traversal must outlive eviction from the story's recent
  // road summary. Supply intervening scheduler samples, then resume later.
  const a=visit({elapsed:36*60},quiet);
  travel(a,quarry,8);
  assert.ok(a.knowledge.firstTraversal(quarry));
  for(const road of [...county.roads.keys()].filter(id=>id!==quarry).slice(0,36))
    a.tick(14,{places:{road,direction:1}});
  assert.equal(a.state.memories.roads.length,32);
  assert.ok(!a.state.memories.roads.some(r=>r.road===quarry));
  Object.assign(a.state,informed);
  a.director.save();a.knowledge.save();
  const b=visit({}, {}, a.data);
  travel(b,quarry,26);
  assert.ok(!b.knowledge.firstTraversal(quarry));
  assert.deepEqual(b.cues,[]);
  // A genuine change of direction can still supply the alternative route
  // to independence with neither a lift nor an observatory visit.
  for(let i=113;i>=45;i--){
    const p=roadStation(county,quarry,i,-1);
    const f={position:p,heading:p.yaw,speed:36,dt:.25};
    b.knowledge.update(f);
    b.tick(.25,{...f,places:places.update(f)});
  }
  assert.deepEqual(b.cues,['R07a','R07b','R07c']);
  assert.ok(b.state.evidence.independent&&!b.state.heard.R06);
}

{
  // The actual Downs approach can admit the last hitchhiker only after
  // both a live observation and the late-ride opportunity.
  const survey=createPlaces({world}),bay=survey.site('downs');
  for(const [minutes,observed,expected] of [[69,true,false],[75,false,false],[75,true,true]]){
    const actor={update(f){this.offer=f.offer;return {phase:f.offer?'waiting':'idle'};}};
    const a=visit({elapsed:minutes*60,offers:{photographer:1},evidence:{observed}},quiet,new Map(),actor);
    for(let i=52;i>=30;i--){
      const p=roadStation(county,bay.road,bay.index-i*bay.direction,bay.direction,1.8);
      const frame={position:p,heading:p.yaw,dt:.25,speed:36};
      a.tick(.25,{...frame,places:survey.update(frame)});
    }
    assert.equal(a.frame.places.site?.id,bay.id);
    assert.equal(actor.offer?.id,expected?'hitchhiker':undefined);
  }
  survey.dispose();
}
console.log('Independent-road interruptions, early traversal after eviction, alternate R07 and Downs eligibility passed.');

{
  const a=visit({elapsed:91*60,heard:{...informed.heard,R06:true},
    evidence:{...informed.evidence,explored:true,attachment:true}});
  enter(a.knowledge,'orchard_screen');
  a.knowledge.recall('keeper_pier');
  a.tick(3);
  assert.equal(a.state.phase,'deterioration');
  a.tick(a.state.duration*.5);
  assert.ok(a.knowledge.sourceOpacity>.48&&a.knowledge.sourceOpacity<.51);
  a.tick(a.state.duration*.5+80);
  assert.equal(a.state.phase,'disconnection');
  assert.ok(a.knowledge.visited('orchard_screen')&&a.knowledge.recalled('keeper_pier'));
  assert.equal(a.knowledge.sourceOpacity,0);
  assert.deepEqual(a.knowledge.hints(),[]);
  assert.ok(a.director.restart());
  a.tick(360,{places:{summit:true,dome:true,signal:1}});
  a.director.save();a.knowledge.save();
  // A stale pending radio phrase from an older session cannot revive the receiver.
  const saved=JSON.parse(a.data.get(key));
  saved.sequence={key:'R07',index:1,wait:2};
  a.data.set(key,JSON.stringify(saved));
  const b=visit({}, {}, a.data);
  b.tick(360);
  assert.deepEqual(b.cues,[]);
  assert.ok(b.state.reversed&&b.knowledge.visited('orchard_screen'));
  assert.equal(b.knowledge.sourceOpacity,0);
  enter(b.knowledge,'north_observatory');
  assert.equal(sourceStage(b.state),0);
  b.director.qa.reset();
  assert.equal(b.knowledge.sourceOpacity,1);
}
places.dispose();
console.log('Interrupted and prior visits, independent roads, early summit, fading, reconstruction and radio silence passed.');
