// A deliberately oversized v1 fixture built from stable IDs and real road
// lengths. This measures save handling, not the pace of a continuous drive.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {createKnowledge,KNOWLEDGE_KEY,knowledgeKeys} from '../src/narrative/knowledge.js';

const county = readAtlas(), world = Object.assign(Object.create(World.prototype),{
  county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64
});
world.authored();
const inland = 'belt-8-3', coast = 'coast-feeder-88', shore = 'belt--24-5';
function store(source) {
  const data = new Map(source), writes = [];
  return {data,writes,getItem:id => data.get(id) ?? null,removeItem:id => data.delete(id),
    setItem(id,value) {
      if (writes.length === this.failAt) throw Error('quota');
      writes.push(id);
      data.set(id,value);
      this.afterWrite?.(id);
    }
  };
}
const open = (storage,story) => createKnowledge({world,storage,story});
const bytes = storage => [...storage.data.values()].reduce((sum,text) => sum+Buffer.byteLength(text),0);
function travel(memory,id,start) {
  memory.interrupt();
  for (let i=start;i<=start+4;i++) {
    const position = roadStation(county,id,i);
    memory.update({position,heading:position.yaw,speed:32,dt:.25});
  }
}
function extend(memory) {
  travel(memory,inland,390);
  travel(memory,coast,428);
  memory.recall('orchard_screen');
}
function snapshot(memory) {
  return {roads:[...memory.roads()],hints:memory.hints(),sound:memory.level('sound')};
}

// Original v1 keys, including a retired ID in the same partition as a
// surviving road. Keep this writer independent of the new commit protocol.
function bucket(id) {
  let hash = 0;
  for (const ch of id) hash = (hash*31+ch.charCodeAt(0)) & 31;
  return hash;
}
const parts = Array.from({length:32},() => []);
const expected = new Map();
for (const road of county.roads.values()) {
  if (road.length<25 || [shore,inland,coast].includes(road.id)) continue;
  const ranges = [[0,9,1],[9,21,.68]];
  expected.set(road.id,ranges);
  parts[bucket(road.id)].push([road.id,ranges]);
  if (expected.size === 8192) break;
}
assert.equal(expected.size,8192);
for (const id of [inland,coast]) parts[bucket(id)].push([id,[[25,44,1],[44,115,.68]]]);
const retired = 'retired-80';
assert.equal(bucket(retired),bucket(inland));
parts[bucket(inland)].push([retired,[[0,45,1]]]);
const header = {version:1,parts:parts.map((_,i) => i),places:[['sound',3],['crescent',2]],
  hints:['keeper_pier','retired-gardens']};
const legacy = new Map([[KNOWLEDGE_KEY,JSON.stringify(header)]]);
for (const [i,roads] of parts.entries())
  legacy.set(KNOWLEDGE_KEY+'.'+i,JSON.stringify({version:1,roads}));
const long = store(legacy);
const start = performance.now(), memory = open(long);
const loadMs = performance.now()-start;
assert.equal(memory.persistenceError,null);
assert.deepEqual(long.writes,[]);
assert.equal(memory.visited('sound'),true);
assert.equal(memory.level('crescent'),2);
assert.deepEqual(memory.localRanges(retired),[]);
assert.equal(memory.hints().length,1);
for (const [id,ranges] of expected) assert.deepEqual(memory.localRanges(id),ranges);
extend(memory);
const saving = performance.now();
assert.equal(memory.save(),true);
const saveMs = performance.now()-saving;
assert.equal(long.writes.length,3);
assert.equal(long.writes.at(-1),KNOWLEDGE_KEY);
assert.equal(long.data.size,33);
assert.ok(long.writes.every(key => knowledgeKeys().includes(key)));
const resumed = open(long);
assert.deepEqual(snapshot(resumed),snapshot(memory));
const after = bytes(long);
const written = long.writes.reduce((n,id) => n+Buffer.byteLength(long.getItem(id)),0);
assert.ok(written<after/8);
console.log({fixtureRoads:expected.size+2,bytes:after,changedBytes:written,
  loadMs:loadMs.toFixed(2),saveMs:saveMs.toFixed(2)});

// Capture every possible tab-close boundary in a batch. A read between
// writes must return either the complete previous map or the new map.
const initial = store(), beginning = open(initial);
travel(beginning,inland,110);
travel(beginning,coast,240);
beginning.recall('keeper_pier');
assert.ok(beginning.save());
const baseline = snapshot(beginning);
const retrySource = store(initial.data), later = open(retrySource);
extend(later);
const final = snapshot(later);
const states = [];
retrySource.afterWrite = () => states.push(new Map(retrySource.data));
assert.ok(later.save());
assert.equal(states.length,3);
for (const [i,data] of states.entries()) {
  const restored = open(store(data));
  assert.equal(restored.persistenceError,null);
  assert.deepEqual(snapshot(restored),i === states.length-1 ? final : baseline);
}
for (let failAt=0;failAt<states.length;failAt++) {
  const limited = store(initial.data), k = open(limited);
  extend(k);
  limited.failAt = failAt;
  assert.equal(k.save(),false);
  assert.equal(k.persistenceError,'write-failed');
  assert.deepEqual(limited.data,initial.data);
  assert.deepEqual(snapshot(open(limited)),baseline);
  delete limited.failAt;
  assert.ok(k.save());
  assert.equal(k.persistenceError,null);
  assert.deepEqual(snapshot(open(limited)),final);
}

// A stale tab cannot write into the bank another tab just published.
const shared = store(initial.data), stale = open(shared), live = open(shared);
extend(live);
assert.ok(live.save());
travel(stale,inland,240);
assert.equal(stale.save(),false);
assert.equal(stale.persistenceError,'changed');
assert.deepEqual(snapshot(open(shared)),final);

// A driver can stay on one long road through several batched saves before
// the next story checkpoint. This changes only a single payload, leaving
// the key list and the story byte-for-byte identical in the other tab.
for (const mixed of [false,true]) {
  const data = store(initial.data), first = open(data), second = open(data);
  const header = data.getItem(KNOWLEDGE_KEY);
  travel(first,inland,350);
  assert.ok(first.save());
  assert.equal(data.writes.length,1);
  assert.equal(data.getItem(KNOWLEDGE_KEY),header);
  const saved = new Map(data.data);
  travel(second,inland,210);
  if (mixed) travel(second,coast,425);
  assert.equal(second.save(),false,'stale edits to a continued stretch must be rejected');
  assert.equal(second.persistenceError,'changed');
  assert.deepEqual(data.data,saved);
  assert.deepEqual(snapshot(open(data)),snapshot(first));
}

// Losing a receiving road must hide its stale hint as well. Test clipping
// old ranges during migration and a second save/reload on the new geometry.
const old = county.roads.get(coast), oldShore = county.roads.get(shore);
try {
  county.roads.delete(shore);
  county.roads.set(coast,{...old,length:72});
  const migrated = store(legacy), compatible = open(migrated);
  assert.equal(compatible.persistenceError,null);
  assert.deepEqual(compatible.hints(),[]);
  assert.equal(compatible.strength(shore,3100),0);
  assert.deepEqual(compatible.localRanges(coast),[[25,44,1],[44,72,.68]]);
  assert.deepEqual(compatible.localRanges(inland),[[25,44,1],[44,115,.68]]);
  assert.equal([...compatible.roads()].length,expected.size+2);
  assert.equal(compatible.recall('keeper_pier'),false);
  travel(compatible,inland,450);
  compatible.recall('reservoir_steps');
  assert.ok(compatible.save());
  assert.deepEqual(snapshot(open(migrated)),snapshot(compatible));
  assert.ok(JSON.parse(migrated.getItem(KNOWLEDGE_KEY)).hints.includes('keeper_pier'));
} finally {
  county.roads.set(coast,old);
  county.roads.set(shore,oldShore);
}

// Reopen during decline and after ignition on the same legacy history.
// The later state can learn more roads but cannot resurrect source detail.
const faded = open(long,{phase:'deterioration',decline:.65,reversed:false});
const rebuilt = open(long,{phase:'continued',decline:0,reversed:true});
assert.equal(faded.hints().length,2);
assert.deepEqual(rebuilt.hints(),[]);
assert.equal(rebuilt.visited('sound'),true);
assert.deepEqual(rebuilt.localRanges(inland),faded.localRanges(inland));
const station = faded.ranges(shore)[0][0]+1;
assert.ok(faded.strength(shore,station)>0 && faded.strength(shore,station)<memory.strength(shore,station));
assert.equal(rebuilt.strength(shore,station),0);
travel(rebuilt,shore,388);
assert.ok(rebuilt.save());
const continued = open(long,{phase:'continued',reversed:true});
assert.equal(continued.strength(shore,roadStation(county,shore,390).s),1);
assert.deepEqual(continued.hints(),[]);
assert.equal(continued.recalled('keeper_pier'),true);
assert.deepEqual(continued.localRanges(inland),faded.localRanges(inland));

// Reject malformed pairs and duplicate slots even when the first two
// fields look valid. Do not modify any byte of an unreadable record.
for (const mutate of [
  value => value.places.push(['crosstown',3,'invalid']),
  value => value.parts.push(value.parts[0]+32),
  value => value.parts.push(64),
  value => value.hints.push('keeper_pier')
]) {
  const bad = store(initial.data), value = JSON.parse(bad.getItem(KNOWLEDGE_KEY));
  mutate(value);
  bad.data.set(KNOWLEDGE_KEY,JSON.stringify(value));
  const k = open(bad);
  assert.equal(k.persistenceError,'corrupt');
  assert.equal(k.save(),false);
  assert.deepEqual(bad.writes,[]);
}
console.log('Passed legacy and changed roads, atomic writes, interrupted reload, stale writer and retained exploration.');
