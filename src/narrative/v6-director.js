import {CREDIT_SECONDS} from './ending.js';
import {EVENTS, SCENES} from './v6-sequence.js';
import {LINES, isPassengerLine} from './v6-lines.js';

// The journey session gives V6 its own generation. Preserve both the older
// narrative slot and the county's independent Free Roam checkpoint.
export const STORY_KEY = 'elsewhere.main-session.v1';
const phases = new Set(['coast','photographer','memories','stranger','observation','reveal',
  'loss','disconnection','reversal','continued']);
const validTime = n => Number.isFinite(n) && n >= 0;
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const scene = id => Object.hasOwn(SCENES, id) ? SCENES[id] : null;
const compactSite = ({id,x,y,z,heading,road,direction,stop,retreat}) =>
  ({id,x,y,z,heading,road,direction,stop,retreat});
const validSite = site => typeof site?.id === 'string' && [site.x,site.y,site.z,site.heading].every(Number.isFinite);
const fresh = () => ({
  version:6, elapsed:0, distance:0, drivingSeconds:0, started:false, phase:'coast',
  room:0, blackout:false, finale:null, quietUntil:0, decline:0, reversed:false, completed:{}, heard:{}, effects:{},
  memories:{window:null, roads:[]}, variants:{house:false}, offers:{}, rides:{},
  ride:null, waiting:null, bypassed:{}, sequence:null, line:null, echoAt:null
});

function recordDeparture(s, id, outcome) {
  const at = s.ride?.departed ?? s.elapsed;
  if (outcome === 'done') {
    s.rides[id] = at;
    if (id === 'photographer' && s.effects.shutter != null) s.echoAt = at + 120;
  }
  s.completed[id] = outcome;
  s.ride = s.waiting = null;
  s.quietUntil = Math.max(s.quietUntil,at+75);
}

// A stale or damaged window address must not reset the story or create an
// impossible return condition. The host falls back to its surveyed coast.
function usableWindow(first, validate) {
  if (!record(first) || typeof first.coast !== 'string' || !first.coast ||
      !validTime(first.at) || ![1,-1].includes(first.direction)) return null;
  const {approach,entry=approach,coast,direction} = first;
  function valid(a) {
    if (!a || typeof a.road !== 'string' || !a.road || a.direction !== direction ||
        !Number.isSafeInteger(a.index) || a.index < 1 || !a.position ||
        ![a.position.x,a.position.y,a.position.z,a.heading].every(Number.isFinite) ||
        a.hidden != null && !validTime(a.hidden)) return false;
    return !validate || validate(a,coast);
  }
  try {
    if (!valid(approach) || !valid(entry) ||
        entry.road === approach.road && (approach.index-entry.index)*direction < 0 ||
        entry.hidden != null && approach.hidden != null && entry.hidden+12 < approach.hidden) return null;
  } catch { return null; }
  return first;
}

function parse(raw) {
  if (typeof raw !== 'string' || raw.length > 65536) return null;
  try {
    const s = JSON.parse(raw);
    if (s?.version !== 6 || typeof s.started !== 'boolean' || typeof s.reversed !== 'boolean' ||
      ![s.elapsed,s.distance,s.drivingSeconds,s.quietUntil,s.decline].every(validTime) || s.decline > 1 ||
      ![s.completed,s.heard,s.effects,s.memories,s.variants,s.offers,s.rides].every(record) ||
      !Array.isArray(s.memories.roads) || s.memories.roads.length > 32 ||
      s.memories.roads.some(id => typeof id !== 'string') ||
      (s.echoAt !== null && !validTime(s.echoAt))) return null;
    s.memories.window = usableWindow(s.memories.window);
    if (!record(s.memories.impressions)) delete s.memories.impressions;
    s.blackout ??= false;
    s.room ??= 0;
    if (!phases.has(s.phase) || !validTime(s.room) || s.room > 1 || typeof s.blackout !== 'boolean' ||
        (s.phase === 'disconnection' && (!validTime(s.fadeAt) || s.fadeAt > s.elapsed || s.sequence)) ||
        (s.lossStart != null && (!validTime(s.lossStart) || s.lossStart > s.elapsed)) ||
        (s.destinationDrive != null && (!validTime(s.destinationDrive) || s.destinationDrive > s.drivingSeconds)) ||
        s.reversed !== (s.phase === 'reversal' || s.phase === 'continued') ||
        !!s.finale !== (s.phase === 'reversal') ||
        (s.blackout && (s.phase !== 'disconnection' || s.ride || s.waiting)) ||
        (s.reversed && (!validTime(s.reversedAt) || s.reversedAt > s.elapsed || s.blackout ||
         s.ride || s.waiting || s.room || s.sequence)) ||
        (s.finale && (!['return','pane','credits'].includes(s.finale.stage) ||
         s.finale.stage === 'credits' && !validTime(s.finale.paneAge) ||
         !validTime(s.finale.age) || !validTime(s.finale.drive)))) return null;
    if (s.phase === 'disconnection') s.started = true;
    s.bypassed ??= {};
    if (!record(s.bypassed) || Object.entries(s.bypassed).some(([key,sites]) =>
        !scene(key)?.rider || !Array.isArray(sites) || sites.length > 3 || sites.some(id=>typeof id !== 'string'))) return null;
    const passenger = s.ride || s.waiting;
    if ((s.ride && s.waiting) || (passenger && (!scene(passenger.id)?.rider || !validSite(passenger.site)))) return null;
    const q = s.sequence;
    if (q && (!Number.isInteger(q.index) || !scene(q.key)?.beats[q.index] || !validTime(q.wait) ||
        (scene(q.key).rider && q.key !== passenger?.id))) return null;
    // During a cut the actor is already gone a moment before the camera
    // releases. Loading that checkpoint should honour the empty seat.
    if (s.ride?.departed != null) {
      if (!s.ride.exit || q || !validTime(s.ride.departed) || s.ride.departed > s.elapsed) return null;
      recordDeparture(s,s.ride.id,'done');
    }
    // Commit speech at the end of the phrase. A partial take resumes from
    // the start of its sentence, without replaying any earlier effects.
    s.line = null;
    return s;
  } catch { return null; }
}
export function validStoryRecord(raw) { return !!parse(raw); }
export function readNarrativeState(storage, qa = false) {
  try { return parse(storage?.getItem(STORY_KEY + (qa ? '.qa' : ''))) || fresh(); }
  catch { return fresh(); }
}

// The map owns the complete driven segment journal. Keep only a bounded
// recent-road summary here for pacing and lightweight checkpoint inspection.
function rememberRoad(state, road) {
  const roads = state.memories.roads;
  if (!road || roads.at(-1) === road) return;
  if (roads.length === 32) roads.shift();
  roads.push(road);
  state.memories.roadSince = state.elapsed;
}

export function createDirector({flags={}, sound, passenger, storage, knowledge, validateApproach,
    previewOffer=null, qa=false, onEvent=()=>{}}={}) {
  const enabled = flags.narrative !== false;
  const riders = enabled && flags.passenger !== false && !!passenger;
  const key = STORY_KEY + (qa ? '.qa' : '');
  const state = enabled ? readNarrativeState(storage, qa) : fresh();
  state.memories.window = usableWindow(state.memories.window,validateApproach);
  const suspended = !enabled || (!riders && (state.ride || state.waiting)) ||
    (flags.memory === false && state.sequence?.key === 'window');
  // Restored invitations were already seen. Preload before driving and
  // bypass the first-load braking buffer, preserving all safe stop checks.
  const restored = state.ride ? {...state.ride,resume:true} : state.waiting ? {...state.waiting,force:true} : null;
  let offer = riders ? restored || previewOffer : null;
  let lastFrame, status='idle', poll=0, idle=0, moving=false, safe=false, stopped=0;
  let rate=1, prepared, preparedAt=0, remaining=0, warm=null, lastSave=state.elapsed;
  let next=1, braking=0, rolling=0, roomLevel=0, resumeFinal=!!state.finale;
  let resumePane = !state.reversed && !!state.memories.window;
  if (enabled) knowledge?.setStory(state);

  function save() {
    if (suspended || !storage) return;
    try {
      storage.setItem(key,JSON.stringify(state));
      lastSave = state.elapsed;
    } catch { /* The session records a quota failure. Keep playing in memory. */ }
  }
  function openingComplete(seconds=45) {
    if (suspended || state.completed.opening || state.started) return;
    state.elapsed = Math.max(0,Math.min(45,Number(seconds)||0));
    state.completed.opening = state.elapsed < 44.9 ? 'skipped' : 'done';
    save();
  }
  function cancel() {
    if (state.line) sound?.cancel?.();
    remaining = 0;
    state.line = null;
  }
  function prepare(id) {
    if (prepared === id) return;
    prepared = id;
    preparedAt = state.elapsed;
    sound?.prepare?.(LINES[id]);
  }
  function prepareSpeech(beats, index) {
    // A shutter or page turn can sit between two lines. Keep the next
    // actual recording warm across it, including after a resumed checkpoint.
    while (beats[index]?.effect) index++;
    prepare(beats[index]?.id);
  }
  function interrupt() {
    cancel();
    prepare();
    moving = safe = false;
    stopped = braking = rolling = 0;
    if (roomLevel) sound?.room?.(0);
    roomLevel = 0;
  }
  function room(level) {
    state.room = level;
    if (roomLevel === level) return;
    roomLevel = level;
    sound?.room?.(level,true);
  }
  function quiet(seconds=75) {
    state.quietUntil = Math.max(state.quietUntil,state.elapsed+seconds);
  }
  function begin(id, p={}, forced=false) {
    state.sequence = {key:id,index:0,wait:0,forced};
    if (id === 'window') {
      state.sequence.coast = p.seaApproach;
      state.sequence.entry = p.approach;
    }
    if (id === 'reveal') {
      room(.82);
      sound?.foley?.('record',.46);
      state.effects.transport = state.elapsed;
    }
    if (id === 'loss') {
      state.lossStart = state.elapsed;
      room(.38);
    }
    if (id === 'familiarity') Object.assign(state.sequence, {
      bend:p.bendAhead, road:p.road, direction:p.direction
    });
    if (id === 'house') state.sequence.road = p.road;
    prepareSpeech(SCENES[id].beats,0);
    save();
  }
  function lower(frame, entry) {
    const p = frame.places;
    if (!p?.seaApproach || !p.seaCanOpen || !moving || !safe) return false;
    const data = {approach:p.approach, coast:p.seaApproach, road:p.road, direction:p.direction,
      physical:true, final:false, entry:entry || p.approach, at:state.elapsed};
    if (onEvent('window',data) === false) return false;
    state.memories.window = data;
    knowledge?.witness?.('window',frame);
    state.completed.window = 'done';
    state.windowPending = false;
    quiet();
    save();
    return true;
  }
  function finish(frame, success=true) {
    const {key:name,entry,forced,left} = state.sequence;
    state.sequence = null;
    prepare();
    if (success) {
      state.heard[name] = true;
      if (!forced && ['house','meridian','photographer','stranger','destination'].includes(name))
        knowledge?.witness?.(name,frame);
    }
    if (name === 'window') {
      // A turn, acceleration or a reload may have invalidated the approach.
      // Keep the regulator armed instead of playing the ocean inland.
      if (!success || left || !lower(frame,entry)) state.windowPending = true;
    } else if (state.ride?.id === name) {
      state.ride.exit = true;
    } else state.completed[name] = success ? 'done' : 'missed';
    if (name === 'destination') state.destinationDrive = state.drivingSeconds;
    if (name === 'loss' || name === 'reveal') room(0);
    quiet(name === 'loss' ? 6 : name === 'house' || name === 'meridian' ? 60 : 75);
    save();
  }
  function advanceBeat(frame) {
    const q = state.sequence;
    q.wait = 0;
    if (++q.index === SCENES[q.key].beats.length) return finish(frame);
    save();
  }
  function dialogue(frame, seconds) {
    const q = state.sequence;
    if (!q) return;
    const p = frame.places || {};
    // Let the prediction finish even if the driver turns off mid-sentence.
    // A fleeting glimpse before the question is due isn't a confirmation.
    if (q.key === 'familiarity' && q.index <= 1 && !q.forced &&
        (frame.speed < -.35 || (q.road && p.road && p.road !== q.road) ||
         (q.direction && p.direction && p.direction !== q.direction))) q.left = true;
    // Only the first line places June here. Once spoken, finish her memory
    // even if the player turns inland. Retire the original lane immediately,
    // including a turn during a line, so the pane waits for a fresh survey.
    if (q.key === 'window' && !q.forced &&
        (!p.seaApproach || p.seaApproach !== q.coast || frame.speed < 0 ||
          (q.entry?.direction && p.direction !== q.entry.direction))) {
      if (!q.index && !state.line) return finish(frame,false);
      q.left = true;
    }
    if (state.line) {
      remaining -= seconds;
      if (remaining > 1e-6) return;
      if (state.line === 'stop01' && !q.forced && stopped) {
        const detour=knowledge?.atDetour?.(frame.position);
        if (detour) state.memories.stopPlace=detour;
        else knowledge?.witness?.('stop',frame);
      }
      if (state.line === 'reveal14') room(0);
      if (state.line === 'loss05') room(.92);
      cancel();
      advanceBeat(frame);
      return;
    }
    if (!safe || SCENES[q.key].rider && status !== 'riding' && status !== 'entry') return;
    if (!q.forced && q.key === 'stop' && q.index < 3 && !stopped) return finish(frame,false);
    if (!q.forced && q.key === 'house' && q.index < 3 && (p.road !== q.road || frame.speed < 0 || p.direction === -1))
      return finish(frame,false);
    const beats = SCENES[q.key].beats;
    const beat = beats[q.index];
    prepareSpeech(beats,q.index);
    if (beat.gate === 'drive' && !moving || beat.gate === 'seated' && status !== 'riding') return;
    q.wait += seconds;
    if (beat.gate === 'depart' && !q.forced) {
      if (q.wait > 12) return finish(frame);
      if (!moving) return;
    }
    if (beat.gate === 'bend' && !q.forced) {
      if (q.wait > 24 || q.left || (p.bendAhead && p.bendAhead !== q.bend)) return finish(frame,false);
      if (!moving || p.bendVisible !== q.bend) return;
    }
    if (q.wait + 1e-6 < beat.wait) return;
    if (beat.effect) {
      sound?.foley?.(beat.effect);
      state.effects[beat.track || beat.effect] = state.elapsed;
      return advanceBeat(frame);
    }
    // Keep the car and the gate checks live while a cold take loads.
    // Respect short sightlines and the hidden coast's regulator margin.
    // Count existing preparation time, but give an interrupted phrase
    // a fresh deadline on resume. The audio clock itself can be frozen.
    const budget = q.key === 'window' ? .6 : SCENES[q.key].essential ? 1.5 : .4;
    const line = LINES[beat.id];
    if (state.elapsed - preparedAt + 1e-6 < budget && sound?.preparing?.(line)) return;
    // The first reply stops the room, not the car. It comes back with
    // the question, five seconds later. Keep this transition resumable.
    if (beat.id === 'reveal15') room(.58);
    // The place is the bend seen through the glass, or the new road
    // under the wheels when he asks. Both can be gone by the last word.
    if (!q.forced && (beat.id==='familiarity02'||beat.id==='road01'))
      knowledge?.witness?.(q.key,frame);
    state.line = beat.id;
    remaining = line.seconds;
    sound?.say?.(line,'dialogue',0,{preparedOnly:true,interview:state.elapsed / SCENES.reveal.start});
    prepared = undefined;
    prepareSpeech(beats,q.index+1);
  }
  function invite(id, site, force=false, resume=false) {
    if (!riders || !validSite(site)) return false;
    offer = {id, site, force, resume};
    return true;
  }
  function leave(id, outcome) {
    if (state.sequence?.key === id) { cancel(); state.sequence = null; }
    recordDeparture(state,id,outcome);
    offer = null;
    prepare();
    save();
  }
  function updatePassenger(frame) {
    if (!riders) return;
    frame.offer = offer;
    frame.exit = !!state.ride?.exit && !state.sequence && state.phase !== 'disconnection';
    frame.expired = !!offer && !(qa && offer.force) && state.elapsed >= SCENES[offer.id].end;
    frame.pageAge = state.effects.page == null ? -1 : state.elapsed - state.effects.page;
    frame.shutterAge = state.effects.shutter == null ? -1 : state.elapsed - state.effects.shutter;
    frame.passengerLine = state.line;
    frame.speaking = !!state.line && isPassengerLine(LINES[state.line]);
    frame.smile = state.line === 'photographer05' || state.line === 'photographer06' ? 1 : 0;
    frame.look = state.line === 'photographer10' || state.line === 'stranger14' ? 'driver' :
      state.line==='photographer03' ? 'light' :
      state.line==='stranger03' ? 'across' :
      frame.smile || state.line==='stranger05'||state.line==='photographer08'||
      state.line==='photographer09'||state.line==='photographer11'||state.line==='photographer12'
        ? 'down' : 'window';
    const actor = passenger.update(frame) || passenger.status;
    status = actor?.phase || 'idle';
    if (!offer) return;
    const {id,site} = offer;
    if (status === 'exiting' && actor.exitStyle === 'cut' && state.ride?.exit && state.ride.departed == null) {
      state.ride.departed = state.elapsed;
      save();
    }
    if (status === 'departed') return leave(id,state.ride?'done':'missed');
    if (status === 'missed' || status === 'unavailable') {
      // A late asset can arrive inside the braking buffer. No one stood
      // on the shoulder, so the player hasn't declined an invitation.
      // Retire it for a full frame before inviting at a different bay.
      if (!offer.force && !frame.expired && !state.waiting && !state.ride && state.offers[id] == null) {
        const skipped = state.bypassed[id] ??= [];
        if (skipped.length < 3) {
          skipped.push(site.id);
          warm = offer = null;
          save();
          return;
        }
      }
      return leave(id,status);
    }
    if (!state.waiting && !state.ride && (status === 'waiting' || status === 'entry')) {
      state.waiting = {id,site:compactSite(site)};
      state.offers[id] = state.elapsed;
      prepare(SCENES[id].beats[0].id);
      save();
    }
    if (status === 'entry' && id === 'photographer' && !state.sequence) begin(id);
    if (status === 'riding' && !state.ride) {
      if (id === 'stranger' && state.echoAt != null) {
        state.echoAt = null;
        state.completed.echo = 'cancelled';
      }
      state.ride = {id,site:compactSite(site),exit:false};
      state.waiting = null;
      if (!state.sequence) begin(id);
      save();
    }
  }
  function updateHouse(p) {
    if (flags.variants === false || !p || state.variants.house) return;
    if (!state.variants.housePassed && p.housePassed && (state.sequence?.key === 'house' || state.heard.house)) {
      state.variants.housePassed = true;
      save();
    }
    // The survey proves a continuous crossing. The scenery host must also
    // verify the mesh is out of sight before it applies this variation.
    if (state.variants.housePassed && state.heard.house && p.houseNear === false && !p.houseFacing) {
      state.variants.house = true;
      save();
    }
  }
  // Real landmarks can pass the windscreen well before the nominal minute
  // at 60 km/h. A stop at the screen also counts, even after a slower climb.
  // A missed invitation leaves room for the engine exchange on the coast.
  function localScene(frame,p,now){
    // Once his last line has finished a visible passenger can stay silent
    // while the memories play. Never invite another person into that seat.
    if (state.reversed || (offer && !state.ride?.exit)) return;
    if (moving && p.coastalDrive && state.completed.photographer==='missed' &&
        !state.completed.driver && now>=780 && now<975 && frame.engineOn) return 'driver';
    let name;
    if (moving && p.inTown && p.houseAhead && !state.heard.cinema) name='house';
    else if ((moving || p.viewingBay) && p.inField) name='cinema';
    else if (moving && p.meridianApproach) name='meridian';
    if (!name || state.completed[name] && state.completed[name]!=='expired') return;
    const [lo,hi]=SCENES[name].arrival;
    if (now>=lo && now<hi) return name;
  }
  function schedule(frame) {
    if (state.sequence || !safe || state.reversed) return;
    const p = frame.places || {}, now = state.elapsed;
    // A chase view can keep a quiet passenger visible indefinitely. Never
    // force a disappearance and never hold up the interview for an exit.
    if (offer && (!state.ride?.exit || status !== 'riding')) return;
    // A late stop can put the echo beyond minute 47. Protect the minute
    // of driving after “Nowhere” and the silence from the interview on.
    if (!offer && state.echoAt != null && now >= state.echoAt && !state.heard.reveal &&
        state.lossStart == null && (state.destinationDrive == null ||
        state.drivingSeconds - state.destinationDrive >= 60)) {
      sound?.foley?.('shutter');
      state.effects.echo = now;
      state.completed.echo = 'done';
      state.echoAt = null;
      quiet(60);
      save();
      return;
    }
    if (now < state.quietUntil) return;
    const voluntary = braking > 0 && rolling > 0 && stopped >= 4;
    // Give the player's own detour a part in the interview. Keep a
    // single copy of each exchange, its silence and its normal fallback.
    if (voluntary && !offer && !state.ride && !p.viewingBay) {
      const listening=now>=1200 && now<SCENES.driver.start && !state.completed.driver && frame.engineOn;
      const observed=now>=2160 && now<SCENES.stop.start && !state.completed.stop &&
        !state.completed.road && !state.completed.meridian;
      if ((listening||observed) && knowledge?.atDetour?.(frame.position)) {
        if (observed) state.completed.road='missed';
        return begin(observed?'stop':'driver',p);
      }
    }
    const local=localScene(frame,p,now);
    if (local) {
      // Never let an earlier, still pending scene catch up out of sequence.
      if (local==='cinema') state.completed.house??='expired';
      // If we saw the lab on an early climb, later independent driving
      // can still prompt the interview. No need to repeat the lab.
      delete state.completed[local];
      return begin(local,p);
    }
    if (!moving && !voluntary && now < SCENES.disconnection.start) return;
    if (!offer && moving && flags.memory !== false && !state.completed.window &&
        now >= SCENES.window.start && state.drivingSeconds >= 120 &&
        now < SCENES.reveal.start && !state.heard.reveal && p.seaApproach &&
        (state.destinationDrive == null || state.drivingSeconds - state.destinationDrive >= 60)) {
      // A detour can put the first real coastal bend just past minute 47.
      // Keep the uninterrupted drive after “Nowhere”. The normal quiet
      // interval also protects the window before the interview resumes.
      if (state.heard.window && p.seaCanOpen) return lower(frame);
      if (!state.heard.window && p.seaCanStart) return begin('window',p);
    }
    // Deferred essentials and the shutter don't block later opportunities.
    while (next < EVENTS.length) {
      const event = EVENTS[next];
      if (state.completed[event.id] || event.id === 'echo' || event.id === state.ride?.id) { next++; continue; }
      if (event.rider && riders && warm !== event.id && status === 'idle' &&
          now >= event.start-30 && now < event.end &&
          (p.upcomingBay === event.id || now < event.start && p[event.gate])) {
        warm = event.id;
        if (passenger.preload) void passenger.preload(event.id);
        else if (event.id === 'photographer') void passenger.preloadPhotographer?.();
      }
      if (now < event.start) return;
      if (now >= event.end && !event.essential) {
        if (event.id === 'window') state.windowPending = true;
        else state.completed[event.id] = 'expired';
        next++; save(); continue;
      }
      if (event.id === 'disconnection') {
        if (flags.ending !== false) disconnect();
        return;
      }
      if (event.id === 'road' && voluntary) {
        state.completed.road = 'missed';
        next++;
        continue;
      }
      if (event.id === 'stop') {
        if (voluntary) begin(event.id,p);
        return;
      }
      if (!moving || event.id === 'window') return;
      if (event.essential) {
        if (flags.ending === false || !event.beats.length) return;
        if (event.id === 'reveal' && state.drivingSeconds - (state.destinationDrive ?? 0) < 60) return;
        return begin(event.id,p);
      }
      if (event.rider && riders && status === 'idle' && p[event.gate] &&
          !state.bypassed[event.id]?.includes(p[event.gate].id)) invite(event.id,p[event.gate]);
      else if (event.id === 'familiarity' && p.bendAhead ||
               event.id === 'house' && p.houseAhead ||
               event.id === 'cinema' && p.cinema && p.screenFacing ||
               event.id === 'driver' && frame.engineOn ||
               event.id === 'road' && p.road && state.memories.roadSince >= event.start && knowledge?.firstTraversal?.(p.road) ||
               event.id === 'meridian' && (p.meridianApproach || p.summit)) begin(event.id,p);
      return;
    }
  }
  function disconnect() {
    state.phase = 'disconnection';
    state.started = true;
    state.blackout = false;
    state.decline = 1;
    state.fadeAt = state.elapsed;
    room(0);
    save();
  }
  // Called by the presentation host only after full opacity. A passenger
  // still in view stays there right up to the last visible frame.
  function blackout() {
    if (suspended || state.phase !== 'disconnection') return null;
    if (!state.blackout) {
      state.memories.window = usableWindow(state.memories.window,validateApproach);
      if (state.ride) recordDeparture(state,state.ride.id,'done');
      state.waiting = null;
      offer = null;
      passenger?.reset();
      status = 'idle';
      if (state.echoAt != null) state.completed.echo = 'cancelled';
      state.echoAt = null;
      state.blackout = true;
      state.completed.disconnection = 'done';
      save();
    }
    const first = state.memories.window;
    return first?.entry || first?.approach || null;
  }
  // Ignition is player input. A clock, page reload or window cannot do this.
  function restart() {
    if (suspended || !state.blackout || state.phase !== 'disconnection') return false;
    state.blackout = false;
    state.reversed = true;
    state.reversedAt = state.elapsed;
    state.phase = 'reversal';
    state.finale = {stage:'return',age:0,drive:0};
    resumeFinal = false;
    idle = stopped = braking = rolling = 0;
    onEvent('restart');
    save();
    return true;
  }
  function titles() {
    const f = state.finale;
    f.stage = 'credits';
    f.paneAge = f.age;
    f.age = 0;
    onEvent('credits',{offset:0});
    save();
  }
  function afterIgnition(frame,seconds) {
    const f = state.finale;
    if (!f) return;
    if (resumeFinal) {
      resumeFinal = false;
      if (f.stage === 'pane') onEvent('window',{physical:true,final:true,offset:f.age});
      if (f.stage === 'credits') onEvent('credits',{offset:f.age,paneOffset:f.paneAge+f.age});
    }
    f.age += seconds;
    state.decline = Math.max(0,1-(state.elapsed-state.reversedAt)/5);
    if (f.stage === 'return') {
      if (!safe || !moving) return;
      const p=frame.places, first=state.memories.window;
      // A short saddle can run out before the island finishes fading in.
      // Keep the full glass movement on the hidden side, even on older
      // saves with only a station index. The fade keeps its own clock.
      const urgent = first && p?.seaCanOpen && Number.isFinite(p.seaHidden) && p.seaHidden <= 4.25*frame.speed;
      if (f.age < 5 && !urgent) return;
      if (flags.memory !== false) {
        if (!p?.seaCanOpen || !p.seaApproach) return;
        if (first && (p.seaApproach !== first.coast || p.direction !== first.direction)) return;
        const target = first?.approach;
        if (target && !urgent) {
          // Remaining distance is continuous across atlas edge boundaries.
          // Reuse the first position unless a faster approach needs headroom
          // for the glass to lower before the coast comes into view.
          if (Number.isFinite(target.hidden) && Number.isFinite(p.seaHidden)) {
            if (p.seaHidden > target.hidden+3) return;
          } else if (!p.approach || p.approach.road !== target.road ||
              (p.approach.index-target.index)*target.direction < -3) return;
        }
        if (onEvent('window',{physical:true,final:true,approach:p.approach,at:state.elapsed}) === false) return;
      }
      state.completed.final = flags.memory === false ? 'disabled' : 'done';
      f.stage = 'pane';
      f.age = 0;
      save();
    } else if (f.stage === 'pane') {
      if (moving) f.drive += seconds;
      if (f.drive >= 30) titles();
    } else if (f.stage === 'credits' && f.age >= CREDIT_SECONDS) {
      state.finale = null;
      state.phase = 'continued';
      state.completed.credits = 'done';
      save();
    }
  }
  function phase() {
    const now = state.elapsed;
    if (state.lossStart != null) {
      state.phase = 'loss';
      state.decline = Math.min(1,(now-state.lossStart)/(SCENES.disconnection.start-SCENES.loss.start));
    } else if (now >= SCENES.reveal.start) state.phase = 'reveal';
    else if (now >= SCENES.road.start) state.phase = 'observation';
    else if (now >= SCENES.stranger.start) state.phase = 'stranger';
    else if (now >= SCENES.house.start) state.phase = 'memories';
    else if (now >= SCENES.photographer.start) state.phase = 'photographer';
  }
  function update(frame) {
    if (suspended) return state;
    lastFrame = frame;
    if (frame.active === false || frame.paused || frame.hidden || frame.loading) {
      interrupt();
      return state;
    }
    const dt = Math.min(.25,Math.max(0,frame.dt||0));
    if (!dt) return state;
    const raw = frame.elapsed > 0 && frame.elapsed <= 1 ? frame.elapsed : dt;
    const speed = Math.abs(frame.speed||0);
    if (!state.started && frame.engineOn === false) return state;
    if (!state.started) {
      openingComplete(0);
      state.started = true;
    }
    if (state.phase === 'disconnection') {
      if (!state.blackout) updatePassenger(frame);
      state.elapsed = Math.min(state.elapsed+raw,state.fadeAt+12);
      return state;
    }
    const live = !frame.unsafe && !frame.collision && frame.grounded !== false;
    safe = live && !frame.hazard && !frame.transitioning;
    moving = live && frame.speed > .9;
    stopped = safe && speed < .35 && !frame.driving ? stopped+raw : 0;
    braking = !live ? 0 : frame.braking ? 9 : Math.max(0,braking-raw);
    rolling = !live ? 0 : moving ? 12 : Math.max(0,rolling-raw);
    updatePassenger(frame);
    if (!live || status === 'loading' || status === 'retry') return state;
    idle = speed > .9 || state.line || status === 'entry' || status === 'exiting' ? 0 : idle+raw;
    if (idle > 60) return state;
    const seconds = raw * rate;
    state.elapsed += seconds;
    if (!state.reversed) phase();
    if (!state.reversed && state.elapsed >= SCENES.house.arrival[0] && safe) updateHouse(frame.places);
    if (moving) {
      state.distance += speed * dt;
      state.drivingSeconds += seconds;
      rememberRoad(state,frame.places?.road);
    }
    if (state.ride && status !== 'riding') return state;
    if (state.reversed) afterIgnition(frame,seconds);
    else {
      if (resumePane) {
        resumePane = false;
        const first=state.memories.window, offset=state.elapsed-first.at;
        if (flags.memory !== false && !offer && offset>=0 && offset<29 &&
            frame.places?.seaApproach === first.coast && frame.places.direction === first.direction)
          onEvent('window',{...first,offset});
      }
      if (roomLevel !== state.room) room(state.room);
      if (!state.sequence && (poll -= seconds) <= 0) {
        poll = .2;
        schedule(frame);
      }
      dialogue(frame,seconds);
    }
    if (state.elapsed - lastSave >= 20) save();
    return state;
  }
  function reset() {
    interrupt();
    passenger?.reset();
    Object.keys(state).forEach(k => delete state[k]);
    Object.assign(state,fresh());
    status = 'idle'; offer = null; resumeFinal = resumePane = false; next = 1; poll = idle = lastSave = 0; warm = null;
    try { storage?.removeItem(key); } catch {}
  }
  function jump(value) {
    const target = scene(value)?.start ?? value;
    if (!validTime(target)) return false;
    reset();
    state.started = true;
    state.elapsed = state.drivingSeconds = target;
    state.completed.opening = 'skipped';
    for (const e of EVENTS) if (e.end <= target) state.completed[e.id] = 'skipped';
    if (value === 'stop') state.completed.road = 'skipped';
    if (value === 'credits') {
      // Lab only. Do not call through to the host until its first update.
      state.reversed = true;
      state.reversedAt = target-30;
      state.phase = 'reversal';
      state.completed.final = 'done';
      state.finale = {stage:'credits',age:0,paneAge:30,drive:30};
      resumeFinal = true;
    } else if (target >= SCENES.disconnection.start) disconnect();
    else phase();
    return state.elapsed;
  }
  function force(name, site=lastFrame?.places?.site, resume=false) {
    if (name === 'disconnection' && !state.reversed && !state.blackout) {
      cancel(); state.sequence = null; disconnect(); return true;
    }
    if (name === 'credits' && state.finale) { titles(); return true; }
    if (state.reversed || state.phase === 'disconnection') return false;
    if (name === 'exit' && state.ride) {
      cancel(); state.sequence = null; state.ride.exit = true;
      return true;
    }
    const event = scene(name);
    if (!event || offer || state.sequence) return false;
    if (event.rider) return invite(name,site,true,resume);
    if (name === 'echo') { state.echoAt = state.elapsed; poll = 0; return true; }
    if (!event.beats.length) return false;
    begin(name,lastFrame?.places,true);
    return true;
  }
  const debug = qa && enabled ? {
    inspect:()=>structuredClone({...state,offer,lastStatus:status,safe,driving:moving,stopped,rate}),
    jump, force, reset,
    speed(n=1){ if (Number.isFinite(n)) rate=Math.max(.1,Math.min(240,n)); return rate; },
    advance(seconds) {
      const delta = Math.min(14400,Math.max(0,Number(seconds)||0));
      if (delta && !state.started) { openingComplete(0); state.started = true; }
      state.elapsed += delta;
      state.drivingSeconds += delta;
      if (state.sequence) state.sequence.wait += delta;
      poll = 0;
      return state.elapsed;
    },
    pickup:(id,site)=>force(id,site,true),
    preview(id){ if (!Object.hasOwn(LINES,id)) return false; sound?.say?.(LINES[id]); return true; }
  } : undefined;
  return {
    state, update, save, interrupt, openingComplete, qa:debug,
    get resumeOffer(){return riders && restored === offer ? restored : null;},
    get roadsideHint(){return null;},
    witness(){}, blackout, restart,
    dispose(){interrupt();save();}
  };
}
