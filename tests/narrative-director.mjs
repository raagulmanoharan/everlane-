import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDirector, readNarrativeState, STORY_KEY} from '../src/narrative/director.js';
import {OPENING_LINES, LINES} from '../src/narrative/lines.js';

// No renderer. The actor adapter reports physical decisions made separately
// by passenger.js. All clocks here advance through the public update method.
function storage() {
  const data = new Map();
  return {getItem: k => data.get(k), setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k)};
}
const site = {id: 'wharf', x: 4, z: 6, heading: 0, roles: ['photographer']};
function visit({flags, store = storage(), qa = false} = {}) {
  const transcript = [], events = [], prepared = [];
  const actor = {phase: 'idle', update(f) {
    this.frame = {...f};
    return {phase: this.phase, exitStyle: this.exitStyle};
  }};
  let clock = 0;
  const director = createDirector({storage: store, qa, flags, passenger: actor, sound: {
    prepare(line) { prepared.push({id: line?.id, at: clock}); },
    say(line, channel) { transcript.push({id: line.id, at: clock, channel}); }, cancel() {}
  }, onEvent(type, payload) { events.push({type, payload, at: clock}); }});
  const frame = {dt: .05, speed: -12, input: true, grounded: true, active: true, position: {x: 5, z: 20},
    heading: .8, weather: 'rain', places: {road: 'feeder', direction: -1}};
  function advance(seconds, change = {}, dt = .05) {
    Object.assign(frame, change, {dt});
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      clock += dt;
      director.update(frame);
    }
  }
  return {director, actor, state: director.state, frame, transcript, ids: () => transcript.map(x => x.id),
    events, prepared, store, advance, get clock() { return clock; }};
}

function ass(name) {
  return readFileSync(new URL('../docs/elsewhere-narrative/' + name + '.ass', import.meta.url), 'utf8')
    .split(/\r?\n/).filter(line => line.includes(',Caption,')).map(line => {
      const [, a, b, , , , , , , text] = line.split(',', 10);
      const time = x => x.split(':').reduce((t, part) => t * 60 + Number(part), 0);
      return {start: time(a), end: time(b), speech: line.slice(line.indexOf(text))};
    });
}
const opening = [...ass('Opening'), ...ass('Opening-V3')], photo = ass('Photographer');
const trial = JSON.parse(readFileSync(new URL('../docs/elsewhere-narrative/Opening-trial.json', import.meta.url)));
for (const [i, cue] of OPENING_LINES.entries()) {
  const change = trial[cue.id];
  if (!change) continue;
  assert.equal(opening[i].speech, change.speaker + '   ' + change.replaces);
  opening[i] = {...change, speech: change.speaker + '   ' + change.text};
}
const voiced = Object.keys(JSON.parse(readFileSync(new URL(
  '../tools/narrative/voice/checksums.json', import.meta.url))));
assert.deepEqual(Object.values(LINES).filter(line => line.recorded).map(line => line.id).sort(), voiced.sort());
assert.equal(OPENING_LINES.length, opening.length);
for (const [i, cue] of OPENING_LINES.entries()) {
  assert.equal(cue.speaker + '   ' + cue.text, opening[i].speech);
  assert.ok(Math.abs(cue.start - opening[i].start) < .001 && Math.abs(cue.end - opening[i].end) < .001);
}
for (const [id, line] of Object.entries(LINES)) {
  assert.equal(id, line.id);
  assert.equal(line.file, '/audio/narrative/' + id + (voiced.includes(id) ? '.mp3' : '.ogg'));
  assert.ok(line.speaker && line.text && line.direction && line.seconds > 0);
  assert.equal(typeof line.recorded, 'boolean');
}
assert.equal(new Set(Object.values(LINES).map(l => l.file)).size, Object.keys(LINES).length);

{
  const v = visit();
  v.advance(120, {active: false});
  v.advance(180, {active: true, collision: true});
  v.advance(70, {collision: false, unsafe: true});
  v.advance(60, {unsafe: false, paused: true});
  v.advance(90, {paused: false, speed: 0, input: false});
  assert.equal(v.state.elapsed, 0);
  v.advance(20, {speed: -12, input: true});
  v.frame.places.seaApproach = 'hidden';
  v.advance(12);
  assert.deepEqual(v.ids(), ['W01', 'W02']);
  assert.equal(v.events.length, 1);
  assert.equal(v.events[0].type, 'window');
  assert.ok(v.events[0].payload.physical && !v.events[0].payload.final);
  assert.ok(v.transcript[1].at - v.transcript[0].at > 5.6);
  assert.deepEqual(v.state.memories.window, {approach: 'hidden', direction: -1,
    sound: 'sea', road: 'feeder', x: 5, z: 20, heading: .8});
  const back = visit({store: v.store});
  back.frame.places.seaApproach = 'hidden';
  back.advance(250);
  assert.equal(back.events.length, 0);
  assert.equal(back.ids().length, 0);
  back.advance(1500, {speed: 0, input: false});
  assert.ok(back.state.elapsed < 320, 'AFK does not move the story forward');
}

{
  const v = visit();
  v.frame.places.site = site;
  v.advance(44.95, {speed: 12});
  assert.ok(!v.actor.frame.offer);
  assert.equal(v.director.roadsideHint, null);
  v.advance(.05);
  const hint = v.director.roadsideHint;
  assert.deepEqual(hint, {x: site.x, z: site.z});
  v.advance(.05);
  assert.equal(v.actor.frame.offer.id, 'photographer');
  v.actor.phase = 'waiting';
  v.advance(1);
  assert.equal(v.director.roadsideHint, hint);
  assert.equal(v.prepared.length, 0, 'passing a waiting man should not load his voice');
  v.actor.phase = 'approach';
  v.advance(2.5, {speed: 0});
  assert.equal(v.director.roadsideHint, null);
  assert.deepEqual(v.prepared.map(entry => entry.id), ['B03']);
  const start = v.clock;
  v.actor.phase = 'asking';
  v.advance(4.3, {speed: 0});
  v.actor.phase = 'entry';
  v.advance(6.1);
  v.actor.phase = 'riding';
  v.advance(5);
  v.advance(73, {speed: -12});
  assert.equal(v.ids().length, photo.length);
  assert.deepEqual(v.prepared.map(entry => entry.id), v.ids());
  for (const [i, cue] of v.transcript.entries()) {
    assert.ok(cue.at - v.prepared[i].at > 1, cue.id + ' must have a head start');
    const line = LINES[cue.id];
    assert.equal(line.speaker + '   ' + line.text, photo[i].speech);
    assert.ok(Math.abs(line.seconds - (photo[i].end - photo[i].start)) < .01);
    assert.ok(Math.abs(cue.at - start + 8.6 - photo[i].start) < 2, cue.id);
  }
  v.advance(10);
  assert.ok(v.actor.frame.exit, 'requests a safe opportunity after the final pause');
  v.advance(200);
  assert.equal(v.state.ride.id, 'photographer', 'being watched can extend the ride indefinitely');
  assert.deepEqual(v.state.rides, {});
  v.actor.phase = 'departed';
  v.actor.exitStyle = 'unseen';
  v.advance(.05);
  assert.equal(v.prepared.at(-1).id, undefined, 'release any remaining take on departure');
  assert.equal(v.state.ride, null);
  assert.equal(v.state.variants.turnout, site.id);
  assert.ok(v.state.evidence.inconsistent);
  const later = visit({store: v.store});
  assert.equal(later.state.variants.turnout, site.id);
  assert.ok(later.state.rides.photographer);
  assert.equal(later.director.resumeOffer, null);
}

{
  // A phone may deliver five rendered frames per second while simulation
  // time is capped at .1 s. Only active driving earns the first invitation.
  const a = visit();
  const driving = {speed: 9, elapsed: .2};
  a.advance(10, driving, .1);
  a.advance(30, {speed: 0}, .1);
  a.advance(15, {...driving, active: false}, .1);
  a.advance(15, {active: true, paused: true}, .1);
  a.advance(15, {paused: false, collision: true}, .1);
  a.advance(15, {collision: false, grounded: false}, .1);
  assert.ok(Math.abs(a.state.firstDrive - 20) < .001);
  a.director.save();
  const b = visit({store: a.store});
  b.frame.places.site = site;
  b.advance(12.4, driving, .1);
  assert.equal(b.director.roadsideHint, null);
  b.advance(.1, {}, .1);
  assert.equal(b.state.firstDrive, 45);
  assert.ok(b.director.roadsideHint);
  b.actor.phase = 'waiting';
  b.advance(.2, {}, .1);
  b.actor.phase = 'missed';
  b.advance(.1, {}, .1);
  assert.equal(b.director.roadsideHint, null);
  const c = visit({store: b.store, flags: {radio: false, memory: false}});
  c.frame.places.site = site;
  c.advance(45, {speed: 10});
  assert.equal(c.director.roadsideHint, null);
  assert.equal(c.actor.frame.offer, null);
  c.advance(800);
  assert.equal(c.actor.frame.offer.id, 'photographer');
  assert.equal(c.director.roadsideHint, null, 'no repeated nudge on a later offer');
}

{
  const store = storage();
  const old = {...readNarrativeState(), elapsed: 130, distance: 1450, offerAt: 360};
  delete old.firstDrive;
  store.setItem(STORY_KEY, JSON.stringify(old));
  const v = visit({store});
  v.frame.places.site = site;
  v.advance(3, {speed: 0});
  assert.equal(v.director.roadsideHint, null);
  v.advance(.5, {speed: 10});
  assert.equal(v.actor.frame.offer.id, 'photographer');
  assert.ok(v.director.roadsideHint);
  assert.ok(v.state.distance >= old.distance);
  old.offers.photographer = 1;
  old.offerAt = 940;
  store.setItem(STORY_KEY, JSON.stringify(old));
  const passed = visit({store});
  passed.frame.places.site = site;
  passed.advance(300);
  assert.equal(passed.state.offerAt, old.offerAt);
  assert.equal(passed.actor.frame.offer, null);
}

{
  const v = visit();
  v.frame.places.site = site;
  v.advance(361);
  v.actor.phase = 'asking';
  v.advance(.5, {speed: 0});
  v.actor.phase = 'missed';
  v.advance(.1, {speed: 10});
  assert.equal(v.prepared.at(-1).id, undefined, 'release any remaining take when driving away');
  v.actor.phase = 'idle';
  v.advance(470);
  assert.ok(!v.actor.frame.offer && !v.state.rides.photographer);
  assert.equal(v.state.variants.turnout, null);
  assert.equal(v.state.offers.photographer, 1);
}

{
  const v = visit();
  v.frame.places.site = site;
  v.advance(361);
  v.actor.phase = 'riding';
  v.advance(100, {speed: 0});
  v.advance(30, {speed: -1.4});
  v.advance(30, {speed: -14, hazard: true});
  assert.deepEqual(v.ids(), ['B05']);
  v.advance(26.5, {hazard: false});
  assert.equal(v.ids().at(-1), 'B07');
  v.director.dispose();
  const back = visit({store: v.store});
  assert.equal(back.director.resumeOffer.id, 'photographer');
  assert.equal(back.director.resumeOffer.resume, true);
  back.actor.phase = 'riding';
  back.advance(.15);
  assert.deepEqual(back.ids(), ['B07'], 'restart unfinished phrase only');
  back.advance(90);
  back.actor.phase = 'departed';
  back.actor.exitStyle = 'walk';
  back.advance(.05);
  assert.ok(!back.state.evidence.inconsistent, 'a normal safe stop is an ordinary exit');
}
console.log('PASS: manifest, .ass times, early memory, save, offer, refusal, departure, sustained driving silence, watched ride and reload');

{
  // An unloaded character or a too-short braking distance is not an invitation.
  const v = visit();
  v.advance(361);
  v.frame.places.site = site;
  v.actor.phase = 'missed';
  v.advance(.5);
  assert.deepEqual(v.state.offers, {});
  v.actor.phase = 'waiting';
  v.frame.places.site = {...site, id: 'next'};
  v.advance(.5);
  assert.equal(v.actor.frame.offer.site.id, 'next');
  assert.equal(v.state.offers.photographer, 1);
  v.actor.phase = 'missed';
  v.advance(.2);
  assert.ok(v.state.offerAt - v.clock > 479 && v.state.offerAt - v.clock <= 1200);
}

{
  const v = visit();
  v.actor.phase = 'loading';
  v.frame.places.firstBay = site;
  v.advance(45.25, {speed: 12});
  assert.ok(v.director.roadsideHint);
  v.frame.places.firstBay = null;
  v.advance(.1);
  assert.equal(v.director.roadsideHint, null);
  assert.equal(v.actor.frame.offer, null);
  assert.deepEqual(v.state.offers, {});
  v.frame.places.firstBay = {...site, id: 'further', x: 8};
  v.advance(.5);
  assert.equal(v.director.roadsideHint.x, 8);
}

{
  const v = visit({qa: true});
  v.actor.phase = 'riding';
  assert.ok(v.director.qa.pickup('teacher', site));
  v.advance(100);
  assert.deepEqual(v.ids(), ['T01', 'T02', 'T03', 'T04', 'T05', 'T06']);
  assert.ok(v.transcript[3].at - v.transcript[2].at > 16);
  assert.ok(v.actor.frame.exit);
}

{
  const v = visit({qa: true});
  v.actor.phase = 'riding';
  assert.ok(v.director.qa.pickup('reluctant', site));
  v.advance(95);
  assert.deepEqual(v.ids(), ['P01', 'P02', 'P03']);
  v.advance(60, {speed: 0});
  assert.deepEqual(v.ids(), ['P01', 'P02', 'P03']);
  v.advance(70, {speed: -9});
  assert.equal(v.ids().at(-1), 'P08');
  assert.equal(v.actor.frame.exit, false);
  v.advance(50);
  assert.ok(v.actor.frame.exit);
}

{
  const v = visit({qa: true});
  v.actor.phase = 'riding';
  assert.ok(v.director.qa.pickup('hitchhiker', site));
  v.advance(240);
  assert.deepEqual(v.ids(), Array.from({length: 13}, (_, i) => 'H' + String(i + 1).padStart(2, '0')));
  const pause = v.transcript.at(-1).at - v.transcript.at(-2).at - LINES.H12.seconds;
  assert.ok(pause > 30 && pause < 60);
}

{
  const v = visit({qa: true});
  v.actor.phase = 'riding';
  assert.ok(v.director.qa.pickup('fisherman', site));
  v.advance(31);
  assert.deepEqual(v.ids(), ['F01', 'F02']);
  Object.assign(v.frame.places, {houseAhead: true, houseNear: true});
  v.advance(12);
  assert.equal(v.ids().at(-1), 'F03');
  Object.assign(v.frame.places, {houseAhead: false, housePassed: true});
  v.advance(8);
  assert.equal(v.ids().at(-1), 'F04');
  assert.equal(v.state.variants.house, false, 'empty while the lot is in view');
  Object.assign(v.frame.places, {houseNear: false, housePassed: false});
  v.advance(54);
  assert.ok(v.state.variants.house);
  assert.equal(v.ids().at(-1), 'F04');
  v.advance(15);
  assert.equal(v.ids().at(-1), 'F05');
  assert.ok(v.actor.frame.exit);
  v.actor.phase = 'departed';
  v.advance(.05);
  const back = visit({qa: true, store: v.store});
  assert.ok(back.state.variants.house);
  assert.ok(back.director.qa.force('reversal'));
  back.frame.places.site = {...site, roles: ['fisherman']};
  back.advance(1300);
  assert.equal(back.actor.frame.offer.id, 'fisherman');
  back.actor.phase = 'riding';
  back.advance(45);
  assert.deepEqual(back.ids(), []);
  back.frame.places.housePassed = true;
  back.advance(16);
  assert.deepEqual(back.ids(), ['F06', 'F07']);
  back.actor.phase = 'departed';
  back.advance(.15);
  back.actor.phase = 'idle';
  back.advance(1500);
  assert.equal(back.actor.frame.offer, null, 'the return happens only once');
}

{
  // A different road must not cause a false account of the missing house.
  const v = visit({qa: true});
  v.actor.phase = 'riding';
  v.director.qa.pickup('fisherman', site);
  v.advance(280);
  assert.deepEqual(v.ids(), ['F01', 'F02']);
  assert.ok(!v.state.variants.house && v.actor.frame.exit);
}

{
  const v = visit({flags: {radio: false, passenger: false, memory: false}});
  v.advance(1540, {}, .25);
  v.frame.places.cinema = true;
  v.advance(10);
  assert.deepEqual(v.ids(), []);
  v.frame.places.cinema = false;
  v.advance(15);
  v.frame.places.cinema = true;
  v.advance(10);
  assert.deepEqual(v.ids(), ['C01']);
  assert.equal(v.state.variants.bakery, false);
  v.frame.places.cinema = false;
  v.advance(.5);
  assert.equal(v.state.variants.bakery, true);
  v.advance(250);
  v.frame.places.cinema = true;
  v.frame.places.screenFacing = false;
  v.advance(1);
  assert.ok(!v.state.variants.projection);
  v.frame.places.screenFacing = true;
  v.advance(1);
  assert.ok(v.state.variants.projection && !v.state.evidence.inconsistent,
    'An armed screen without a renderer is not a witnessed event');
  assert.equal(v.director.witness('sawAmber'), false);
  assert.equal(v.director.witness('sawFilm'), true);
  assert.equal(v.director.witness('sawFilm'), false);
  assert.ok(v.state.evidence.inconsistent);
  v.frame.places.baths = true;
  v.advance(250);
  assert.ok(v.state.variants.pool);
  v.frame.places.dome = true;
  v.advance(1500, {}, .25);
  assert.ok(v.state.variants.amber);
}
console.log('PASS: invitations, other four riders, red house before/after, once-only return and site variants');

{
  const v = visit({qa: true});
  v.director.qa.force('R05');
  v.advance(16);
  assert.deepEqual(v.ids(), ['R05a', 'R05b', 'R05c', 'R05d']);
  v.advance(5, {speed: -12.2});
  assert.ok(!v.ids().includes('R05e'));
  v.advance(5, {speed: -6});
  assert.equal(v.ids().at(-1), 'R05e');
  v.advance(4, {speed: -10});
  assert.equal(v.ids().at(-1), 'R05f');
  assert.ok(v.state.evidence.observed);
  assert.ok(v.transcript.every(cue => cue.channel === 'radio'));
}
{
  const v = visit();
  v.advance(3052, {}, .25);
  assert.deepEqual(v.ids().slice(-4), ['R05a', 'R05b', 'R05c', 'R05d']);
  assert.ok(!v.state.evidence.observed, 'steady speed alone is not a live reply');
  v.advance(60, {speed: -3, collision: true});
  v.advance(250, {collision: false});
  assert.equal(v.ids().at(-1), 'R05d', 'the speed change in a crash is not a reply');
  v.advance(1, {speed: -11});
  v.advance(6, {speed: -7});
  assert.equal(v.ids().at(-1), 'R05e');
  v.advance(50);
  assert.ok(!v.ids().includes('R05f'), 'no subsequent acceleration');
}
{
  const v = visit({qa: true});
  v.director.qa.force('R05');
  v.advance(35, {speed: 0});
  assert.deepEqual(v.ids(), ['R05a', 'R05b', 'R05c']);
  assert.ok(!v.state.evidence.observed);
}
for (const [view, answer] of [['water', 'R08c'], ['mountains', 'R08d'], [null, 'R08e']]) {
  const v = visit({qa: true});
  v.director.qa.force('R08');
  v.advance(6, {speed: 0});
  v.frame.places.view = view;
  v.advance(10);
  assert.deepEqual(v.ids(), ['R08a', 'R08b', answer]);
  assert.ok(v.state.evidence.observed);
}
{
  const v = visit({qa: true});
  v.director.qa.force('R08');
  v.advance(6, {speed: 0});
  v.advance(10, {speed: 8});
  assert.deepEqual(v.ids(), ['R08a', 'R08b']);
  assert.ok(!v.state.evidence.observed);
}
console.log('PASS: live slowing and subsequent acceleration, unmatched silence and actual view choices');

// Natural eligibility, no forcing. Drive inland, pass through a community,
// slow down, park intentionally, then discover a road never taken before.
{
  const v = visit();
  const until = seconds => v.advance(seconds - v.clock, {}, .25);
  until(1300);
  assert.deepEqual(v.ids(), ['R01a', 'R01b', 'R01c', 'W01', 'W02', 'R02a', 'R02b', 'R02c', 'R02d']);
  assert.equal(v.events.length, 0, 'inland recording reserves the actual window');
  v.frame.places.community = true;
  until(1510);
  assert.ok(v.state.heard.R03);
  v.frame.places.community = false;
  until(3017);
  assert.ok(v.state.heard.R04 && v.state.evidence.relationship);
  assert.equal(v.ids().at(-1), 'R05d');
  v.advance(4, {speed: -8});
  v.advance(8, {speed: -14});
  assert.ok(v.state.heard.R05 && v.state.evidence.observed);
  until(3410);
  v.frame.places.view = 'mountains';
  v.frame.climate = {weatherAmount: .8, cloudCover: .93, mist: -.2, warmth: 2.3, wind: .5};
  v.advance(31, {speed: 0, driving: false, input: false});
  assert.equal(v.ids().at(-1), 'R08d');
  v.frame.places.view = null;
  v.frame.speed = 13;
  v.frame.input = true;
  until(4820);
  assert.ok(!v.state.evidence.independent, 'elapsed time is insufficient');
  v.frame.places.road = 'other';
  until(4860);
  assert.equal(v.ids().at(-1), 'R06d');
  until(5260);
  assert.equal(v.ids().at(-1), 'R07c');
  assert.equal(v.state.phase, 'independence');
  until(5410);
  assert.equal(v.state.phase, 'deterioration');
  assert.ok(v.state.duration >= 900 && v.state.duration <= 1500);
  assert.ok(!v.state.rides.photographer && !v.state.variants.amber);
  v.advance(v.state.duration / 2, {}, .25);
  assert.ok(v.state.decline > .49 && v.state.decline < .55);
  const decline = v.state.decline;
  v.advance(1200, {active: false}, .25);
  assert.equal(v.state.decline, decline);
  v.advance(v.state.duration / 2 + 40, {active: true}, .25);
  assert.deepEqual(v.ids().slice(-5), ['D01', 'D02', 'D03', 'D04', 'D05']);
  assert.equal(v.state.phase, 'disconnection');
  assert.ok(v.state.decline === 1 && !v.state.reversed);
  assert.equal(v.events.at(-1).type, 'disconnect');
  assert.equal(v.state.memories.place.road, 'feeder');
  assert.equal(v.state.memories.place.view, 'mountains');
  assert.equal(v.state.memories.place.weatherAmount, .8);
  assert.equal(v.state.memories.place.cloudCover, .93);
  assert.equal(v.state.memories.place.mist, 0);
  assert.equal(v.state.memories.place.warmth, 1);
  assert.ok(!('wind' in v.state.memories.place));
  assert.deepEqual(readNarrativeState(v.store).memories.place, v.state.memories.place);

  const back = visit({store: v.store});
  assert.equal(back.state.phase, 'disconnection');
  assert.ok(back.director.restart());
  assert.ok(!back.director.restart());
  assert.equal(back.state.phase, 'reversal');
  assert.equal(back.events[0].payload.place.view, 'mountains');
  back.advance(16);
  assert.equal(back.state.decline, 0);
  back.advance(240);
  back.frame.places.seaApproach = 'home';
  back.advance(3);
  assert.ok(back.events.at(-1).type === 'window' && back.events.at(-1).payload.final);
  back.advance(25);
  assert.equal(back.state.finale.stage, 'credits', 'the title does not finish the roll');
  assert.equal(back.events.at(-1).type, 'credits');
  back.advance(24);
  assert.equal(back.state.phase, 'continued');
  back.director.save();
  const forever = visit({store: back.store});
  forever.frame.places.seaApproach = 'home';
  forever.advance(1800, {}, .25);
  assert.ok(forever.state.reversed && forever.state.phase === 'continued');
  assert.deepEqual(forever.ids(), []);
  assert.deepEqual(forever.events, []);
}

// Alternate evidence. Never visit a town or a new road, and never encounter
// a passenger. Looking out at a parked view and later turning back suffice.
{
  const v = visit();
  v.advance(2950, {}, .25);
  v.advance(80, {speed: 0, input: false}, .25);
  v.advance(10, {speed: 4, input: true}, .25);
  v.advance(45, {speed: 0, input: false}, .25);
  assert.ok(v.state.heard.R08 && v.state.evidence.observed);
  v.frame.places.direction = 1;
  v.advance(2450, {speed: 12, input: true}, .25);
  assert.ok(v.state.heard.R07 && !v.state.heard.R06 && !v.state.heard.R03);
  assert.equal(v.state.phase, 'deterioration');
}

{
  const v = visit();
  v.advance(4 * 3600, {}, .25);
  assert.ok(!v.state.evidence.independent && !v.state.evidence.observed);
  assert.ok(v.state.decline === 0 && v.state.phase !== 'disconnection');
  assert.deepEqual(v.events, []);
}

{
  const v = visit();
  v.frame.places.seaApproach = 'original';
  v.advance(45);
  assert.equal(v.events.length, 1);
  v.frame.places.seaApproach = null;
  v.advance(2980, {}, .25);
  v.advance(5, {speed: -6});
  v.advance(5, {speed: -12});
  v.frame.places.direction = 1;
  v.advance(2750, {}, .25);
  assert.equal(v.state.phase, 'deterioration');
  v.advance(1600, {}, .25);
  v.director.restart();
  v.frame.places.seaApproach = 'different';
  v.advance(260, {}, .25);
  assert.equal(v.events.at(-1).type, 'restart');
  v.frame.places.seaApproach = 'original';
  v.frame.places.direction = -1;
  v.advance(2);
  assert.equal(v.events.at(-1).type, 'window');
  assert.ok(v.events.at(-1).payload.final);
  assert.equal(v.transcript.filter(c => c.id === 'W01').length, 1);
}
console.log('PASS: two natural paths, inland and repeat-route evidence, paced decline, restart, final approach and continued driving');

{
  const store = storage();
  store.setItem('journal', 'existing player data');
  const real = visit({store});
  real.advance(123);
  real.director.save();
  assert.equal(real.director.qa, undefined);
  const before = store.getItem(STORY_KEY);
  const trial = visit({store, qa: true});
  assert.equal(trial.state.elapsed, 0);
  assert.ok(trial.director.qa.force('disconnect'));
  assert.equal(readNarrativeState(store, true).phase, 'disconnection');
  assert.equal(store.getItem(STORY_KEY), before);
  assert.ok(!readNarrativeState(store).reversed);
  trial.director.qa.reset();
  assert.equal(readNarrativeState(store, true).elapsed, 0);
  assert.equal(store.getItem('journal'), 'existing player data');
  trial.director.qa.advance(420);
  assert.equal(trial.director.qa.inspect().elapsed, 420);
  assert.ok(trial.director.qa.variant('turnout', 'wharf'));
  assert.ok(trial.director.qa.preview('B03'));
  assert.ok(!trial.director.qa.preview('never'));
  assert.deepEqual(trial.ids(), ['B03']);
  assert.equal(store.getItem(STORY_KEY), before);
  const off = visit({store, flags: {narrative: false}});
  off.advance(4000, {}, .25);
  off.director.dispose();
  assert.ok(!off.actor.frame && !off.director.qa);
  assert.deepEqual(off.ids(), []);
  assert.equal(store.getItem(STORY_KEY), before);
}

{
  const v = visit({flags: {intro: false, radio: false, variants: false, passenger: false,
    memory: false, ending: false}});
  Object.assign(v.frame.places, {site, seaApproach: 'bay', baths: true, cinema: true, dome: true});
  v.advance(7500, {}, .25);
  assert.deepEqual(v.ids(), []);
  assert.deepEqual(v.events, []);
  assert.equal(v.state.decline, 0);
  assert.ok(!v.state.variants.turnout && !v.actor.frame);
  assert.equal(v.state.memories.window, null);
}

{
  const v = visit();
  v.frame.places.site = site;
  v.advance(361);
  v.actor.phase = 'riding';
  v.advance(10);
  v.director.save();
  const before = v.store.getItem(STORY_KEY);
  const off = visit({store: v.store, flags: {passenger: false}});
  off.advance(30);
  off.director.dispose();
  assert.equal(off.director.resumeOffer, null);
  assert.equal(v.store.getItem(STORY_KEY), before);
  assert.ok(visit({store: v.store}).director.resumeOffer);
}

{
  const v = visit();
  v.advance(220, {speed: -8, input: false});
  assert.ok(v.state.elapsed < 46, 'no indefinite rolling AFK time');
  for (let i = 0; i < 200; i++) {
    v.frame.places.road = 'road-' + i;
    v.advance(6, {input: true}, .25);
  }
  v.director.save();
  assert.equal(v.state.memories.roads.length, 32);
  assert.ok(v.store.getItem(STORY_KEY).length < 16384);
  assert.equal(readNarrativeState(v.store).memories.roads.length, 32);
  const old = JSON.parse(v.store.getItem(STORY_KEY));
  delete old.memories.roads[0].weatherAmount;
  v.store.setItem(STORY_KEY, JSON.stringify(old));
  assert.equal(readNarrativeState(v.store).memories.roads[0].weatherAmount, .55);
  for (const broken of ['{', 'x'.repeat(65537), '{"version":9}', '{"version":1}', 'null']) {
    v.store.setItem(STORY_KEY, broken);
    assert.equal(visit({store: v.store}).state.elapsed, 0);
  }
  const local = visit({store: {getItem() { throw Error('denied'); }, setItem() { throw Error('full'); }}});
  local.advance(90);
  assert.ok(local.state.elapsed > 89);
}
console.log('PASS: isolated QA controls, flags, existing saves, bounded 32-road cache and unavailable storage');

// ARC06. Memory and ending switches are independent. Deferred glass and
// credits remain one continuous saved moment even across comparison drives.
const shore={road:'coast',direction:1,seaApproach:'bay'};
for(const memory of [false,true])for(const ending of [false,true]){
  const flags={memory,ending,radio:false,passenger:false};
  const v=visit({flags});
  v.advance(38,{places:shore,speed:10},.1);
  assert.deepEqual(v.ids(),memory?['W01','W02']:[]);
  assert.equal(v.events.length,memory?1:0);
  assert.equal(!!v.state.memories.window,memory);
  Object.assign(v.state,{elapsed:6000,quietUntil:0,
    evidence:{relationship:true,observed:true,independent:true,attachment:true}});
  v.advance(1600,{places:{road:'land'}},.25);
  assert.equal(v.state.phase==='disconnection',ending);
  assert.equal(v.director.restart(),ending);
  if(!ending){
    assert.equal(v.state.decline,0);
    assert.ok(!v.state.heard.farewell);
    continue;
  }
  v.advance(310,{places:shore},.25);
  assert.equal(v.events.filter(e=>e.type==='credits').length,memory?1:0);
  assert.equal(v.state.phase,memory?'continued':'reversal');
  v.director.save();
  const back=visit({store:v.store});
  back.advance(65,{places:shore},.1);
  assert.deepEqual(back.events.map(e=>e.type),memory?[]:['window','credits']);
  assert.deepEqual(back.ids(),[]);
  assert.equal(back.state.phase,'continued');
  if(!memory)assert.ok(back.events[0].payload.final);
}
for(const age of [5,31]){
  const v=visit();
  Object.assign(v.state,{elapsed:8200,reversedAt:7400,reversed:true,phase:'reversal'});
  v.advance(age,{places:shore},.1);
  v.director.save();
  const before=v.store.getItem(STORY_KEY), {stage,age:offset}=v.state.finale;
  assert.equal(stage,age===5?'window':'credits');
  for(const flags of [{memory:false},{ending:false},{memory:false,ending:false}]){
    const off=visit({store:v.store,flags});
    off.advance(620,{places:shore},.25);
    off.director.dispose();
    assert.equal(off.state.phase,'reversal');
    assert.deepEqual(off.ids(),[],'no early dialogue in a suspended ending');
    assert.deepEqual(off.events,[]);
    assert.equal(v.store.getItem(STORY_KEY),before);
  }
  const back=visit({store:v.store});
  back.advance(72,{places:shore},.1);
  assert.equal(back.events[0].payload.offset,offset);
  assert.deepEqual(back.events.map(e=>e.type),stage==='window'?['window','credits']:['credits']);
  assert.equal(back.state.phase,'continued');
  const again=visit({store:v.store});
  again.advance(620,{places:shore},.25);
  assert.deepEqual(again.ids(),[]);
  assert.deepEqual(again.events,[]);
}

// SEA01. A short remaining approach can still fit the glass after an
// inland recording. It cannot fit the entire line plus the glass.
{
  const v=visit({flags:{radio:false}});
  v.state.elapsed=910;
  v.advance(19,{places:{...shore,seaCanStart:false,seaCanOpen:true}});
  assert.deepEqual(v.ids(),[]);
  v.advance(17,{places:{road:'inland'}});
  assert.deepEqual(v.ids(),['W01','W02']);
  v.advance(250,{places:{...shore,seaCanStart:false,seaCanOpen:false}});
  assert.deepEqual(v.events,[]);
  v.advance(1,{places:{...shore,seaCanStart:false,seaCanOpen:true}});
  assert.deepEqual(v.events.map(e=>e.type),['window']);
}
{
  const v=visit({flags:{radio:false}});
  v.state.elapsed=70;
  v.advance(6,{places:{...shore,seaCanStart:true,seaCanOpen:true}});
  v.advance(7,{places:{...shore,seaCanStart:false,seaCanOpen:false}});
  assert.deepEqual(v.ids(),['W01','W02']);
  assert.deepEqual(v.events,[],'no late physical opening after acceleration');
  v.advance(250,{places:shore});
  assert.deepEqual(v.events.map(e=>e.type),['window']);
}
console.log('PASS: memory and ending combinations, deferred finale, cross-flag resumes and short coast approaches');
