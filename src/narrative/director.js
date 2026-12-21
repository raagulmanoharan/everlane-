// Main-session director, contract v1. All clocks in seconds and speed in m/s.
// Input on frame.places from createPlaces: site, road, direction, community, view,
// seaApproach, cinema, screenFacing, baths, dome, houseAhead, housePassed, houseNear, signal, coast.
// World reads state.variants, state.decline, state.reversed. Never mutate the world
// or take vehicle/camera control here. Effects and ignition belong to the host.
import {LINES, isPassengerLine} from './lines.js';
import {CREDIT_SECONDS} from './ending.js';
import {recallSite} from './geography-associations.js';

function freshVariants() {
  return {turnout:null, house:false, bakery:false, pool:false, projection:false, amber:false};
}

export const STORY_KEY = 'elsewhere.main-session.v1';
const ROAD_CAP = 32;
const MINUTE = 60;
const QUIET = 4 * MINUTE;
const FIRST_DRIVE = 45;
const WINDOW_LEAD = 24;
const roles = ['photographer', 'fisherman', 'teacher', 'reluctant', 'hitchhiker'];
const phases = ['solitude', 'familiarity', 'inconsistency', 'awareness', 'independence',
  'deterioration', 'disconnection', 'reversal', 'continued'];

// The road and the place are always physically open. Only what the source
// can reveal there changes. A map visit alone is never narrative evidence.
export function sourceStage(state) {
  if (state.reversed || state.phase === 'disconnection' || state.elapsed < 25 * MINUTE) return 0;
  const e = state.evidence;
  if (e.observed && e.relationship && state.elapsed >= 50 * MINUTE) return 2;
  return e.familiar && (e.relationship || e.inconsistent) ? 1 : 0;
}

// [take, pause AFTER the preceding take, optional condition]. Driving pauses
// accumulate only on open, settled stretches. Ordinary pauses can pass at rest.
const script = {
  window: [['W01', 0], ['W02', 1.8]],
  photographer: [
    ['B05', 1.4], ['B07', 25.65, 'drive'], ['B08a', 3.2], ['B08b', 2.15],
    ['B09a', 8.6, 'drive'], ['B09b', .4], ['B10', 1.7], ['B11', 1.95]
  ],
  fisherman: [
    ['F01', 2], ['F02', 20, 'drive'], ['F03', 3, 'houseAhead'],
    ['F04', .6, 'housePassed'], ['F05', 60, 'drive']
  ],
  return: [['F06', 0, 'housePassed'], ['F07', 3.5]],
  teacher: [
    ['T01', 4], ['T02', 22, 'drive'], ['T03', 3],
    ['T04', 12], ['T05', 3.8], ['T06', 10, 'drive']
  ],
  reluctant: [
    ['P01', 2], ['P02', 32, 'drive'], ['P03', 1.4], ['P04', 62, 'drive'],
    ['P05', 2.2], ['P06', 1.8], ['P07', 4.8], ['P08', 3.5]
  ],
  hitchhiker: [
    ['H01', 5], ['H02', 2], ['H03', 2.5], ['H04', 7], ['H05', 2.4],
    ['H06', 28, 'drive'], ['H07', 1.8], ['H08', 2.1], ['H09', 1.5],
    ['H10', 1.8], ['H11', 1.4], ['H12', 3.4], ['H13', 43, 'drive']
  ],
  bakery: [['C01', 0]],
  R01: [['R01a', 0], ['R01b', 1.7], ['R01c', 1.3]],
  R02: [['R02a', 0], ['R02b', 2.6], ['R02c', 1.2], ['R02d', 3.6]],
  R03: [['R03a', 0], ['R03b', 1.4], ['R03c', 2.2]],
  R04: [['R04a', 0], ['R04b', 1.9], ['R04c', 8]],
  R05: [['R05a', 0], ['R05b', 1.7], ['R05c', 2.3],
    ['R05d', 1.2, 'moving'], ['R05e', .65, 'slowed'], ['R05f', .8, 'accelerated']],
  R06: [['R06a', 0], ['R06b', 1.6], ['R06c', 1.9], ['R06d', 2.1]],
  R07: [['R07a', 0], ['R07b', 1.5], ['R07c', 2.5]],
  R08: [['R08a', 0], ['R08b', 1.7], ['R08e', 1.9, 'view']],
  farewell: [['D01', 0], ['D02', 5.1], ['D03', 3.7], ['D04', 4.8], ['D05', 9.4]]
};

const fresh = () => ({
  version: 1, elapsed: 0, distance: 0, phase: 'solitude', decline: 0, reversed: false,
  quietUntil: 0, firstDrive: 0, offerAt: FIRST_DRIVE, offers: {}, rides: {}, heard: {},
  memories: {window: null, place: null, roads: []}, variants: freshVariants(),
  evidence: {}, pending: {}, ride: null, sequence: null, line: null
});

// The menu and director must agree about whether the saved drive can be
// resumed. Inspect the original bytes without mutating or repairing them.
function parseRecord(raw) {
  try {
    if (typeof raw !== 'string' || !raw || raw.length > 65536) return null;
    const s = JSON.parse(raw);
    // Earlier v1 records omitted the flag until the second ignition.
    // Normalize the parsed copy only, never downgrade a post-ending save.
    const afterIgnition = s?.phase === 'reversal' || s?.phase === 'continued';
    if (s?.version === 1 && s.reversed === undefined && !afterIgnition) s.reversed = false;
    if (s?.version !== 1 || !phases.includes(s.phase) ||
        ![s.elapsed, s.distance, s.decline, s.quietUntil, s.offerAt].every(n => Number.isFinite(n) && n >= 0) ||
        s.decline > 1 || s.reversed !== afterIgnition ||
        (s.reversed && (!Number.isFinite(s.reversedAt) || s.reversedAt < 0 || s.reversedAt > s.elapsed)) ||
        (s.phase === 'deterioration' && (!Number.isFinite(s.declineAt) || s.declineAt < 0 || s.declineAt > s.elapsed ||
          !Number.isFinite(s.duration) || s.duration <= 0)) ||
        !Array.isArray(s.memories?.roads) || s.memories.roads.length > ROAD_CAP ||
        !s.memories.roads.every(r => r && typeof r.road === 'string' && Number.isFinite(r.seconds)) ||
        [s.offers, s.rides, s.heard, s.variants, s.evidence, s.pending].some(
          x => !x || typeof x !== 'object' || Array.isArray(x)) ||
        (s.ride && (!roles.includes(s.ride.id) || typeof s.ride.site?.id !== 'string')) ||
        (s.sequence && (typeof s.sequence.key !== 'string' || !Object.hasOwn(script, s.sequence.key) ||
          !Number.isInteger(s.sequence.index) ||
          !script[s.sequence.key][s.sequence.index] ||
          !Number.isFinite(s.sequence.wait)))) return null;
    return s;
  } catch {
    return null;
  }
}

export function validStoryRecord(raw) {
  return !!parseRecord(raw);
}

function restore(storage, key) {
  // Invalid data, private browsing or quota errors never block a drive.
  try {
    const s = parseRecord(storage?.getItem(key));
    if (!s) return fresh();
    // Earlier v1 saves only have active time and distance. Credit a drive
    // already in progress without resetting a refusal or a later cooldown.
    if (!Number.isFinite(s.firstDrive) || s.firstDrive < 0)
      s.firstDrive = Math.min(FIRST_DRIVE, s.elapsed, s.distance / .9);
    if (!Object.keys(s.offers).length && s.offerAt === 6 * MINUTE) s.offerAt = FIRST_DRIVE;
    // A take is committed only once it finishes. Resume at the same phrase.
    s.line = null;
    if ((s.reversed || s.phase === 'disconnection') && s.sequence?.key.startsWith('R'))
      s.sequence = null;
    // Repair earlier saves where an interruption consumed an opportunity.
    if (s.heard.R05 && !s.evidence.observed) s.pending.slowdown = true;
    if (s.rides.fisherman && !s.heard.fisherman) delete s.rides.fisherman;
    if (s.finale && (!s.reversed || s.phase !== 'reversal' ||
        !['window','credits'].includes(s.finale.stage) ||
        !Number.isFinite(s.finale.age) || s.finale.age < 0 ||
        (s.finale.stage === 'credits' ? s.finale.age >= CREDIT_SECONDS : s.finale.age > WINDOW_LEAD))) {
      delete s.finale;
    }
    // In v1 a deadline could outlive the glass. Re-arm at a real coast.
    if (s.creditsAt && s.phase === 'reversal') s.quietUntil = s.elapsed;
    delete s.creditsAt;
    for (const road of s.memories.roads) Object.assign(road, climate(road));
    if (s.memories.place) Object.assign(s.memories.place, climate(s.memories.place));
    return s;
  } catch {
    return fresh();
  }
}

export function readNarrativeState(storage, qa = false) {
  return restore(storage, STORY_KEY + (qa ? '.qa' : ''));
}

function address(frame) {
  return {
    x: Math.round((frame.position?.x || 0) * 10) / 10,
    z: Math.round((frame.position?.z || 0) * 10) / 10,
    heading: Math.round((frame.heading || 0) * 1000) / 1000
  };
}

function climate(source = {}) {
  const unit = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
  return {
    weatherAmount: unit(source.weatherAmount, .55),
    cloudCover: unit(source.cloudCover, .9),
    warmth: unit(source.warmth, .08),
    mist: unit(source.mist, .6)
  };
}

function impression(frame) {
  return {...address(frame), ...climate(frame.climate), weather: String(frame.weather || '').slice(0, 32)};
}

function importance(road) {
  return road.stops * 8 + road.changes * 6 + road.riders * 5 + Math.min(8, road.visits) * 2 +
    (road.view ? 3 : 0) + (road.unfamiliar ? 2 : 0) + Math.min(5, road.seconds / MINUTE);
}

function rememberRoad(state, frame, seconds, stopped, knowledge) {
  const {places} = frame;
  const road = String(places?.road || '').slice(0, 96);
  if (!road) return null;
  const roads = state.memories.roads;
  let record = roads.find(item => item.road === road);
  const direction = places.direction || 0;
  if (!record) {
    if (roads.length >= ROAD_CAP) {
      const least = roads.reduce((a, b) => importance(a) <= importance(b) ? a : b);
      roads.splice(roads.indexOf(least), 1);
    }
    const unfamiliar = state.elapsed >= 40 * MINUTE && !knowledge;
    record = {road, ...impression(frame), direction, visits: 0, stops: 0, seconds: 0,
      riders: 0, changes: 0, view: null, unfamiliar};
    roads.push(record);
  }
  if (state.lastRoad !== road || (direction && direction !== record.direction)) {
    record.visits++;
    state.lastRoad = road;
    if (record.visits > 1) state.evidence.returned = true;
    if (record.visits >= 3 && state.elapsed >= 40 * MINUTE) state.evidence.personalRoute = true;
    if (direction && record.direction && direction !== record.direction) state.evidence.otherWay = true;
    record.direction = direction;
  }
  // The first one-second story sample can land before the new road has
  // two map samples proving motion. Allow that proof on this same pass.
  if (knowledge && !record.unfamiliar && record.visits === 1 && record.seconds < 3 &&
      state.elapsed >= 40 * MINUTE && knowledge.firstTraversal(road) &&
      knowledge.independentRoad(road, places.parent)) record.unfamiliar = true;
  record.seconds += seconds;
  if (record.unfamiliar && record.seconds >= 12 && (!knowledge || knowledge.independent(road)))
    state.evidence.explored = true;
  if (stopped) {
    record.stops++;
    state.evidence.stopped = true;
    if (record.stops > 1 && state.elapsed >= 40 * MINUTE) state.evidence.personalRoute = true;
    if (places.view || !record.view) Object.assign(record, impression(frame), {view: places.view || null});
  }
  return record;
}

function firstPhotographer(state) {
  return !state.reversed && !state.offers.photographer && !state.rides.photographer;
}

function eligibleRiders(state, site) {
  if (!site || (firstPhotographer(state) ? state.firstDrive < FIRST_DRIVE : state.elapsed < state.offerAt)) return [];
  const available = site.roles || [];
  const ready = id => {
    if (state.reversed) return id === 'fisherman' && state.variants.house && !state.heard.return;
    if (state.rides[id]) return false;
    if (id === 'photographer') return true;
    if (!state.offers.photographer) return false;
    if (id === 'fisherman') return state.elapsed >= 12 * MINUTE;
    if (id === 'teacher') return state.elapsed >= 25 * MINUTE;
    if (id === 'reluctant') return state.evidence.inconsistent && state.elapsed >= 35 * MINUTE;
    return state.evidence.observed && state.elapsed >= 70 * MINUTE;
  };
  return roles.filter(id => available.includes(id) && ready(id))
    .sort((a, b) => (state.offers[a] || 0) - (state.offers[b] || 0));
}

// The chronology is a set of earliest opportunities, not a sequence of
// prerequisites. In particular neither a ride nor a trip to the dome is needed.
function broadcast(state, places, road, driving, gentle, parked, slowed, knowledge) {
  const {heard, evidence, pending} = state;
  const minutes = state.elapsed / MINUTE;
  // A summit detour is never a shortcut into the research conversation.
  if (knowledge && places.summit && !sourceStage(state)) return null;
  if (minutes >= 50 && evidence.familiar) {
    if (!heard.R08 && parked) return 'R08';
    if (!heard.R05 && driving && gentle > 5) return 'R05';
    if (!evidence.observed && pending.slowdown && slowed > 0) return 'R05';
  }
  if (minutes >= 80 && evidence.observed) {
    if (!heard.R06 && road?.unfamiliar && road.visits === 1 && road.seconds >= 12 &&
        road.seconds < 150 && driving && road.road === places.road &&
        (!knowledge || (knowledge.independent(places.road) && knowledge.firstTraversal(places.road))))
      return 'R06';
    if (!heard.R07 && (evidence.explored || evidence.otherWay || evidence.personalRoute)) return 'R07';
  }
  if (minutes >= 20 && !heard.R03 && places.community) return 'R03';
  if (minutes >= 32 && heard.R03 && !heard.R04 && (driving || parked)) return 'R04';
  if (minutes >= 17 && !heard.R02 && (gentle >= 15 || parked)) return 'R02';
  if (minutes >= 9 && !heard.R01 && gentle > 6 && (!places.coast || heard.window || minutes > 20))
    return 'R01';
  return null;
}

function updateEvidence(state) {
  const {elapsed, heard, rides, evidence: e, memories} = state;
  e.familiar ||= !!(heard.window || heard.R01 || heard.R02 || elapsed >= 10 * MINUTE);
  // Inland drivers can recognise their relationship through the remembered
  // car and his hands. A later response to the same drive makes the gap
  // between the missing face and the present moment perceptible.
  e.relationship ||= !!(heard.R03 || (heard.R02 && (heard.window || heard.R01)));
  e.inconsistent ||= !!(heard.teacher || heard.fisherman || (heard.R02 && (heard.R04 || e.observed)));
  e.attachment ||= !!(e.stopped || e.returned || Object.keys(rides).length ||
    memories.roads.filter(r => r.seconds >= 90).length >= 3 ||
    (e.explored && memories.roads.filter(r => r.unfamiliar && r.seconds >= 15).length >= 5));
  e.independent ||= !!((heard.R06 || heard.R07) && (e.explored || e.otherWay || e.personalRoute));
  state.phase = e.independent && e.observed ? 'independence' :
    e.observed ? 'awareness' : e.inconsistent ? 'inconsistency' : e.familiar ? 'familiarity' : 'solitude';
}

function earned(state) {
  const e = state.evidence;
  return state.elapsed >= 90 * MINUTE && e.relationship && e.observed && e.independent && e.attachment;
}

function pose(state, frame, offer) {
  const key = state.sequence?.key, line = state.line;
  const photo = key === 'photographer';
  const turn = line === 'B10' || line === 'P02' || line === 'P08' || line === 'H01';
  frame.offer = offer;
  // The actor owns the door and may always walk away. Only the director
  // knows whether the whole question survived a pause or recovery.
  frame.requestPending = offer?.id === 'photographer' && !offer.asked;
  frame.exit = !!state.ride?.exit;
  frame.smile = photo && (line === 'B08a' || line === 'B08b' ||
    (!line && [3, 4].includes(state.sequence.index))) ? 1 : 0;
  frame.look = turn ? 'driver' : photo && (line === 'B07' || frame.smile) ? 'down' : 'window';
  frame.speaking = !!line && isPassengerLine(LINES[line]);
}

// Pure scheduler. The only connections to the scene are the bounded places
// sample, sound, one passenger adapter and single-shot notifications to the host.
export function createDirector({flags = {}, sound, passenger, storage, knowledge, previewOffer = null, qa = false, onEvent = () => {}} = {}) {
  const enabled = flags.narrative !== false;
  const riders = enabled && flags.passenger !== false && !!passenger;
  const memory = enabled && flags.memory !== false;
  const radio = enabled && flags.radio !== false;
  const variants = enabled && flags.variants !== false;
  const ending = enabled && flags.ending !== false;
  const key = STORY_KEY + (qa ? '.qa' : '');
  const stored = enabled ? readNarrativeState(storage, qa) : fresh();
  // Disabling an in-flight feature for a comparison drive must never erase a
  // suspended passenger, the key turn or a pending radio phrase.
  const suspended = (!riders && stored.ride) || (!radio && stored.sequence?.key.startsWith('R')) ||
    (!memory && stored.sequence?.key === 'window') || (!variants && stored.sequence?.key === 'bakery') ||
    (!memory && stored.finale) ||
    (!ending && phases.indexOf(stored.phase) >= phases.indexOf('deterioration'));
  // Keep the saved world and its phase while an in-flight feature is off.
  // Running a fresh scheduler here replays early speech even after ignition.
  const state = suspended ? {...stored, ride: null, sequence: null, finale: null} : stored;
  if (suspended) knowledge?.setStory(stored);
  if (!enabled || suspended) knowledge = null;
  function recollect(cue) {
    if (!knowledge || state.reversed || state.phase === 'disconnection') return;
    const id = recallSite(cue);
    if (id && !knowledge.visited(id)) knowledge.recall(id);
  }
  if (knowledge) {
    knowledge.setStory(state);
    // Old saves know complete exchanges, never physical visits. Backfill
    // only their approximate recollections and leave a pending cue alone.
    if (memory && state.heard.window) recollect('W02');
    if (variants && state.heard.bakery) recollect('C01');
    const s = state.sequence;
    if (riders && (state.heard.fisherman || (s?.key === 'fisherman' && s.index > 2))) recollect('F03');
    if (riders && (state.heard.teacher || (s?.key === 'teacher' && s.index > 0))) recollect('T01');
  }
  // A reload can start on a different road. Never bring the sea inland.
  let resumeFinale = !!state.finale;
  let offer = state.ride ? {id: state.ride.id, site: state.ride.site, resume: true} : previewOffer;
  let lastFrame = null, lastStatus = 'idle', skippedSite = null, lineTime = 0, savedAt = state.elapsed;
  let gentle = 0, stopped = 0, attention = 0, stoppedHere = false, road = null;
  let preloaded = false;
  let sample = 0, poll = 0, driving = false, speed = 0, safe = false;
  let high = 0, low = 0, slowed = 0, accelerated = 0, freshMotion = true, unattended = 0;

  function clearMotion() {
    high = low = speed;
    slowed = accelerated = 0;
  }

  // Leaky extrema, not a history of velocities. A real change of roughly
  // 7 km/h within a few seconds leaves a brief opening for a matching reply.
  function motion(dt) {
    if (freshMotion) { clearMotion(); freshMotion = false; return; }
    high = Math.max(high - dt * .65, speed);
    low = Math.min(low + dt * .65, speed);
    slowed = Math.max(0, slowed - dt);
    accelerated = Math.max(0, accelerated - dt);
    if (high - speed >= 1.8) { clearMotion(); slowed = 1.8; }
    if (speed - low >= 1.8) { clearMotion(); accelerated = 1.8; }
    if (speed > low + .4) slowed = 0;
    if (speed < high - .4) accelerated = 0;
  }

  function save() {
    if (!enabled || suspended || !storage) return;
    savedAt = state.elapsed;
    try { storage.setItem(key, JSON.stringify(state)); } catch { /* keep this visit in memory */ }
  }

  function cancel() {
    if (state.line) sound?.cancel();
    state.line = null;
    lineTime = 0;
  }

  let primed = null;
  function prepare(id) {
    if (primed === id) return;
    primed = id;
    sound?.prepare?.(id ? LINES[id] : undefined);
  }

  function preparePhrase(sequence, ahead = 0) {
    const next = script[sequence.key][sequence.index + ahead];
    // R08 has three mutually exclusive replies chosen at delivery time.
    if (next && next[2] !== 'view') prepare(next[0]);
  }

  function interrupt() {
    cancel();
    if (primed) prepare(null);
    clearMotion();
    freshMotion = true;
    gentle = stopped = attention = 0;
    safe = driving = false;
  }

  function say(id, channel = 'dialogue') {
    const line = LINES[id];
    state.line = id;
    lineTime = line.seconds;
    sound?.say(line, channel);
    primed = null;
    if (state.sequence) preparePhrase(state.sequence, 1);
  }

  function begin(name) {
    const followup = name === 'R05' && state.pending.slowdown;
    state.sequence = {key: name, index: followup ? 4 : 0, wait: followup ? .65 : 0};
    if (knowledge && name === 'R06') {
      state.sequence.road = lastFrame?.places?.road;
      state.sequence.direction = lastFrame?.places?.direction;
    }
    preparePhrase(state.sequence);
    save();
  }

  function quiet() {
    state.quietUntil = state.elapsed + QUIET;
  }

  function openWindow(frame, final, offset = 0) {
    const places = frame.places || {};
    if (!memory || (final && !ending) || (!offset && places.seaCanOpen === false)) return;
    const approach = {approach: places.seaApproach, direction: places.direction, sound: 'sea',
      road: places.road, ...address(frame)};
    if (onEvent('window', {...approach, physical: true, final, offset}) === false) return;
    if (final) {
      state.finale = {stage:'window', age:offset, approach:approach.approach, direction:approach.direction};
      resumeFinale = false;
    }
    else {
      state.memories.window = approach;
      // Give the next coastal turnout a chance before the first broadcast.
      state.photoPriorityUntil = state.elapsed + 12 * MINUTE;
    }
    quiet();
    save();
  }

  function invite(id, site, force = false, resume = false) {
    offer = {id, site, force, resume};
    if (!force && id === 'photographer' && firstPhotographer(state))
      offer.hint = {x: site.x, z: site.z};
  }

  function countOffer(id) {
    offer.shown = true;
    const count = state.offers[id] = (state.offers[id] || 0) + 1;
    // Repeatable spacing from 8 to 20 active minutes. A missed lift does not
    // reserve the road or consume the character's story.
    state.offerAt = state.elapsed + (8 + (count * 5 + roles.indexOf(id) * 3) % 13) * MINUTE;
    quiet();
    save();
  }

  function updatePassenger(frame) {
    if (!riders) return;
    // The download may outlast the approach. Withdraw an unseen hint
    // when this is no longer the safe bay ahead, without counting a pass.
    if (offer?.hint && !offer.shown && frame.places?.firstBay !== undefined &&
        frame.places.firstBay?.id !== offer.site.id) offer = null;
    pose(state, frame, offer);
    const status = passenger.update(frame) ?? passenger.status;
    const previous = lastStatus;
    lastStatus = status?.phase || 'idle';
    if (!offer) return;
    const {id, site} = offer;
    // Passing a stranger costs no dialogue transfer. Wait for the real
    // footsteps to the glass and prepare the greeting during entry.
    if (previous !== lastStatus) {
      if (lastStatus === 'approach' && id === 'photographer') prepare('B03');
      if (lastStatus === 'entry') prepare(script[state.reversed && id === 'fisherman' ? 'return' : id][0][0]);
      if (lastStatus === 'riding' && state.ride && state.sequence) preparePhrase(state.sequence);
      if (lastStatus === 'missed' || lastStatus === 'departed' || lastStatus === 'unavailable') {
        primed = null;
        sound?.prepare?.();
      }
    }
    if (lastStatus === 'unavailable' || lastStatus === 'missed') {
      // A transient load failure on restore isn't a decision to refuse a lift.
      if (offer.resume && state.ride) return;
      if (lastStatus === 'unavailable') {
        skippedSite = site.id;
        offer = null;
        return;
      }
    }
    if (!offer.shown && !state.ride && ['waiting', 'approach', 'asking', 'entry', 'riding'].includes(lastStatus))
      countOffer(id);
    if (lastStatus === 'riding' && !state.ride) {
      cancel();
      // Boarding is a fresh interaction even if a pause exhausted the stop.
      attention = Math.max(attention, 16);
      // Store a compact site, never a scene node, camera, or vehicle pose.
      state.ride = {id, site: {id: site.id, x: site.x, y: site.y, z: site.z, retreat: site.retreat,
        heading: site.heading, road: site.road, direction: site.direction, stop: site.stop}};
      if (road) road.riders++;
      begin(state.reversed && id === 'fisherman' ? 'return' : id);
    }
    if (lastStatus === 'departed' || lastStatus === 'missed') {
      if (lastStatus === 'departed' && state.ride) {
        // A long detour can end the ride without reaching the empty lot.
        // Preserve the offer cooldown, but keep both attempts repeatable.
        if (id !== 'fisherman' || state.heard.fisherman) state.rides[id] = true;
        if (road && !road.view && safe && frame.places?.road === road.road)
          Object.assign(road, impression(frame));
        if (status.exitStyle === 'unseen') state.evidence.inconsistent = true;
        if (id === 'photographer' && variants) state.variants.turnout = site.id;
      }
      const shown = offer.shown || state.ride;
      if (!shown) skippedSite = site.id;
      cancel();
      offer = state.ride = state.sequence = null;
      if (shown) quiet();
      save();
    }
  }

  function finish(frame, completed = true) {
    const {key: name} = state.sequence;
    if (primed) prepare(null);
    state.sequence = null;
    if (completed) state.heard[name] = true;
    if (state.ride) {
      state.ride.after = name === 'reluctant' ? 55 : name === 'hitchhiker' ? 18 : 5.9;
    } else {
      quiet();
      // Both a stopped R05d and its moving-gate timeout leave the observation
      // pending. Only a new, measured slowdown can admit the reply after quiet.
      if (name === 'R05' && !state.evidence.observed) state.pending.slowdown = true;
      if (name === 'window' && frame.places?.seaApproach && driving) openWindow(frame, false);
      if (name === 'bakery') state.pending.bakery = true;
      if (name === 'R08' && completed) state.evidence.observed = true;
      if (name === 'farewell') state.disconnectAfter = 5;
    }
    save();
  }

  function dialogue(dt, frame) {
    const s = state.sequence;
    const places = frame.places || {};
    // A saved remark about "this road" is meaningless on a different
    // stretch after a turn or reload. Leave a future opportunity open.
    if (knowledge && s?.key === 'R06' &&
        (s.road !== places.road || s.direction !== places.direction || frame.speed < 0 ||
         !knowledge.independent(places.road) || !knowledge.firstTraversal(places.road))) {
      cancel();
      return finish(frame, false);
    }
    // Do not finish a description of a parked view after the car has moved.
    if (s?.key === 'R08' && speed > .5) {
      cancel();
      return finish(frame, false);
    }
    if ((state.line === 'R05d' || state.line === 'R05f') && speed < .5) {
      cancel();
      return finish(frame);
    }
    if (state.line) {
      lineTime -= dt;
      if (lineTime > 1e-6) return;
      const said = state.line;
      cancel();
      // The caption clock is authoritative, including muted or missing audio.
      if (said === 'B03' && offer?.id === 'photographer') offer.asked = true;
      if (!s) return;
      recollect(said);
      if (said === 'R05e') {
        state.evidence.observed = true;
        state.pending.slowdown = false;
      }
      if (said === 'F04' && variants) state.pending.house = true;
      s.index++;
      s.wait = 0;
      if (s.index >= script[s.key].length) return finish(frame);
      save();
    }
    if (!s || !safe) return;
    if (!primed) preparePhrase(s);
    let [id, pause, condition] = script[s.key][s.index];
    if (condition === 'drive' && !driving) return;
    // If approaching the marked bend quickly, put the second thought before
    // it, while the empty site is still ahead. Never refer to an unseen house.
    if (id === 'F02' && places.houseAhead) pause = 5;
    s.wait += dt;
    if (s.wait + 1e-6 < pause) return;
    if (condition === 'houseAhead' || condition === 'housePassed') {
      if (s.wait > 180 || (condition === 'houseAhead' && places.housePassed))
        return finish(frame, false);
      if (!places[condition]) return;
    }
    if (condition === 'moving') {
      if (s.wait > 12) return finish(frame);
      if (speed < 2) return;
      clearMotion();
    }
    if (condition === 'slowed') {
      if (s.wait > 32) return finish(frame);
      if (!slowed) return;
      clearMotion();
    }
    if (condition === 'accelerated') {
      if (s.wait > 35) return finish(frame);
      if (!accelerated || speed < 2) return;
    }
    if (condition === 'view')
      id = places.view === 'water' ? 'R08c' : places.view === 'mountains' ? 'R08d' : 'R08e';
    say(id, s.key.startsWith('R') ? 'radio' : 'dialogue');
  }

  function nextSite(places) {
    return firstPhotographer(state) && places.firstBay !== undefined ? places.firstBay : places.site;
  }

  function eligible(places) {
    const {elapsed, heard, memories} = state;
    if (!safe || offer || state.sequence || elapsed < state.quietUntil) return null;
    if (state.phase === 'disconnection') return null;
    if (state.phase === 'deterioration')
      return state.decline >= .96 && !heard.farewell ? 'farewell' : null;
    if (state.reversed) {
      const first = memories.window;
      if (memory && ending && state.phase === 'reversal' && !state.finale &&
          driving && places.seaApproach && places.seaCanOpen !== false &&
          (!first || (first.approach === places.seaApproach && first.direction === places.direction) ||
            elapsed - state.reversedAt >= 7 * MINUTE)) return 'final';
      if (riders && variants && speed > .9 && places.site?.id !== skippedSite)
        return eligibleRiders(state, places.site)[0] || null;
      return null;
    }
    if (memory && driving && !memories.window && places.seaApproach && elapsed >= 20) {
      if (heard.window && places.seaCanOpen !== false) return 'lower';
      if (!heard.window && places.seaCanStart !== false) return 'window';
    }
    if (ending && earned(state)) return 'decline';
    const site = nextSite(places);
    if (riders && speed > .9 && site?.id !== skippedSite) {
      const id = eligibleRiders(state, site)[0];
      if (id) return id;
    }
    if (variants && !heard.bakery && elapsed > 25 * MINUTE) {
      if (places.cinema && state.evidence.leftCinema) return 'bakery';
      // A remembered smell can surface in another settlement, before
      // the player knows where the cinema is. It supplies no directions.
      if (knowledge && !places.cinema && places.community && sourceStage(state) &&
          gentle > 6 && !state.evidence.cinema) return 'bakery';
    }
    if (memory && !heard.window && !places.seaApproach && elapsed >= 14 * MINUTE && gentle > 8)
      return 'window';
    if (riders && !state.offers.photographer && elapsed < state.photoPriorityUntil) return null;
    if (radio) {
      const parked = stopped >= 13 && stoppedHere && !lastFrame.driving && state.distance > 100;
      return broadcast(state, places, road, driving, gentle, parked, slowed, knowledge);
    }
    return null;
  }

  function surroundings(places) {
    const {pending, evidence, variants: v, elapsed} = state;
    // Change these lots only after the car has left the surveyed radius.
    if (places.cinema) evidence.cinema = true;
    else if (evidence.cinema) evidence.leftCinema = true;
    if (pending.bakery && !places.cinema && evidence.leftCinema) {
      v.bakery = true;
      pending.bakery = false;
      save();
    }
    if (pending.house && !places.houseNear) {
      v.house = true;
      pending.house = false;
      save();
    }
    if (offer || state.sequence || elapsed < state.quietUntil || elapsed < 25 * MINUTE) return;
    const stage = knowledge ? sourceStage(state) : 2;
    if (stage === 2 && v.bakery && places.cinema && places.screenFacing !== false && !v.projection)
      v.projection = true;
    else if (stage && places.baths && !v.pool) v.pool = true;
    else if (stage === 2 && places.dome && elapsed > 50 * MINUTE && !v.amber) v.amber = true;
    else return;
    // Arming a local effect says nothing about what reached the player.
    save();
  }

  // Called by the host after a successful draw or an audible contact.
  // Keep these receipts separate from geographical discoveries and offers.
  function witness(name) {
    const {evidence, variants: v} = state;
    if (!variants || suspended || !safe || offer || state.sequence || state.reversed ||
        state.phase === 'deterioration' || state.phase === 'disconnection' ||
        state.elapsed < state.quietUntil || evidence[name]) return false;
    const here = lastFrame.places || {};
    const stage = knowledge ? sourceStage(state) : 2;
    if (!stage) return false;
    const accepted =
      name === 'sawFilm' && stage === 2 && v.projection && here.screenFacing ||
      name === 'sawAmber' && stage === 2 && v.amber && here.dome ||
      name === 'sawPool' && v.pool && here.baths ||
      name === 'foundHouse' && v.house && here.houseFacing ||
      name === 'foundBakery' && v.bakery && here.bakeryFacing ||
      name === 'heardScreen' && here.screenFacing && evidence.leftCinema ||
      name === 'heardStroke' && here.baths && v.pool;
    if (!accepted) return false;
    evidence[name] = true;
    if (name !== 'heardScreen' && name !== 'heardStroke') {
      // A sighting just after resume may precede the first one-second sample.
      if (here.road) {
        if (road?.road !== here.road) road = rememberRoad(state, lastFrame, 0, false, knowledge);
        if (road) road.changes++;
      }
      evidence.inconsistent = true;
      quiet();
    }
    save();
    return true;
  }

  function decline() {
    state.phase = 'deterioration';
    state.declineAt = state.elapsed;
    state.duration = (15 + Math.floor(state.distance / 1000) % 11) * MINUTE;
    quiet();
    save();
  }

  function disconnect() {
    const roads = state.memories.roads;
    if (roads.length) state.memories.place = {...roads.reduce((a, b) => importance(a) >= importance(b) ? a : b)};
    state.phase = 'disconnection';
    state.decline = 1;
    state.disconnectAfter = 0;
    save();
    onEvent('disconnect');
  }

  function restart() {
    if (!ending || state.phase !== 'disconnection') return false;
    state.reversed = true;
    state.phase = 'reversal';
    state.reversedAt = state.elapsed;
    knowledge?.setStory(state);
    quiet();
    save();
    onEvent('restart', {place: state.memories.place});
    return true;
  }

  function credits() {
    const window = state.finale;
    state.finale = {stage:'credits', age:0, approach:window?.approach, direction:window?.direction};
    resumeFinale = false;
    quiet();
    save();
    onEvent('credits', {offset:0});
  }

  function presentFinale(dt, frame) {
    const f = state.finale;
    if (resumeFinale) {
      if (!safe || offer) return;
      if (f.stage === 'window') {
        const p = frame.places;
        if (!memory || !driving || !p?.seaApproach) return;
        const same = p.seaApproach === f.approach && p.direction === f.direction;
        if (same || state.elapsed - state.reversedAt >= 7 * MINUTE)
          openWindow(frame, true, same ? f.age : 0);
        return;
      }
      // The glass stays down behind the first cards. Restore it only on
      // the same approach, without firing a new window or motor event.
      const p = frame.places;
      const data = {offset:f.age};
      if (f.approach && f.approach === p?.seaApproach && f.direction === p.direction)
        data.paneOffset = WINDOW_LEAD + f.age;
      onEvent('credits', data);
      resumeFinale = false;
    }
    f.age += dt;
    if (f.stage === 'window') {
      if (f.age >= WINDOW_LEAD && safe) credits();
      else f.age = Math.min(f.age, WINDOW_LEAD);
    } else if (f.age >= CREDIT_SECONDS) {
      delete state.finale;
      state.phase = 'continued';
      save();
    }
  }

  function transition(dt) {
    if (state.reversed) {
      state.decline = Math.max(0, state.decline - dt / 14);
      if (state.finale) presentFinale(dt, lastFrame);
    } else if (state.phase === 'deterioration') {
      state.decline = Math.min(1, (state.elapsed - state.declineAt) / state.duration);
      if (state.disconnectAfter && safe && (state.disconnectAfter -= dt) <= 0) disconnect();
    }
  }

  function schedule(frame) {
    const places = frame.places || {};
    if (skippedSite !== nextSite(places)?.id) skippedSite = null;
    if (state.phase === 'disconnection') return;
    if (!state.reversed && state.phase !== 'deterioration') {
      updateEvidence(state);
      if (variants) surroundings(places);
    }
    const name = eligible(places);
    if (!name) return;
    if (roles.includes(name)) return invite(name, nextSite(places));
    if (name === 'lower') return openWindow(frame, false);
    if (name === 'final') return openWindow(frame, true);
    if (name === 'decline') return decline();
    begin(name);
  }

  function step(frame) {
    if (!enabled || suspended) return state;
    lastFrame = frame;
    const dt = Math.max(0, Math.min(.25, frame.dt || 0));
    const live = frame.active !== false && !frame.paused && !frame.collision && !frame.unsafe;
    speed = Math.abs(frame.speed || 0);
    safe = live && !frame.hazard;
    driving = safe && speed >= 3;
    if (!safe) freshMotion = true;
    updatePassenger(frame);
    if (!live) { interrupt(); return state; }
    if (!dt) return state;
    // Parking after a drive gives a short observation window. The same parked
    // frame cannot add hours of story time, even with the handbrake held.
    unattended = frame.input === false && speed > .9 && !qa ? unattended + dt : 0;
    if (speed > .9 && unattended < 45) {
      attention = 36;
      stoppedHere = false;
    } else if (frame.input && !stoppedHere) attention = Math.max(attention, 16);
    stopped = safe && speed < .35 ? stopped + dt : 0;
    attention = Math.max(0, attention - dt);
    gentle = driving ? gentle + dt : 0;
    const counted = unattended < 45 && (speed > .9 || (attention > 0 && stopped < 36));
    if (counted) {
      // The opening offer measures motion, not the ordinary story clock
      // (which includes short stops). A slow phone may simulate only .1 s
      // per render. Count its active frame interval, excluding long stalls.
      if (riders && !offer && firstPhotographer(state) && state.firstDrive < FIRST_DRIVE &&
          speed > .9 && frame.grounded !== false) {
        state.firstDrive += frame.elapsed > 0 && frame.elapsed <= 1 ? frame.elapsed : dt;
        if (state.firstDrive + 1e-6 >= FIRST_DRIVE) {
          state.firstDrive = FIRST_DRIVE;
          poll = 0;
        } else if (!preloaded && state.firstDrive >= FIRST_DRIVE - 15 && frame.places?.firstBay) {
          preloaded = true;
          void passenger.preloadPhotographer?.();
        }
      }
      state.elapsed += dt;
      state.distance += dt * speed;
      sample += dt;
      if (safe && sample >= 1) {
        const stop = stopped >= 9 && !stoppedHere;
        road = rememberRoad(state, frame, sample, stop, knowledge);
        stoppedHere ||= stop;
        sample = 0;
      }
      if (state.elapsed - savedAt > 20) save();
    }
    if (ending) transition(dt);
    if (state.phase === 'disconnection') return state;
    // A bend defers the next phrase. Let an already audible take finish.
    // An impact, pause or recovery instead interrupts the phrase above.
    if (!safe) {
      if (state.line) dialogue(dt, frame);
      return state;
    }
    motion(dt);
    if (state.ride && lastStatus !== 'riding') return state;
    if (state.ride?.after > 0 && counted) {
      state.ride.after -= dt;
      if (state.ride.after <= 0) {
        state.ride.exit = true;
        save();
      }
    }
    if (counted && (poll -= dt) <= 0) {
      poll = .2;
      schedule(frame);
    }
    if ((state.sequence && counted) || state.line) dialogue(dt, frame);
    // Start after advancing the previous take so the very first frame
    // does not consume part of a newly started request.
    if (lastStatus === 'asking' && offer?.id === 'photographer' && !offer.asked && !state.line)
      say('B03');
    return state;
  }

  function update(frame) {
    step(frame);
    knowledge?.setStory(state);
    return state;
  }

  function force(name, site = lastFrame?.places?.site, resume = false) {
    if (!enabled || suspended || (!memory && ['window', 'final', 'credits'].includes(name))) return false;
    if (name === 'exit' && state.ride) {
      cancel();
      state.sequence = null;
      state.ride.exit = true;
      return true;
    }
    if (offer) return false;
    const rider = roles.includes(name);
    const special = ['decline', 'disconnect', 'reversal', 'final', 'credits'].includes(name);
    if (rider && (!riders || !site) || special && !ending ||
        !rider && !special && !Object.hasOwn(script, name)) return false;
    cancel();
    state.sequence = null;
    if (rider) invite(name, site, true, resume);
    else if (!special) {
      attention = 36;
      stopped = 0;
      begin(name);
    } else if (name === 'decline') {
      state.reversed = false;
      delete state.heard.farewell;
      decline();
    } else if (name === 'disconnect') {
      state.reversed = false;
      disconnect();
    } else {
      if (!state.reversed) {
        state.phase = 'disconnection';
        restart();
      }
      if (name === 'credits') credits();
      if (name === 'final') openWindow(lastFrame || {}, true);
    }
    return true;
  }

  const debug = qa && enabled ? {
    inspect: () => structuredClone({...state, offer, lastStatus, driving, safe, stopped, gentle,
      eligible: eligible(lastFrame?.places || {})}),
    force,
    pickup: (id, site) => force(id, site, true),
    variant(name, value = true) {
      if (!variants || !Object.hasOwn(state.variants, name)) return false;
      if (name === 'turnout' ? typeof value !== 'string' && value !== null : typeof value !== 'boolean')
        return false;
      state.variants[name] = value;
      save();
      return true;
    },
    preview(id) {
      if (!Object.hasOwn(LINES, id)) return false;
      cancel();
      sound?.say(LINES[id], id.startsWith('R') ? 'radio' : 'dialogue');
      return true;
    },
    advance(seconds) {
      const step = Math.min(4 * 3600, Math.max(0, +seconds || 0));
      state.elapsed += step;
      state.firstDrive = Math.min(FIRST_DRIVE, state.firstDrive + step);
      poll = 0;
      if (state.sequence) state.sequence.wait += step;
      if (state.ride?.after) state.ride.after = Math.max(.001, state.ride.after - step);
      return state.elapsed;
    },
    reset() {
      cancel();
      sound?.cancel();
      offer = road = skippedSite = null;
      resumeFinale = false;
      lastStatus = 'idle';
      preloaded = false;
      stoppedHere = false;
      interrupt();
      Object.keys(state).forEach(k => delete state[k]);
      Object.assign(state, fresh());
      knowledge?.setStory(state);
      sample = poll = stopped = gentle = attention = savedAt = unattended = 0;
      try { storage?.removeItem(key); } catch { /* QA can run without storage */ }
    }
  } : undefined;

  return {
    state, update, restart, save, interrupt, witness, qa: debug,
    get roadsideHint() {
      return offer?.hint && (lastStatus === 'idle' || lastStatus === 'loading' || lastStatus === 'waiting')
        ? offer.hint : null;
    },
    get resumeOffer() { return offer?.resume ? offer : null; },
    dispose() { interrupt(); save(); }
  };
}
