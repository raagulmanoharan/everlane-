import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as THREE from 'three';
import {createWeatherGlass} from '../src/glass.js';
import {createDrivingAudio} from '../src/drive-audio.js';
import {createIgnition, readyAt} from '../src/ignition.js';
import {BEATS, createOpening, openingCue} from '../src/narrative/opening.js';
import {OPENING_LINES,LINES} from '../src/narrative/v6-lines.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url));
const specs = JSON.parse(read('public/assets/uploaded-car-surfaces.json'));
const eye = new THREE.Vector3(.4, 1.27803493, -.15370193);
test('V6 timed script and production labels match all quotes, in order',()=>{
  const source=String(read('docs/elsewhere-narrative/STORY_MODE_V6.md'));
  const words=Array.from(source.matchAll(/^> \*\*(.+?)\*\* “(.+?)”/gm),m=>m.slice(1,3));
  assert.equal(words.length,122);
  assert.deepEqual(Object.values(LINES).map(l=>[l.speaker,l.text]),words);
  assert.equal(OPENING_LINES.length,15);
  assert.deepEqual(BEATS,[0,10.45,13.78,23.42,30.21,40.87,45]);
  let last=0;
  for(const cue of OPENING_LINES){
    assert(cue.start>last);
    assert.equal(openingCue(cue.start).line.id,cue.id);
    assert.equal(openingCue(cue.end).line,undefined);
    last=cue.end;
  }
  assert.equal(openingCue(9.5).shade,1);
  assert.equal(openingCue(12).shade,0);
  assert.equal(openingCue(34).line,undefined);
  assert.equal(openingCue(39).caption,"I think I'd recognise it if I saw it.");
  assert.equal(openingCue(39).title,0);
  assert.equal(openingCue(42).title,1);
  assert.equal(openingCue(45).title,0);
});

function fixture({view = 'cockpit', mode = 'Auto', still = false} = {}) {
  const layer = {
    dataset: {}, focus() {}, toggleAttribute() {}, setAttribute() {}, remove() {},
    children: [{style: {}}, {style: {}}, new EventTarget()]
  };
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), {createElement: () => layer, hidden: false});
  const app = {append() {}, classList: {add() {}, remove() {}}};
  const audio = createDrivingAudio({contextFactory: () => null});
  let cranks = 0, priorMix;
  const turn = audio.startEngine;
  audio.startEngine = () => { cranks++; return turn(); };
  const phrases = [], prepared = [], offsets = [], effects = [], finishes = [];
  const sound = {
    opening(time) { priorMix = time; },
    say(line, channel, offset) { phrases.push(line.id); offsets.push(offset); },
    prepare(line) { if (line && line.id !== prepared.at(-1)) prepared.push(line.id); },
    fx(name, level = 1) { effects.push([name, level]); },
    cancel() {}, stop() {}
  };
  const glass = createWeatherGlass();
  glass.attachWipers(specs.wipers.map(def => ({...def, group: new THREE.Group()})), specs.windshield);
  glass.setWiperMode(mode);
  glass.onWipe=(back,duration)=>effects.push([back?'return':'wipe',duration]);
  let grip = 0, cuts = 0;
  const cockpit = {glazing: glass, reachKey(amount) { grip = amount; }};
  const film = createOpening({
    app, audio, sound, cockpit,
    getView: () => view, setView(next) { view = next; cuts++; },
    reducedMotion: {matches: still}, cut() { cuts++; }, finish: event => finishes.push(event)
  });
  const camera = new THREE.PerspectiveCamera(76, 16 / 9, .095, 48000), car = new THREE.Group();
  const pose = () => {
    if (view === 'cockpit') camera.position.copy(eye);
    else camera.position.set(0, 2.08, 6.6);
    camera.position.applyQuaternion(car.quaternion).add(car.position);
    camera.rotation.set(view === 'cockpit' ? -.248 : -.08, 0, 0);
    camera.quaternion.premultiply(car.quaternion);
    camera.near = view === 'cockpit' ? .095 : .28;
    camera.fov = view === 'cockpit' ? 76 : 58;
    film.frame(camera, car);
    return [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov];
  };
  return {
    film, layer, glass, audio, car, camera, pose, phrases, prepared, offsets, effects, finishes,
    get cranks() { return cranks; }, get view() { return view; }, get mix() { return priorMix; },
    get grip() { return grip; }, get cuts() { return cuts; },
    tick(dt) {
      film.advance(dt);
      pose();
      glass.update(0, dt, {rainIntensity: 0});
    },
    close() {
      film.dispose();
      audio.dispose();
      glass.dispose();
      delete globalThis.document;
      delete globalThis.window;
    }
  };
}

test('full film uses six camera marks, never cranks, restores rain and wipers and lands on the live chase view',()=>{
  for(const hz of [24,60]){
    const f=fixture({view:'third-person',mode:'Low'});
    try{
      const live=f.pose();
      f.film.start();
      const seen=new Set();
      for(let i=0;i<=45*hz;i++){
        f.tick(1/hz);
        const {beat}=f.film.state;
        seen.add(beat);
        if(beat===2||beat===4){
          assert(f.film.cabin);
          assert(f.camera.position.y>1&&f.camera.position.y<1.3);
          if(beat===2)assert(f.camera.position.x<0);
          else{
            // Driver-side eye, looking across the empty near seat. The
            // shoulder and the rain-streaked pane both stay in frame.
            assert(f.camera.position.x>.12&&f.camera.position.x<.25);
            assert(f.camera.getWorldDirection(new THREE.Vector3()).x<-.93);
            const seat=new THREE.Vector3(-.41,1.03,.27).project(f.camera);
            assert(Math.abs(seat.x)<.9&&Math.abs(seat.y)<.85&&Math.abs(seat.z)<1);
          }
        }
        if(beat===3)assert(f.camera.position.z>6);
        if(beat===5)assert(f.camera.position.z< -2);
        if(beat===6)assert.deepEqual(f.pose(),live);
      }
      assert.equal(seen.size,6);
      assert.equal(f.cranks,0);
      assert.equal(f.audio.ignitionTime(),-1);
      assert.equal(f.glass.state.wiperMode,'Low');
      assert.deepEqual(f.phrases,OPENING_LINES.map(l=>l.id));
      assert.deepEqual(f.effects.map(x=>x[0]),['chair','page','drop','wipe']);
      assert.deepEqual(f.finishes,[{replay:false,skipped:false,seconds:45}]);
    }finally{f.close();}
  }
});

test('a stalled renderer cannot swallow the interview or leave a live timer after skip', t => {
  const f = fixture();
  try {
    let now = 0, callback;
    t.mock.method(performance, 'now', () => now);
    window.setInterval = (fn, ms) => {
      assert.equal(ms, 40);
      assert.equal(callback, undefined);
      callback = fn;
      return 1;
    };
    window.clearInterval = handle => { assert.equal(handle, 1); callback = undefined; };
    f.film.start();
    f.film.tick();
    // No animation frames. Also block the JS thread across one whole line.
    for (let n = 1; n <= 1200 && f.film.active; ++n) {
      now += n === 51 ? 8700 : 40;
      callback();
      if (n === 75) {
        window.dispatchEvent(new Event('blur'));
        const held = f.film.time;
        now += 60000;
        callback();
        assert.equal(f.film.time, held);
        window.dispatchEvent(new Event('focus'));
      }
    }
    assert.deepEqual(f.phrases, OPENING_LINES.map(line => line.id));
    assert(f.offsets.every(offset => offset === 0));
    assert.equal(callback, undefined);
    assert.deepEqual(f.finishes, [{replay: false, skipped: false,seconds:45}]);
    f.film.start({replay: true});
    f.film.tick();
    assert(callback);
    f.film.skip();
    assert.equal(callback, undefined);
  } finally { f.close(); }
});

test('the readiness gate primes only the first take, then a single next take follows the picture', () => {
  const f = fixture();
  try {
    assert.deepEqual(f.prepared, []);
    f.film.prepare();
    assert.deepEqual(f.prepared, ['opening01']);
    assert.deepEqual(f.phrases, []);
    f.film.start();
    f.tick(1.83);
    assert.deepEqual(f.phrases, ['opening01']);
    assert.deepEqual(f.prepared, ['opening01', 'opening02']);
    f.tick(4.66);
    assert.deepEqual(f.phrases, ['opening01', 'opening03']);
    assert.deepEqual(f.prepared, ['opening01', 'opening02', 'opening04']);
    assert(Math.abs(f.offsets[1] - .21) < .001, 'seek after a long stall');
    f.film.skip();
    f.tick(23);
    assert.equal(f.phrases.length, 2);
  } finally { f.close(); }
});

test('skip every phrase and beat, replay repeatedly and discard stale buttons', () => {
  const f = fixture({view: 'third-person', mode: 'Low'});
  try {
    const times = [0, ...BEATS.slice(1, -1), ...OPENING_LINES.map(line => line.start), 24.51, 27.33, 31.97];
    for (const time of times) {
      const before = f.cranks;
      assert(f.film.start({replay: true}));
      assert.equal(f.film.start(), false);
      f.tick(time);
      f.layer.children[2].dispatchEvent(new Event('click'));
      f.film.skip();
      f.film.advance(2);
      assert.equal(f.film.active, false);
      assert.equal(f.camera.far, 48000);
      assert.equal(f.grip, 0);
      assert.equal(f.mix, null);
      assert.equal(f.view, 'third-person');
      assert.equal(f.glass.state.wiperMode, 'Low');
      f.glass.update(0, 0);
      assert.equal(f.glass.material.glassUniforms.glassRain.value, 0);
      assert.equal(f.audio.ignitionTime(),-1);
      assert.equal(f.cranks,before);
    }
    assert.equal(f.finishes.length, times.length);
    assert(f.finishes.every(result => result.skipped && result.replay));
  } finally { f.close(); }
});

test('a parked cockpit replay uses the side pane, but skip returns the driver to their chosen view', () => {
  const f = fixture({view: 'cockpit'});
  try {
    f.film.start({replay: true});
    f.tick(26.5);
    assert.equal(f.view, 'third-person');
    assert(f.film.cabin && f.camera.position.z < .2);
    f.film.skip();
    assert.equal(f.view, 'cockpit');
    assert.deepEqual(f.finishes, [{replay: true, skipped: true,seconds:26.5}]);
  } finally { f.close(); }
});

test('a background tab and a blurred window hold both clocks and cannot replay the starter', () => {
  const f = fixture();
  try {
    f.film.start();
    f.tick(24.5);
    window.dispatchEvent(new Event('blur'));
    const elapsed = f.audio.ignitionTime();
    document.hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    f.film.advance(4);
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    f.film.advance(2);
    assert.equal(f.audio.ignitionTime(), elapsed);
    assert.equal(f.film.time, 24.5);
    window.dispatchEvent(new Event('focus'));
    f.film.advance(38);
    assert.equal(f.film.time, 24.5);
    f.film.advance(.25);
    assert.equal(f.film.time, 24.75);
    assert.equal(f.cranks,0);
    f.film.advance(21);
    assert.equal(f.view, 'third-person');
    assert.equal(f.glass.state.wiperMode, 'Auto');
    assert.equal(f.finishes.length, 1);
  } finally { f.close(); }
});

test('a starter decoded during an intentional hold can queue once, and never after skip', async () => {
  for (const mode of ['hold', 'skip', 'ordinary', 'closed']) {
    let resolve, starts = 0, stops = 0;
    const context = {
      state: 'running',
      decodeAudioData: () => new Promise(done => { resolve = done; }),
      createBufferSource: () => ({connect() {}, start() { starts++; }, stop() { stops++; }})
    };
    const ignition = createIgnition(() => 0, async () => ({ok: true, arrayBuffer: () => new ArrayBuffer(2)}));
    const pending = ignition.begin(context, {}, mode === 'ordinary' ? undefined : () => true);
    await new Promise(done => setImmediate(done));
    context.state = mode === 'closed' ? 'closed' : 'suspended';
    if (mode === 'skip') ignition.finish();
    resolve({});
    await pending;
    context.state = 'running';
    await ignition.begin(context, {});
    assert.equal(starts, Number(mode === 'hold'));
    ignition.finish();
    assert.equal(stops, starts);
    assert(ignition.elapsed() >= readyAt);
  }
});

test('reduced motion retains the real stationary camera for the whole interview', () => {
  const f = fixture({view: 'third-person', still: true});
  try {
    const parked = f.pose();
    f.film.start();
    for (const t of [1, 5, 12, 15.8, 17, 22.5, 25, 29, 31.9, 32, 41, 45]) {
      f.tick(t - f.film.time);
      assert.deepEqual(f.pose(), parked);
      assert(!f.film.cabin);
    }
    assert.equal(f.cranks,0);
    assert.equal(f.finishes.length, 1);
  } finally { f.close(); }
});
