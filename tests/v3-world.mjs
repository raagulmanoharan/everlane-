// Station samples through the real vehicle camera, survey and memory index.
// This checks which cues are eligible. It cannot verify final GPU visibility.
import assert from 'node:assert/strict';
import {Group, PerspectiveCamera} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {COCKPIT_VIEW,createDrivingCameras} from '../src/cameras.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {siteReceivingRoad} from '../src/site-receiving-road.js';
import {destinations} from '../src/map-destinations.js';
import {createGeography,independentRoad,recallSite} from '../src/narrative/geography.js';
import {createKnowledge} from '../src/narrative/knowledge.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const car=new Group(), camera=new PerspectiveCamera(COCKPIT_VIEW.fov,16/9,.095,48000);
const cameras=createDrivingCameras(camera,world,{});
const geography=createGeography({world,camera}), plans=world.authored().all();
const places=destinations(county,plans), fresh=()=>createKnowledge({world,camera});
assert.equal(plans.length,12);
function sample(position,heading,speed,dt){
  car.position.set(position.x,position.y+.055,position.z);
  car.rotation.y=heading;
  cameras.update(dt,car,car.position,0,COCKPIT_VIEW.pitch,speed);
  return {position:car.position,heading,speed,dt};
}

for(const [cue,id] of [
  ['W02','keeper_pier'],['C01','orchard_screen'],['F03','reservoir_steps'],['T01','departure_court']
]){
  assert.equal(recallSite(cue),id);
  const hint=geography.hint(id),plan=world.authored().plan(id);
  assert.equal(hint.road,plan.receivingRoad.id);
  assert.equal(hint.label,plan.receivingRoad.regionName);
  assert.ok(!hint.label.includes(plan.name));
  assert.ok(Math.hypot(plan.x-hint.x,plan.z-hint.z)>300);
  const q=county.nearest(hint.x,hint.z,{radius:6});
  assert.equal(q.id,hint.road);
  assert.ok(Math.abs(q.s-hint.station)<1);
}
assert.equal(recallSite('R06d'),null);
assert.equal(geography.hint('retired'),null);
assert.ok(!independentRoad('trunk')&&!independentRoad('highway'));
for(const label of ['regional-161','regional-168','detour-1--1']){
  const parts=county.manifest.roads.filter(r=>r.parent===label);
  assert.ok(parts.length&&parts.every(r=>independentRoad(r)));
}

function passBoards(plan,direction){
  const memory=fresh(),r=siteReceivingRoad(world,plan);
  const gate=plan.journey.junctions.find(j=>j.edge==='main');
  const boards=journeyWayfinding(world,plan).filter(s=>s.role==='entrance');
  assert.equal(boards.length,3);
  assert.ok(boards.every(s=>s.faces.every(face=>face.title===plan.name.toUpperCase())));
  for(let d=196;d>=0;d-=4){
    const z=gate.z-direction*d,x=r.roadCenter(z),y=r.roadHeight(z);
    const heading=Math.atan2(x-r.roadCenter(z+direction),-direction);
    memory.update(sample({x,y,z},heading,20,.25));
  }
  assert.equal(memory.level(plan.id),2,plan.id+' sign in direction '+direction);
  assert.equal(memory.visited(plan.id),false);
}

// Keep the named board inside the old heading cone, then change only the
// view bounds, visibility, speed or terrain between that face and the eye.
function boardLimits(plan){
  const road=siteReceivingRoad(world,plan);
  const board=journeyWayfinding(world,plan).find(s=>s.role==='entrance'&&s.id.endsWith(':120'));
  const z=board.z+27,x=road.roadCenter(z),y=road.roadHeight(z);
  const heading=Math.atan2(x-board.x,z-board.z);
  const frame={position:{x,y,z},heading,speed:12,road:plan.receivingRoad.id};
  const probe=new PerspectiveCamera(COCKPIT_VIEW.fov,16/9,.095,48000);
  probe.position.set(x,y+1.25,z);
  probe.rotation.y=heading+.52;
  const sight=createGeography({world,camera:probe});
  function reads(view,patch={}){
    let named=false;
    view.observe({...frame,...patch},(id,level)=>{if(id===plan.id&&level===2)named=true;});
    return named;
  }
  assert.ok(reads(sight),plan.id+' legible in a wide view');
  assert.ok(!reads(sight,{speed:35}));
  assert.ok(!reads(sight,{visibility:0}));
  probe.aspect=9/20;
  probe.updateProjectionMatrix();
  assert.ok(!reads(sight),plan.id+' outside the narrow view');
  probe.rotation.y=heading;
  assert.ok(reads(sight),plan.id+' back in view');
  const ridge=Object.create(world);
  ridge.groundHeightAt=(u,v)=>Math.abs(v-(board.z+13.5))<3?y+10:world.groundHeightAt(u,v);
  assert.ok(!reads(createGeography({world:ridge,camera:probe})),plan.id+' behind a rise');
}
boardLimits(world.authored().plan('departure_court'));

function approach(plan,id,speed,weather){
  const memory=fresh(),edge=plan.journey.edges.find(e=>e.id===id);
  const dir=id==='main'?1:-1, n=Math.ceil(edge.length/(speed*.2)), dt=edge.length/speed/n;
  const observed=[];
  cameras.reset();
  for(let i=0;i<=n;i++){
    const q=sampleJourney(plan,id,dir===1?i/n:1-i/n);
    const point={...sitePoint(plan,q.x,q.z),y:q.y};
    const frame=sample(point,plan.angle+Math.atan2(-q.tx*dir,-q.tz*dir),speed,dt);
    memory.update({...frame,weather});
    const level=memory.level(plan.id);
    if(level>0&&level!==observed.at(-1)?.level)observed.push({level,metres:Math.round(i*edge.length/n)});
  }
  assert.ok(memory.visited(plan.id),plan.id+'/'+id+' '+JSON.stringify(observed));
  assert.ok(places.every(p=>p.id===plan.id||!memory.level(p.id)));
  return observed;
}

const matrix=[];
for(const plan of plans){
  const own=['last_mile_overlook','echo_underpass','relay_garden'].includes(plan.id);
  for(const edge of plan.journey.edges){
    assert.equal(independentRoad(plan.id+':'+edge.id),own);
    assert.equal(independentRoad(plan.id+'/'+edge.id),own);
  }
  passBoards(plan,-1);
  passBoards(plan,1);
  const main=approach(plan,'main',13);
  const back=approach(plan,'exit',17);
  // Rain and mist can shorten the glimpse. An early arrival on the
  // site itself still counts from either direction.
  const wet={daylight:.08,rainIntensity:.9,mist:.9};
  approach(plan,'exit',10,wet);
  approach(plan,'main',18,wet);
  matrix.push([plan.id,...[main,back].map(records=>records.map(e=>e.level+'@'+e.metres).join(' '))]);
}
console.table(matrix);
for(const id of ['keeper_pier','north_observatory','orchard_screen','relay_garden','winter_conservatory']){
  const row=matrix.find(r=>r[0]===id);
  assert.match(row[1],/^1@/,id+' has a visible approach before arrival');
}

// Arrival heights and exact edge membership matter even when x,z coincide.
for(const p of places.filter(p=>p.site)){
  const mark=(_,level)=>assert.ok(level<2,'wrong elevation or road identified '+p.id);
  geography.observe({position:{...p,y:p.y+24},road:p.id+'/main',heading:0},mark);
  geography.observe({position:p,road:'unrelated',heading:0},mark);
}
for(const p of places.filter(p=>!p.site)){
  const q=county.nearest(p.x,p.z,{radius:6});
  const data={position:{...p,y:q.surfaceY},heading:0,speed:15};
  let id;
  geography.observe({...data,road:'other'},()=>assert.fail('wrong road'));
  geography.observe({...data,road:q.edge},(name,level)=>{if(level===3)id=name;});
  assert.equal(id,p.id);
}
console.log('Twelve surveyed sites, both access directions, both board faces, six scenic addresses and four regional memories verified.');
