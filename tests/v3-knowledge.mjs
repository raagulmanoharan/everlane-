import assert from 'node:assert/strict';
import {Quaternion} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {createKnowledge,KNOWLEDGE_KEY,knowledgeKeys} from '../src/narrative/knowledge.js';

const county = readAtlas();
const world = Object.assign(Object.create(World.prototype),{
  county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64
});
world.authored();
const make = options => createKnowledge({world,...options});
function storageFixture(source) {
  const data = new Map(source), writes = [];
  return {
    data,writes,getItem:key => data.get(key) ?? null,
    setItem(key,value) { writes.push(key); data.set(key,value); }
  };
}
const station = (road,i,d=1) => roadStation(county,road,i,d);
function frame(k,position,options) {
  k.update({position,heading:position.yaw,speed:32,dt:.25,...options});
}
function drive(k,id,start,end,overrides) {
  const dir = Math.sign(end-start);
  for (let i=start; i!==end+dir; i+=dir) frame(k,station(id,i,dir),overrides);
}
function chart(k) {
  return [...k.roads()].sort(([a],[b]) => a.localeCompare(b));
}
function faint(value) {
  assert.ok(value > 0 && value < 1,'context must never be a routable visit');
}
function metres(ranges) {
  return ranges.reduce((total,[a,b]) => total+b-a,0);
}

// A first view has only a local line, even for a 7 km edge. The atlas
// itself must remain usable without a second graph or survey scan.
const distant = 'coast-feeder-88', inland = 'belt-8-3';
const pose = station(inland,390);
const storage = storageFixture();
const graph = county.manifest.graph, originalRoads = county.manifest.roads;
const forbidScan = list => new Proxy(list,{
  get(target,key) {
    if (key === Symbol.iterator || ['map','filter','forEach','find'].includes(key))
      throw Error('whole-survey scan during discovery');
    return target[key];
  }
});
county.manifest.graph = forbidScan(graph);
county.manifest.roads = forbidScan(originalRoads);
const start = make({storage});
assert.equal(chart(start).length,0);
frame(start,pose,{speed:0,dt:0});
assert.equal(chart(start).length,1);
faint(start.strength(inland,pose.s+235));
assert.equal(start.strength(inland,pose.s+505),0);
faint(start.strength(inland,pose.s-85));
assert.equal(start.strength(inland,pose.s-95),0);
const opposite = make();
frame(opposite,station(inland,390,-1),{speed:0,dt:0});
faint(opposite.strength(inland,pose.s+85));
assert.equal(opposite.strength(inland,pose.s+95),0);
assert.equal(opposite.firstTraversal(inland),false);
assert.equal(start.strength(distant,pose.s),0);
assert.equal(storage.writes.length,0);
const stationary = start.revision;
for (let n=0;n<100;n++) frame(start,pose,{speed:0,dt:1/60});
assert.equal(start.revision,stationary);
drive(start,inland,391,415);
assert.equal(start.strength(inland,pose.s+7),1);
assert.equal(start.strength(inland,station(inland,412).s),1);
faint(start.strength(inland,station(inland,423).s));
county.manifest.graph = graph;
county.manifest.roads = originalRoads;

// A gear/motion mismatch, airborne frames, pausing and recovery cannot
// stamp a new location. Backing along a road records only the actual path.
for (const options of [
  {speed:-20},{grounded:false},{active:false},{discontinuous:true}
]) {
  const k = make();
  drive(k,distant,120,126,options);
  assert.deepEqual(chart(k),[]);
}
const backwards = make();
frame(backwards,station(inland,400));
const original = chart(backwards);
for (let n=399;n>370;n--) frame(backwards,station(inland,n));
assert.deepEqual(chart(backwards),original);
const backed = make(), quietRoad = 'regional-161/part-1-1';
for (let i=190;i>=178;i--) frame(backed,station(quietRoad,i),{speed:-32});
assert.equal(backed.strength(quietRoad,station(quietRoad,184).s),1);
assert.equal(backed.strength(quietRoad,station(quietRoad,193).s),0);
assert.equal(backed.strength(quietRoad,station(quietRoad,170).s),0);
assert.equal(backed.firstTraversal(quietRoad),false);
assert.equal(backed.independent(quietRoad),false);
const jump = make();
drive(jump,inland,280,290);
const beforeJump = chart(jump);
const landing = station('peninsula-sound',20);
frame(jump,landing);
for (let i=0;i<6;i++) frame(jump,landing,{speed:0});
assert.deepEqual(chart(jump),beforeJump);
assert.equal(jump.level('sound'),0);
jump.interrupt();
frame(jump,station(inland,530),{speed:0});
assert.deepEqual(chart(jump),beforeJump);
drive(jump,inland,531,535);
assert.equal(jump.strength(inland,station(inland,532).s),1);
assert.equal(jump.strength(inland,station(inland,439).s),0);

// Stationary time in the observation gate must not legitimise an
// implausible one-frame jump when a recovery restores the velocity too.
const spike = make();
frame(spike,pose,{speed:0,dt:0});
frame(spike,pose,{speed:0,dt:.17});
const beforeSpike = chart(spike);
frame(spike,station(inland,392),{speed:90,dt:.02});
assert.deepEqual(chart(spike),beforeSpike);
assert.equal(spike.strength(inland,pose.s+8),spike.previewWeight);

// A fast pass still crosses the small survey arrival region. At ordinary
// pace the same eastbound road progresses through four physical levels.
const scenic = 'peninsula-sound', observed = make();
let views = 0;
const camera = {quaternion:new Quaternion(),getWorldDirection(v){ views++; v.set(0,1,0); }};
const parked = make({camera}), verge = station(scenic,40,-1);
const hold = n => { for(let i=0;i<n;i++) frame(parked,verge,{speed:0,dt:.2}); };
hold(6);
const settled = views;
assert.ok(settled>0);
hold(100);
assert.equal(views,settled);
camera.quaternion.set(0,1,0,0);
hold(1);
assert.ok(views>settled);
for (const [a,b,level] of [[65,52,0],[51,40,1],[39,32,2],[31,24,3]]) {
  drive(observed,scenic,a,b,{speed:20});
  assert.equal(observed.level('sound'),level);
  assert.equal(observed.visited('sound'),level===3);
}
const fast = make();
frame(fast,station(scenic,29,-1),{speed:90});
frame(fast,station(scenic,11,-1),{speed:90,dt:1});
assert.equal(fast.visited('sound'),true);
assert.equal(fast.strength(scenic,station(scenic,20).s),1);

// A continuous road may have several IDs. A side curve gets at most 56m,
// even when it is tangent to that road. The feeder itself remains hidden.
const coast = make();
drive(coast,'greywater-coast/part-88-2',20,2);
faint(coast.strength('greywater-coast/part-87-1',363));
for (const id of ['coast:88/turn-0-2','coast:88/turn-1-2']) {
  const spans = coast.ranges(id);
  assert.ok(metres(spans)>0 && metres(spans)<=57);
  faint(spans[0][2]);
}
assert.deepEqual(coast.ranges(distant),[]);

// Cross the same point on its real upper and lower surfaces. Neither
// height reveals the other road as a through line or as a branch.
const crossing = county.manifest.overpasses[0];
const pair = county.candidates(crossing.x,crossing.z);
assert.equal(pair.length,2);
for (const hit of pair) {
  const k = make(), other = pair.find(p => p!==hit);
  const i = hit.index-hit.road.start;
  drive(k,hit.id,i-3,i+3);
  assert.equal(k.strength(hit.id,hit.s),1);
  assert.equal(k.strength(other.id,other.s),0);
}
const unsupported = make();
frame(unsupported,{...pose,y:pose.y+6});
assert.deepEqual(chart(unsupported),[]);

// Return Crossing passes under the trunk with 9 m of separation. Drive
// both floors in both directions. A crossing produces no branch or pin.
const echo = world.authored().plan('echo_underpass');
const tunnel = echo.journey.underpass, exit = echo.journey.edges.find(e => e.id === 'exit');
const centre = exit.points.findIndex(p => Math.hypot(p.x-tunnel.localX,p.z-tunnel.localZ)<.2);
assert.ok(centre>8);
for (const d of [-1,1]) {
  const below = make(), above = make();
  for (let n=-7;n<=7;n++) {
    const i = centre+n*d, p = exit.points[i], next = exit.points[i+d];
    const yaw = echo.angle+Math.atan2(p.x-next.x,p.z-next.z);
    frame(below,{...sitePoint(echo,p.x,p.z),y:p.y+.55,yaw},{speed:12});
    const z = tunnel.z+n*d*3;
    frame(above,{...county.trunkAt(z),z,yaw:Math.atan2(-d*world.route.derivative(z),-d)},{speed:12});
  }
  assert.equal(below.strength('echo_underpass/exit',exit.points[centre].s),1);
  assert.equal(below.strength('trunk',tunnel.z),0);
  assert.equal(above.strength('trunk',tunnel.z),1);
  assert.equal(above.strength('echo_underpass/exit',exit.points[centre].s),0);
  assert.equal(above.visited(echo.id),false);
}

// Signed trunk stations, same topology test at a real highway interchange.
const trunk = make(), node = county.trunkNodes[1];
for (let z=node.z-80;z<=node.z-40;z+=5) {
  frame(trunk,{...county.trunkAt(z),z,yaw:Math.atan2(-world.route.derivative(z),-1)});
}
assert.equal(trunk.strength('trunk',node.z-50),1);
faint(trunk.strength('trunk',node.z+130));
const ramps = chart(trunk).filter(([id]) => id.startsWith('ramp-'));
assert.ok(ramps.length);
for (const [,r] of ramps) assert.ok(metres(r)<=57);

// A shared apron must not switch the driver to the parallel approach.
// R06 is possible during this first traversal, never on a return or reload.
const personal = 'regional-161/part-1-1', lane = make();
drive(lane,personal,120,200);
assert.equal(lane.firstTraversal(personal),true);
assert.equal(lane.independent(personal),true);
assert.equal(lane.independent('last_mile_overlook/main'),false);
faint(lane.strength('last_mile_overlook/main',2));
assert.equal(lane.visited('last_mile_overlook'),false);
assert.equal(lane.strength(personal,1080),1);
lane.interrupt();
drive(lane,personal,190,160);
assert.equal(lane.firstTraversal(personal),false);
assert.equal(lane.independent(personal),true);

// Recollections are partial overlays. The driver owns both what they
// personally saw ahead and what they later travelled, even in the same run.
const story = {decline:0,reversed:false};
const history = storageFixture(), remembered = make({storage:history,story});
assert.equal(remembered.recall('unknown'),false);
assert.equal(remembered.recall('keeper_pier'),true);
assert.equal(remembered.recall('keeper_pier'),false);
const [region] = remembered.hints(), pier = world.authored().plan('keeper_pier');
assert.ok(Math.hypot(region.x-pier.x,region.z-pier.z)>180);
assert.ok(region.label && !('id' in region));
assert.equal(remembered.level(pier.id),0);
const shore = 'belt--24-5', at = station(shore,388).s;
const strength = remembered.strength(shore,at);
faint(strength);
assert.deepEqual(remembered.localRanges(shore),[]);
story.decline = .6;
assert.ok(remembered.strength(shore,at)>0 && remembered.strength(shore,at)<strength);
drive(remembered,shore,390,380);
assert.equal(remembered.strength(shore,at),1);
const personalRanges = structuredClone(remembered.localRanges(shore));
story.decline = 1;
assert.deepEqual(remembered.ranges(shore),personalRanges);
assert.equal(remembered.hints().length,0);
story.reversed = true;
story.decline = 0;
assert.equal(remembered.sourceOpacity,0);
assert.deepEqual(remembered.ranges(shore),personalRanges);
assert.equal(remembered.recalled(pier.id),true);

// A real surveyed terminal on an engineered approach is a visit. No
// player-facing coordinate from the original hint grants this permission.
const main = pier.journey.edges.find(edge => edge.id === 'main');
remembered.interrupt();
for (let i=main.points.length-30;i<main.points.length;i++) {
  const {x,y,z} = main.points[i], prev = main.points[i-1], dx = x-prev.x, dz = z-prev.z;
  frame(remembered,{x:pier.x+pier.c*x+pier.s*z,z:pier.z-pier.s*x+pier.c*z,y:y+.6,
    yaw:Math.atan2(-pier.c*dx-pier.s*dz,pier.s*dx-pier.c*dz)},{speed:16});
}
assert.equal(remembered.visited(pier.id),true);
assert.equal(remembered.strength('keeper_pier/main',main.length-13),1);
remembered.save();
const resumed = make({storage:history,story});
assert.equal(resumed.persistenceError,null);
assert.deepEqual(chart(resumed),chart(remembered));
assert.equal(resumed.recalled(pier.id),true);
assert.equal(resumed.visited(pier.id),true);
assert.equal(resumed.sourceOpacity,0);

// Saving a continued stretch rewrites only that partition. A reload
// cannot erase personal navigation or requalify a first encounter.
assert.equal(start.save(),true);
const originalKeys = [...storage.data.keys()];
assert.equal(originalKeys.length,2);
assert.ok(originalKeys.includes(KNOWLEDGE_KEY));
assert.ok(originalKeys.every(id => knowledgeKeys().includes(id)));
storage.writes.length = 0;
start.save();
assert.deepEqual(storage.writes,[]);
drive(start,inland,416,424);
start.save();
assert.deepEqual(storage.writes,originalKeys.filter(id => id !== KNOWLEDGE_KEY));
const restored = make({storage});
assert.deepEqual(chart(restored),chart(start));
drive(restored,inland,390,392);
assert.equal(restored.firstTraversal(inland),false);
const beforeQa = new Map(storage.data);
const qa = make({storage,qa:true});
assert.deepEqual(chart(qa),[]);
drive(qa,distant,290,295);
qa.save();
for (const [key,value] of beforeQa) assert.equal(storage.getItem(key),value);
for (const id of storage.data.keys()) {
  if (!beforeQa.has(id)) assert.ok(knowledgeKeys(true).includes(id) && id.endsWith('.qa'));
}
assert.deepEqual(chart(make({storage,qa:true})),chart(qa));
assert.deepEqual(chart(make({storage})),chart(start));

// An unknown future version, bad JSON or a missing run bucket blocks all
// writes for this save slot. Quota failures retain dirty runs for a retry.
const partition = originalKeys.find(id => id !== KNOWLEDGE_KEY);
// A new atlas can retire or shorten roads and hints without invalidating
// everything else, even when those roads share a storage partition.
{
  const migration=storageFixture();
  const original=make({storage:migration});
  drive(original,inland,390,393);
  original.interrupt();
  drive(original,distant,294,303);
  original.save();
  const data=new Map(migration.data);
  const header=JSON.parse(data.get(KNOWLEDGE_KEY));
  header.hints.push('retired-pier');
  data.set(KNOWLEDGE_KEY,JSON.stringify(header));
  const old=county.roads.get(distant);
  county.roads.delete(distant);
  try{
    const compatible=make({storage:storageFixture(data)});
    assert.equal(compatible.persistenceError,null);
    assert.deepEqual(compatible.localRanges(inland),original.localRanges(inland));
    assert.deepEqual(compatible.localRanges(distant),[]);
  }finally{county.roads.set(distant,old);}
  const shortened=station(distant,300).s;
  county.roads.set(distant,{...old,length:shortened});
  try{
    const compatible=make({storage:storageFixture(data)});
    assert.equal(compatible.persistenceError,null);
    assert.equal(compatible.localRanges(distant).at(-1)[1],shortened);
    assert.deepEqual(compatible.localRanges(inland),original.localRanges(inland));
  }finally{county.roads.set(distant,old);}
}
for (const [key,value,reason] of [
  [KNOWLEDGE_KEY,'{"version":99}','unsupported'],
  [KNOWLEDGE_KEY,'{','corrupt'],
  [partition,'{"version":7}','unsupported'],
  [partition,'{"version":1,"roads":[["no-road",[]]]}','corrupt'],
  [partition,null,'corrupt']
]) {
  const bad = storageFixture(beforeQa);
  bad.data.set(key,value);
  const reader = make({storage:bad});
  assert.equal(reader.persistenceError,reason);
  assert.deepEqual(chart(reader),[]);
  drive(reader,distant,333,339);
  assert.equal(reader.save(),false);
  assert.equal(bad.getItem(key),value);
  assert.deepEqual(bad.writes,[]);
}
const denied = make({storage:{getItem(){throw Error('denied');}}});
assert.equal(denied.persistenceError,'unavailable');
assert.equal(denied.save(),false);
const full = storageFixture(), writer = full.setItem;
full.setItem = () => { throw Error('quota'); };
const retry = make({storage:full});
drive(retry,inland,15,20);
assert.equal(retry.save(),false);
assert.equal(retry.persistenceError,'write-failed');
full.setItem = writer;
assert.equal(retry.save(),true);
assert.equal(retry.persistenceError,null);
assert.deepEqual(chart(make({storage:full})),chart(retry));

console.log('Passed geography discovery, topology, physical visits, independent recall and partitioned saves.');
