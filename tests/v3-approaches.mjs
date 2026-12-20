// Surveyed lane samples, live director, no render or voice playback.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPlaces} from '../src/narrative/places.js';
import {createDirector} from '../src/narrative/director.js';
import {RESERVOIR_ROAD,roadStation} from '../src/narrative/turnouts.js';
import {onRoad} from './v3-approach-path.mjs';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const survey=createPlaces({world});
const approaches=[
  ...[[88,43,1],[8,38,1],[48,26,1],[68,56,22],[108,41,1],[128,34,1]]
    .map(([id,a,b])=>['coast-feeder-'+id,a,b]),
  ...[[83,11,21],[85,22,52],[102,31,45]].flatMap(([id,a,b])=>{
    const road='greywater-coast/part-'+id+'-1';
    return [[road,a,b],[road,b,a]];
  }),
  ['peninsula-sound',1,24],
];
let opened=0,deferred=0;
for(const [road,a,b] of approaches)for(const speed of [4,8,12,18,23,32]){
  survey.interrupt();
  const cues=[];
  let now=0,glass,entered=false;
  const director=createDirector({flags:{radio:false},sound:{say:l=>cues.push(l.id),cancel(){}},
    onEvent(type,data){
      assert.equal(type,'window');
      assert.equal(data.approach,road);
      assert.equal(data.direction,Math.sign(b-a));
      assert.equal(glass,undefined);
      glass=now;
    }});
  director.state.elapsed=30;
  function step(frame){
    now+=frame.dt;
    const places=survey.update(frame);
    director.update({...frame,places,active:true,input:true});
    return places;
  }
  for(const frame of onRoad(county,road,a,b,speed)){
    if(!entered){
      // Waiting on the hidden side never starts the recording.
      for(let i=0;i<25;i++)step({...frame,dt:.1,speed:0});
      assert.deepEqual(cues,[]);
      entered=true;
    }
    step(frame);
  }
  const label=[road,a,b,speed].join(' ');
  const distance=Math.abs(roadStation(county,road,b).s-roadStation(county,road,a).s);
  if(distance/speed>14.5)assert.ok(cues.length,label);
  if(distance/speed<13)assert.deepEqual(cues,[],label);
  if(cues.length){
    assert.deepEqual(cues,['W01','W02'],label);
    assert.ok(now-glass>=2.87,label+' glass travel '+(now-glass));
    opened++;
  }else{
    assert.equal(glass,undefined);
    deferred++;
  }
  director.dispose();
}
assert.equal(opened+deferred,78);
console.log('Ten approaches, thirteen directions, six steady speeds, stopped starts',{opened,deferred});

// An inland recollection leaves a shorter, silent opportunity at the
// coast. In this direction the saddle fits only the glass at 12 m/s.
{
  const cues=[],events=[];
  const director=createDirector({flags:{radio:false},sound:{say:l=>cues.push(l.id),cancel(){}},
    onEvent(type,data){events.push([type,data.approach]);}});
  director.state.elapsed=14*60;
  function drive(id,a,b){
    survey.interrupt();
    for(const frame of onRoad(county,id,a,b,12))
      director.update({...frame,places:survey.update(frame),active:true,input:true});
  }
  drive(RESERVOIR_ROAD,80,140);
  assert.deepEqual(cues,['W01','W02']);
  assert.deepEqual(events,[]);
  const saddle='greywater-coast/part-83-1';
  director.state.elapsed+=240;
  drive(saddle,11,21);
  assert.deepEqual(events,[['window',saddle]]);
  assert.deepEqual(cues,['W01','W02']);
  director.dispose();
}

// A change of heading cannot create a crossing on either visit.
const at=(index,dir=1,speed=10,extra={})=>{
  const position=roadStation(county,RESERVOIR_ROAD,index,dir,1.7);
  return survey.update({position,heading:position.yaw,speed,dt:.25,...extra});
};
assert.ok(at(149).houseAhead);
assert.ok(!at(149,-1).housePassed);
assert.ok(!at(175).housePassed);
for(const frame of onRoad(county,RESERVOIR_ROAD,175,149,10)){
  const info=survey.update(frame);
  assert.ok(!info.houseAhead&&!info.housePassed);
}
for(const speed of [5,12,22]){
  survey.interrupt();
  for(const frame of onRoad(county,RESERVOIR_ROAD,149,175,speed))survey.update(frame);
  assert.ok(at(175,1,0).housePassed);
  survey.interrupt();
  assert.ok(!at(175).housePassed);
}
for(const reason of [{speed:-4},{grounded:false},{collision:true},{transitioning:true}]){
  for(const frame of onRoad(county,RESERVOIR_ROAD,149,164,10))survey.update(frame);
  at(164,1,10,reason);
  for(const frame of onRoad(county,RESERVOIR_ROAD,164,175,10))
    assert.ok(!survey.update(frame).housePassed);
}
survey.dispose();
console.log('Stillwater station 164 requires a continuous forward crossing.');
