import {arrivalPlans,arrivalSurface} from '../site-arrivals.js';
import {createReachMemory} from './reach-memory.js';
import {createGeography, independentRoad} from './geography.js';
import {authoredSurfaceCandidates} from '../authored-road-surfaces.js';

export const KNOWLEDGE_KEY = 'elsewhere.geography.v1';
const BUCKETS = 32;
const PREVIEW = .68;
const EMPTY = Object.freeze([]);

// Fixed partition names let Start Over clear the inactive slot even if a
// previous save stopped halfway through. The original slot remains readable.
export function knowledgeKeys(qa = false) {
  const suffix = qa ? '.qa' : '';
  return [KNOWLEDGE_KEY + suffix,
    ...Array.from({length: BUCKETS * 2}, (_, i) => KNOWLEDGE_KEY + '.' + i + suffix)];
}

function partition(id) {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (31 * n + id.charCodeAt(i)) | 0;
  return n & (BUCKETS - 1);
}

// Max-composite two strengths without filling any gap between observations.
// Keep the original list when retracing already familiar ground.
function overlay(ranges, lo, hi, weight) {
  if (!(lo < hi && weight > 0)) return ranges;
  let cursor = lo;
  for (const [a, b, w] of ranges) {
    if (a > cursor) break;
    if (w >= weight && b > cursor) cursor = b;
    if (cursor >= hi) return ranges;
  }
  const out = [];
  function add(a, b, w) {
    if (b <= a) return;
    const last = out.at(-1);
    if (last && last[1] === a && last[2] === w) last[1] = b;
    else out.push([a, b, w]);
  }
  cursor = lo;
  for (const [a, b, w] of ranges) {
    add(cursor, Math.min(hi, a), weight);
    add(a, Math.min(b, lo), w);
    add(Math.max(a, lo), Math.min(b, hi), Math.max(w, weight));
    add(Math.max(a, hi), b, w);
    cursor = Math.max(cursor, b);
  }
  add(cursor, hi, weight);
  return out;
}

// Connections live on the original edges. Query the atlas's spatial index
// only when a preview reaches a node, and require an actual matching node.
// Crossing centre lines, parallel roads and stacked decks don't connect.
function localNetwork(world) {
  const atlas = world.county;
  const {minZ, maxZ} = atlas.manifest.trunk;
  const trunk = {id:'trunk', min:minZ, length:maxZ,
    connections:atlas.trunkNodes.map(n => ({node:n.id, s:n.z}))};
  const extra = new Map([['trunk',trunk]]);
  const aliases = new Map([['highway','trunk']]);
  const portals = new Map();
  for (const site of world.authored().all()) {
    for (const edge of site.journey.edges) {
      const id = site.id + '/' + edge.id;
      extra.set(id,{id, parent:site.id, site, length:edge.length, connections:edge.connections});
      aliases.set(site.id + ':' + edge.id,id);
    }
    const owner = site.receivingRoad?.id || 'trunk';
    for (const j of site.journey.junctions) {
      const road = extra.get(site.id + '/' + j.edge);
      const s = owner === 'trunk' ? j.z : site.journey.world.receivingSample(j.z).s;
      if (!road || !Number.isFinite(s)) continue;
      if (!portals.has(owner)) portals.set(owner,[]);
      portals.get(owner).push({road, s, direction:j.edge === 'main' ? 1 : -1});
    }
  }
  // Survey a turn, never an entire car park behind the hill. Store
  // independent distance along each drive under its own stable key.
  for (const {road,stations,path} of arrivalPlans(world)) {
    extra.set(path.id,path);
    if (!portals.has(road)) portals.set(road,[]);
    portals.get(road).push({road:path,s:stations[0].s,direction:1,span:18},
      {road:path,s:stations.at(-1).s,direction:-1,span:18});
  }
  const canonical = id => aliases.get(id) || id;
  const lookup = id => extra.get(id) || atlas.roads.get(id);

  function locate(position, heading, previous) {
    const {x,y,z} = position;
    const candidates = authoredSurfaceCandidates(world,x,z);
    const entry = arrivalSurface(world,x,z);
    if (entry) candidates.push({id:'arrival:'+entry.arrivalId,s:entry.arc,
      width:entry.width,distance:entry.distance,surfaceY:entry.surfaceY,tx:entry.tx,tz:entry.tz});
    if (atlas.trunkActive(z)) {
      const highway = atlas.trunkAt(z), distance = Math.abs(x-highway.x);
      if (distance <= highway.halfWidth+.43) {
        const slope = (atlas.trunkAt(z+4).x-atlas.trunkAt(z-4).x)/8;
        candidates.push({id:'trunk',s:z,distance,width:highway.halfWidth*2,
          surfaceY:highway.y,tx:slope,tz:1});
      }
    }
    // The collision query favours the closest vertical support. At a
    // fork its shared apron can be supported by a different carriageway.
    // Use actual lateral offset and tangent to choose the travelled line.
    const fx = -Math.sin(heading), fz = -Math.cos(heading);
    let best = Infinity, hit;
    for (const q of candidates) {
      const height = y - q.surfaceY;
      if (height < -.65 || height > 2.2) continue;
      const distance = q.road ? Math.hypot(x-q.x,z-q.z) : q.distance;
      if (distance > q.width*.5+.6) continue;
      const alignment = (fx*q.tx+fz*q.tz)/Math.hypot(q.tx,q.tz);
      if (Math.abs(alignment) < .4) continue;
      const road = lookup(canonical(q.id));
      if (!road || q.s < (road.min ?? 0)-.01 || q.s > road.length+.01) continue;
      const score = distance + (1-Math.abs(alignment))*7 + Math.abs(height-.65)*.4
        - (road === previous?.road ? .35 : 0);
      if (score < best) {
        best = score;
        hit = {road,s:q.s,direction:Math.sign(alignment)};
      }
    }
    return hit;
  }

  const nodes = new Map();
  function junction(road, at, node) {
    if (nodes.has(node)) return nodes.get(node);
    const p = atlas.points, arms = [];
    if (road.site) {
      for (const edge of road.site.journey.edges) {
        const approach = lookup(road.parent + '/' + edge.id);
        for (const c of edge.connections) {
          if (c.node === node) arms.push({road:approach,s:c.s});
        }
      }
    } else {
      const highway = atlas.trunkNodes.find(n => n.id === node);
      if (highway) arms.push({road:trunk,s:highway.z});
      const k = 8 * (road.start + (at > 0 ? road.count-1 : 0));
      const x = highway?.x ?? p[k], z = highway?.z ?? p[k+2];
      for (const {road:r} of atlas.candidates(x,z)) {
        for (const c of r.connections) {
          if (c.node === node) arms.push({road:r,s:c.s});
        }
      }
    }
    if (nodes.size >= 96) nodes.delete(nodes.keys().next().value);
    nodes.set(node,arms);
    return arms;
  }

  function tangent(road, direction, entering) {
    const index = (direction > 0) === entering ? 0 : road.count - 1;
    const k = 8 * (road.start + index);
    return [direction * atlas.points[k+4], direction * atlas.points[k+5]];
  }

  // Follow just the through line. Every other signed entrance receives a
  // short pencil stroke, with no recursion down those branches.
  function preview(hit, remaining, record) {
    let {road, s, direction} = hit;
    for (let step=0; step<16 && remaining>0; step++) {
      const end = direction > 0;
      const to = end ? Math.min(road.length,s+remaining) : Math.max(road.min ?? 0,s-remaining);
      record(road,s,to,PREVIEW);
      const ahead = v => (v-s)*direction >= 0 && (v-to)*direction <= 0;
      const reach = v => Math.min(56,remaining-Math.abs(v-s));
      for (const port of portals.get(road.id) || EMPTY) {
        if (!ahead(port.s)) continue;
        const start = port.direction > 0 ? 0 : port.road.length;
        record(port.road,start,start + port.direction * Math.min(port.span ?? 56,reach(port.s)),PREVIEW);
      }
      let next, best = .45;
      for (const {node,s:at} of road.connections) {
        if (!ahead(at)) continue;
        const terminal = end ? at >= road.length-.01 : at <= (road.min ?? 0)+.01;
        const arms = junction(road,at,node);
        if (terminal && road !== trunk && !road.site) {
          const [tx,tz] = tangent(road,direction,false);
          for (const arm of arms) {
            // A slip curve can share the through line's tangent at the
            // mouth. It remains a side road until the driver takes it.
            if (arm.road === road || arm.road === trunk || arm.road.junction) continue;
            const [dx,dz] = tangent(arm.road,arm.s === 0 ? 1 : -1,true);
            const score = tx*dx+tz*dz + (road.parent === arm.road.parent ? .4 : 0);
            if (score > best) { next = arm; best = score; }
          }
        }
        for (const arm of arms) {
          if (arm.road === road || arm === next) continue;
          const amount = reach(at);
          record(arm.road,arm.s-amount,arm.s+amount,PREVIEW);
        }
      }
      if (!next) break;
      remaining -= Math.abs(to-s);
      road = next.road;
      s = next.s;
      direction = s === 0 ? 1 : -1;
    }
  }
  return {canonical,lookup,locate,preview};
}

// Store compact station runs, never point histories or projected coordinates.
// A saved hint is only a site key. Its approximate geography is reconstructed
// from today's survey independently of the driver's physical knowledge.
function knowledgeStore(storage, qa, network, geography) {
  const [key,...keys] = knowledgeKeys(qa);
  const parts = Array.from({length:BUCKETS},() => new Map());
  const places = new Map(), memories = new Map(), hints = new Set(), dirty = new Set();
  // A partition has two possible keys. The header selects its committed
  // key. Original v1 headers already select the first bank (0 through 31).
  let slots = Array.from({length:BUCKETS}), committed = null;
  // One-road saves keep the header unchanged. Track each payload version
  // independently so a stale tab cannot erase the latest stretch of road.
  const serials = new Float64Array(BUCKETS);
  let error = storage ? null : 'unavailable', changed = false;

  function check(value) {
    if (!value) throw Error('corrupt');
  }
  function read(id) {
    let raw;
    try { raw = storage.getItem(id); }
    catch { throw Error('unavailable'); }
    if (raw == null) return null;
    if (id === key) committed = raw;
    const record = JSON.parse(raw);
    check(Number.isSafeInteger(record?.version));
    if (record.version !== 1) throw Error('unsupported');
    return record;
  }
  function addHint(id) {
    // A site can outlive its receiving road. Keep the association, but
    // don't draw a wash, name or fragment at a retired road station.
    const hint = geography.hint(id);
    const road = hint && network.lookup(hint.road);
    if (!road || !(hint.station >= (road.min ?? 0) && hint.station <= road.length)) return false;
    memories.set(id,hint);
    hints.add(id);
    return true;
  }
  function load() {
    const header = read(key);
    if (!header) return;
    check(Array.isArray(header.places) && Array.isArray(header.hints) && Array.isArray(header.parts));
    for (const pair of header.places) {
      check(Array.isArray(pair) && pair.length === 2);
      const [id,value] = pair;
      check(typeof id === 'string' && id.length && id.length <= 96 &&
        !places.has(id) && [1,2,3].includes(value));
      places.set(id,value);
    }
    // A later county release may retire a site or shorten a road.
    // Validate the stored records independently from today's geometry.
    for (const id of header.hints) {
      check(typeof id === 'string' && id.length && id.length <= 96 && !hints.has(id));
      if (!addHint(id)) hints.add(id);
    }
    for (const slot of header.parts) {
      check(Number.isSafeInteger(slot) && slot >= 0 && slot < keys.length);
      const i = slot % BUCKETS;
      check(slots[i] == null);
      slots[i] = slot;
      const data = read(keys[slot]);
      check(Array.isArray(data?.roads) && data.roads.length);
      const serial = data.serial ?? 0;
      check(Number.isSafeInteger(serial) && serial >= 0 && serial < Number.MAX_SAFE_INTEGER);
      serials[i] = serial;
      const seen=new Set();
      for (const pair of data.roads) {
        check(Array.isArray(pair) && pair.length === 2);
        const [id,ranges] = pair;
        check(typeof id === 'string' && id.length && id.length <= 192 &&
          partition(id) === i && !seen.has(id) && Array.isArray(ranges) && ranges.length);
        seen.add(id);
        const road = network.lookup(id);
        let previous = -Infinity, kept = 0;
        for (const run of ranges) {
          check(Array.isArray(run) && run.length === 3);
          const [a,b,w] = run;
          check(Number.isFinite(a) && Number.isFinite(b) && a >= previous && b > a &&
            (w === 1 || w === PREVIEW));
          previous = b;
          if(!road)continue;
          run[0]=Math.max(road.min??0,a);
          run[1]=Math.min(road.length,b);
          if(run[1]>run[0])ranges[kept++]=run;
        }
        if(kept){
          ranges.length=kept;
          parts[i].set(id,ranges);
        }
      }
    }
  }
  if (storage) {
    try { load(); }
    catch (e) {
      error = ['unsupported','unavailable'].includes(e.message) ? e.message : 'corrupt';
      places.clear();
      memories.clear();
      hints.clear();
      for (const part of parts) part.clear();
    }
  }

  function save() {
    if (error && error !== 'write-failed') return false;
    if (!dirty.size && !changed) return true;
    // A single localStorage write is atomic. For multiple writes stage
    // only dirty partitions, then publish them and the places together.
    // Quota failure or closing the tab leaves the previous map readable.
    const publish = changed || dirty.size > 1;
    const next = publish ? slots.slice() : slots;
    const staged = [];
    try {
      if ((storage.getItem(key) ?? null) !== committed) {
        error = 'changed';
        return false;
      }
      // Preflight every affected key before staging the first change.
      // Current writers put the serial first to avoid reparsing road arrays.
      // Earlier v1 payloads have no serial, so treat them as generation zero.
      for (const i of dirty) {
        if (slots[i] == null) continue;
        const raw = storage.getItem(keys[slots[i]]);
        if (raw?.startsWith('{"serial":'+serials[i]+',')) continue;
        if (raw == null || (JSON.parse(raw).serial ?? 0) !== serials[i]) {
          error = 'changed';
          return false;
        }
      }
      for (const i of dirty) {
        if (publish) next[i] = slots[i] === i ? i+BUCKETS : i;
        storage.setItem(keys[next[i]],JSON.stringify({serial:serials[i]+1,version:1,roads:[...parts[i]]}));
        if (publish) staged.push(keys[next[i]]);
      }
      if (publish) {
        const header = JSON.stringify({version:1,parts:next.filter(Number.isInteger),
          places:[...places],hints:[...hints]});
        storage.setItem(key,header);
        committed = header;
        const previous = slots;
        slots = next;
        // Cleanup is optional. A browser crash here only leaves an
        // unreferenced staging key, reused by the next batch.
        for (const i of dirty) if (previous[i] != null) {
          try { storage.removeItem?.(keys[previous[i]]); } catch {}
        }
      }
      for (const i of dirty) serials[i]++;
      changed = false;
      dirty.clear();
      error = null;
      return true;
    } catch {
      // Free staged space after a quota failure. All changes remain dirty
      // in memory, so a later save can retry the complete batch.
      for (const id of staged) {
        try { storage.removeItem?.(id); } catch {}
      }
      error = 'write-failed';
      return false;
    }
  }
  function put(id,ranges) {
    const i = partition(id);
    if (!parts[i].size) changed = true;
    parts[i].set(id,ranges);
    dirty.add(i);
  }
  return {parts, places, memories, addHint, put, save, touch(){ changed = true; },
    get error(){ return error; }};
}

export function createKnowledge({world,storage,qa=false,story,camera}) {
  const network = localNetwork(world);
  let reach = story?.version === 6 ? createReachMemory(world) : null;
  const geography = createGeography({world,camera});
  const store = knowledgeStore(storage,qa,network,{
    hint:id => reach?.hint(id) ?? geography.hint(id)
  });
  const {parts,places,memories} = store;
  const byRoad = new Map();
  function indexHint(hint) {
    if(!byRoad.has(hint.road))byRoad.set(hint.road,[]);
    byRoad.get(hint.road).push(hint);
  }
  for(const hint of memories.values())indexHint(hint);
  let revision = 0;
  const localRanges = id => parts[partition(id)].get(id) || EMPTY;
  const level = id => places.get(id) || 0;
  const visited = id => level(id) === 3;
  function mark(id,value) {
    if (value <= level(id)) return;
    places.set(id,value);
    store.touch();
    revision++;
  }
  function opacity() {
    if (story?.reversed || story?.phase === 'disconnection') return 0;
    return 1 - Math.min(1,Math.max(0,story?.decline ?? 0));
  }
  function recall(id) {
    if (!opacity() || memories.has(id) || visited(id)) return false;
    if (!store.addHint(id)) return false;
    indexHint(memories.get(id));
    store.touch();
    revision++;
    return true;
  }
  function hints() {
    if (!opacity()) return EMPTY;
    // Road fragments already carry their own wash. Only named districts
    // need a second position for lettering on the large chart.
    return Array.from(memories.values()).filter(p=>!reach||p.label)
      .map(({x,z,label}) => ({x,z,label}));
  }
  function ranges(id) {
    let result = localRanges(id);
    const fade = opacity();
    if (story?.version === 6 && result.length && fade < 1) {
      if (!fade) return result.filter(([, ,weight]) => weight === 1);
      result = result.map(part => part[2] === 1 ? part : [part[0],part[1],part[2]*fade]);
    }
    // A road can be partly driven and partly recalled. Compose only this
    // edge's fragments. The persistent runs still contain physical data only.
    if (fade > 0 && byRoad.has(id)) {
      const r = network.lookup(id);
      for (const {station,span=170} of byRoad.get(id)) {
        result = overlay(result, Math.max(r.min ?? 0,station-span),
          Math.min(r.length,station+span),PREVIEW*fade);
      }
    }
    return result;
  }
  function* roads() {
    for (const part of parts) for (const id of part.keys()) yield [id,ranges(id)];
    if (!opacity()) return;
    const emitted = new Set();
    for (const {road} of memories.values()) {
      if (emitted.has(road) || localRanges(road).length) continue;
      emitted.add(road);
      yield [road,ranges(road)];
    }
  }
  function strength(id,station) {
    let value = 0;
    for (const [a,b,w] of ranges(id)) {
      if (a > station) break;
      if (station <= b) value = Math.max(value,w);
    }
    return value;
  }
  function record(road,from,to,weight) {
    const lo = Math.max(road.min ?? 0,Math.floor(Math.min(from,to)));
    const hi = Math.min(road.length,Math.ceil(Math.max(from,to)));
    const before = localRanges(road.id);
    const after = overlay(before,lo,hi,weight);
    if (before === after) return;
    store.put(road.id,after);
    revision++;
  }

  let sample, lastHit, preview, traversing, lastSpeed = 0, lastX, lastZ;
  let elapsed = 0, saveIn = 12, interrupted = false, first = false, backing = false;
  let idle = 0, facing = 0;
  const look = camera?.quaternion?.clone?.();
  function interrupt() {
    sample = lastHit = preview = traversing = undefined;
    elapsed = lastSpeed = idle = 0;
    first = false;
    interrupted = true;
    geography.interrupt();
  }
  function firstTraversal(id) {
    return first && traversing?.id === network.canonical(id);
  }
  function independent(id) {
    return !backing && !!traversing && traversing.id === network.canonical(id) && independentRoad(traversing);
  }
  function seeRoad(hit,speed,visibility) {
    const {road,s,direction} = hit;
    if (preview?.road === road && preview.direction === direction && Math.abs(s-preview.s) < 18) return;
    preview = hit;
    reach?.approach(hit,recall);
    const metres = 250 + Math.min(250,80+speed*6)*Math.min(1,Math.max(0,visibility));
    network.preview(hit,road.id.startsWith('arrival:') ? 64 : metres,record);
  }
  function drive(hit,distance) {
    const {road,s} = hit;
    if (traversing !== road) {
      first = !localRanges(road.id).some(([, ,w]) => w === 1);
      traversing = road;
    }
    if (lastHit?.road === road) {
      // Adjacent hairpins can belong to a single road. Bridge a station
      // interval only if actual motion accounts for the whole distance.
      if (Math.abs(s-lastHit.s) <= distance*1.5+2) record(road,lastHit.s,s,1);
    } else if (lastHit) {
      for (const a of lastHit.road.connections) {
        const b = road.connections.find(c => c.node === a.node);
        if (!b || Math.abs(a.s-lastHit.s)+Math.abs(b.s-s) > distance*1.5+2) continue;
        record(lastHit.road,lastHit.s,a.s,1);
        record(road,b.s,s,1);
        break;
      }
    }
    record(road,s-.3,s+.3,1);
  }

  // Retain a copied sample because the host mutates the same vehicle vector.
  // Use a time gate at low speed and sweep close-spaced points at high speed,
  // including across short junctions and arrival volumes.
  function update({position,heading,speed=0,weather,dt=0,active=true,grounded=true,
    discontinuous=false,visibility=1}) {
    if (!active || !grounded || discontinuous || dt < 0 || dt > 1 ||
        !position || !Number.isFinite(position.x+position.y+position.z+heading+speed+dt))
      return interrupt();
    const {x,y,z} = position;
    // Verify backing against the displacement, not just the gear. The
    // camera still faces forward, and backing never qualifies for R06.
    const reverse = speed < 0;
    const travel = reverse ? heading+Math.PI : heading;
    speed = Math.abs(speed);
    const mist = weather?.mist ?? 0, rain = weather?.rainIntensity ?? 0;
    visibility = Math.max(0,Math.min(visibility,1-.6*mist-.25*rain));
    if (!sample) {
      sample = {x,y,z};
      lastX = x;
      lastZ = z;
      lastSpeed = speed;
      lastHit = network.locate(position,travel);
      if (lastHit && !interrupted && !reverse) {
        // At launch the road also extends a little behind the parked car.
        // Stop at this edge's boundary and grant no travel credit.
        const {road,s,direction} = lastHit;
        if (speed <= .1) record(road,s,s-direction*90,PREVIEW);
        seeRoad(lastHit,speed,visibility);
      }
      return;
    }
    // The discovery interval can include several stationary frames. Those
    // frames cannot buy distance for a jump on the last frame of the gate.
    const limit = Math.max(speed,lastSpeed)*dt*1.5+2;
    if ((x-lastX)**2+(z-lastZ)**2 > limit*limit) return interrupt();
    lastX = x;
    lastZ = z;
    elapsed += dt;
    if ((saveIn -= dt) <= 0) {
      store.save();
      saveIn = 12;
    }
    const dx = x-sample.x, dz = z-sample.z, dy = y-sample.y;
    const distance = Math.hypot(dx,dz);
    if (distance > Math.max(speed,lastSpeed)*elapsed*1.5+2 || distance > 100 ||
        Math.abs(dy) > distance*.45+2 ||
        distance > .12 && -dx*Math.sin(travel)-dz*Math.cos(travel) < distance*.28)
      return interrupt();
    if (elapsed < .18 && distance < 7) return;
    const moving = speed > .1 && distance > .12;
    if (interrupted && (!moving || distance < .7)) {
      elapsed = Math.min(elapsed,.25);
      return;
    }
    interrupted = false;
    // Stop querying roads and sight lines after the initial settled view.
    // A camera pan can reveal a new landmark while the car stays parked.
    if (moving || Math.abs(facing-heading) > .025 ||
        look && Math.abs(look.dot(camera.quaternion)) < .9999) {
      idle = 0;
      facing = heading;
      look?.copy(camera.quaternion);
    } else if ((idle += elapsed) > .55) {
      elapsed = 0;
      return;
    }
    const count = Math.max(1,Math.ceil(distance/6));
    for (let i=1; i<=count; i++) {
      const p = i === count ? position :
        {x:sample.x+dx*i/count,y:sample.y+dy*i/count,z:sample.z+dz*i/count};
      const hit = moving ? network.locate(p,travel,lastHit) : lastHit;
      if (hit && moving) {
        drive(hit,distance/count);
        backing = reverse;
        if (backing) first = false;
        else seeRoad(hit,speed,visibility);
      } else if (!hit) {
        first = false;
        traversing = undefined;
      }
      lastHit = hit;
      reach?.observe(hit,p,mark,level);
      geography.observe({position:p,heading,speed,weather,dt:elapsed/count,visibility,
        road:hit?.road.id,station:hit?.s,arrivals:!!reach},mark,level);
    }
    if (moving) {
      sample.x = x;
      sample.y = y;
      sample.z = z;
    }
    lastSpeed = speed;
    elapsed = 0;
  }

  return {update, interrupt, save:store.save, recall, level, visited, roads, ranges, localRanges, strength,
    independentRoad, independent, firstTraversal, hints,
    recalled:id => memories.has(id),
    setStory(state){
      if(state?.version===6)reach??=createReachMemory(world);
      story = state;
    },
    // Only queried at a voluntary standstill. The person has to get to
    // the real visitor entrance or turnout, not merely see a road sign.
    atDetour(pos){
      if (reach && pos) return geography.atDetour(pos,visited);
    },
    witness(key,frame){
      if(reach?.witness(story,key,frame,recall))revision++;
    },
    chartPlaces(catalogue){return reach?.chart(story,catalogue,level,opacity()) ??
      catalogue.filter(p=>level(p.id)>=2);},
    get storyMap(){ return story?.version === 6 || story?.version === 7; },
    get previewWeight(){ return PREVIEW; },
    get sourceOpacity(){ return opacity(); },
    get persistenceError(){ return store.error; },
    get revision(){ return revision; }};
}
