import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createDriver} from '../src/driver.js';
import {createWeatherGlass} from '../src/glass.js';
import {createDrivingAudio} from '../src/drive-audio.js';
import {createIgnition, readyAt} from '../src/ignition.js';
import {BEATS, createOpening, openingCue} from '../src/narrative/opening.js';
import {OPENING_LINES} from '../src/narrative/lines.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url));
const specs = JSON.parse(read('public/assets/uploaded-car-surfaces.json'));
const eye = new THREE.Vector3(.4, 1.27803493, -.15370193);
const seconds = stamp => stamp.split(':').reduce((time, part) => time * 60 + Number(part), 0);

test('one 32-second take keeps the timing of the original beats and both V3 replies', () => {
  const lengths = Array(8).fill(0);
  for (let frame = 0; frame < 768; frame++) lengths[openingCue(frame / 24).beat - 1]++;
  assert.deepEqual(lengths, [120, 120, 72, 72, 192, 60, 60, 72]);
  const reference = ['Opening','Opening-V3']
    .flatMap(name => String(read('docs/elsewhere-narrative/'+name+'.ass')).split('\n'))
    .filter(row => row.startsWith('Dialogue:') && row.includes(',Caption,'));
  assert.equal(reference.length,13);
  assert.equal(OPENING_LINES.length, reference.length);
  assert.equal(openingCue(26).line.text,'Where were you going?');
  assert.equal(openingCue(29).line.text,'I think I’d recognise it if I saw it.');
  const changes = JSON.parse(read('docs/elsewhere-narrative/Opening-trial.json'));
  reference.forEach((row, index) => {
    const [, start, end] = row.split(',');
    const line = OPENING_LINES[index];
    const change = changes[line.id];
    assert.equal(line.start, change?.start ?? seconds(start));
    assert.equal(line.end, change?.end ?? seconds(end));
    assert(row.trim().endsWith(line.speaker + '   ' + (change?.replaces ?? line.text)));
    if (change) assert.equal(line.text, change.text);
    assert.equal(openingCue(line.start).line, line);
    assert.equal(openingCue(line.end).line, undefined);
  });
  assert.equal(openingCue(0).shade, 1);
  assert.equal(openingCue(2).shade, 0);
  assert.equal(openingCue(24).rain, 1);
  assert.equal(openingCue(32).rain, 0);
  assert.equal(openingCue(29).caption, 'I think…');
  assert.equal(openingCue(29.22).caption, 'I’d recognise it if I saw it.');
  assert.equal(openingCue(29).title, 0);
  assert.equal(openingCue(30).title, 1);
  assert.equal(openingCue(32).title, 0);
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

test('muted opening uses one real stroke including the wiping mask, crank, held road and handoff', () => {
  for (const view of ['cockpit', 'third-person']) {
    const f = fixture({view, mode: 'Intermittent'});
    try {
      f.car.position.set(-8903.12, 57.292, 217.415);
      f.car.rotation.set(.041, -1.44, .013);
      const position = f.car.position.clone(), orientation = f.car.quaternion.clone();
      f.film.start();
      let peak = 0;
      for (let frame = 1; frame <= 1920; frame++) {
        const t = frame / 60;
        f.tick(t - f.film.time);
        const {beat} = f.film.state;
        assert.equal(f.camera.far, 48000);
        assert.equal(f.cuts, 1, 'only the incoming menu frame resets motion');
        assert.equal(f.view, 'third-person');
        if (t < 26.5) assert.equal(f.glass.sweep, 0);
        if (t < 24.35) assert.equal(f.cranks, 0);
        if (t >= 24.35) assert.equal(f.cranks, 1);
        if (t <= 23.75 || t >= 26.09) assert.equal(f.grip, 0);
        else if (t >= 24.31 && t <= 25.44) assert.equal(f.grip, 1);
        else assert(f.grip > 0 && f.grip < 1);
        if (beat === 7) peak = Math.max(peak, f.glass.sweep);
        if (frame === 1635) {
          const track = f.glass.material.glassUniforms.glassSweep.value.image.data;
          assert(track.some(n => n < 20));
          assert(f.glass.state.wiperMeshAngles.every(angle => angle < -1.1));
        }
      }
      assert.equal(f.film.active, false);
      assert.equal(f.view, 'third-person');
      assert.equal(f.mix, null);
      assert.equal(f.glass.state.wiperCycles, 1);
      assert.equal(f.glass.state.wiperMode, 'Intermittent');
      assert.equal(f.glass.state.wetness, 0);
      assert.equal(f.glass.material.glassUniforms.glassRain.value, 0);
      assert(peak > 1.30);
      assert.deepEqual(f.phrases, OPENING_LINES.map(line => line.id));
      assert.deepEqual(f.prepared, f.phrases);
      assert(f.offsets.every(seek => seek === 0));
      assert.deepEqual(f.effects, [['record', .60], ['breath', .23], ['drop', .29],
        ['fabric', .36], ['key', .58], ['wipe', 1.43 * .535], ['return', 1.43 - 1.43 * .535]]);
      assert.deepEqual(f.finishes, [{replay: false, skipped: false}]);
      assert(f.audio.ignitionTime() >= readyAt);
      assert(f.car.position.equals(position) && f.car.quaternion.equals(orientation));
    } finally { f.close(); }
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
    for (let n = 1; n <= 850 && f.film.active; ++n) {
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
    assert.deepEqual(f.finishes, [{replay: false, skipped: false}]);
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
    assert.deepEqual(f.prepared, ['A01']);
    assert.deepEqual(f.phrases, []);
    f.film.start();
    f.tick(.26);
    assert.deepEqual(f.phrases, ['A01']);
    assert.deepEqual(f.prepared, ['A01', 'A02']);
    f.tick(4.5);
    assert.deepEqual(f.phrases, ['A01', 'A03']);
    assert.deepEqual(f.prepared, ['A01', 'A02', 'A04']);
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
      assert(f.audio.ignitionTime() >= readyAt);
      assert.equal(f.cranks - before, Number(time >= 24.35 && time < 26.5));
    }
    assert.equal(f.finishes.length, times.length);
    assert(f.finishes.every(result => result.skipped && result.replay));
  } finally { f.close(); }
});

test('a parked cockpit replay reaches the rear glass, but skip returns the driver to their chosen view', () => {
  const f = fixture({view: 'cockpit'});
  try {
    f.film.start({replay: true});
    f.tick(26.5);
    assert.equal(f.view, 'third-person');
    assert(f.camera.position.z > 1.7);
    f.film.skip();
    assert.equal(f.view, 'cockpit');
    assert.deepEqual(f.finishes, [{replay: true, skipped: true}]);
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
    assert.equal(f.cranks, 1);
    f.film.advance(10);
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

test('the camera crosses only the two real panes and never hides the driver', async () => {
  // Embedded images need no decoding to ray-test the original mesh and skin.
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({width: 1, height: 1, close() {}});
  async function load(file) {
    const bytes = read('public/assets/' + file);
    const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
  }
  const cabin = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  const sedan = await load('uploaded-car.glb');
  sedan.scene.traverse(node => { if (node.isMesh) node.material.side = THREE.DoubleSide; });
  cabin.add(sedan.scene);
  const driver = await createDriver({
    cabin, camera, steering: specs.steering, asset: await load('anonymous-driver/model.glb')
  });
  cabin.updateMatrixWorld(true);
  const f = fixture({view: 'third-person'});
  const ray = new THREE.Raycaster();
  const panes = [];
  const head = driver.eye.clone().add(new THREE.Vector3(0, -.053, .005));
  const direction = new THREE.Vector3(), ndc = new THREE.Vector3();
  let minHead = Infinity;
  try {
    f.film.start();
    f.tick(7.5);
    const from = f.camera.position.clone();
    // Continuous segment sweeps catch thin triangles even between samples.
    for (let i = 1; i <= 84; ++i) {
      f.tick(.25);
      const at = f.camera.position;
      minHead = Math.min(minHead, at.distanceTo(head));
      direction.subVectors(at, from);
      ray.far = direction.length();
      ray.set(from, direction.normalize());
      for (const hit of ray.intersectObject(cabin, true)) {
        assert.equal(hit.object.name, 'Weather_Glass', 'camera flew through ' + hit.object.name);
        panes.push(hit.point.z);
      }
      if (i === 39) {
        for (const instrument of ['radio', 'tachometer']) {
          ndc.fromArray(specs.surfaces[instrument].center).project(f.camera);
          assert(Math.max(Math.abs(ndc.x), Math.abs(ndc.y)) < .98, instrument);
        }
      }
      from.copy(at);
    }
    assert.equal(panes.length, 2);
    assert(panes[0] < -.55 && panes[1] > 1.1);
    assert(minHead > .42, 'the external head cull radius must never be entered');
    console.log({panes, minHead});
  } finally {
    f.close();
    delete globalThis.self;
    delete globalThis.createImageBitmap;
  }
});

test('continuous pullback at film and display cadences, with a zero-speed landing and no intermediate resets', () => {
  for (const [fps, aspect, replay] of [[24, 16 / 9, false], [60, 21 / 9, false], [60, .68, true]]) {
    const f = fixture({view: 'third-person'});
    try {
      f.camera.aspect = aspect;
      f.car.position.set(-18001, 187, 24007);
      f.car.rotation.set(.06, -.78, .026);
      const inv = f.car.quaternion.clone().invert();
      const local = () => f.camera.position.clone().sub(f.car.position).applyQuaternion(inv);
      f.film.start({replay});
      f.pose();
      let last = local(), orientation = f.camera.quaternion.clone(), angle = f.camera.fov;
      let fastest = 0, rotation = 0, lastMoving = 0;
      assert(last.z < (replay ? -2.25 : -18));
      for (let frame = 1; frame <= fps * 32; ++frame) {
        const t = frame / fps;
        f.tick(t - f.film.time);
        const now = local();
        const velocity = last.distanceTo(now) * fps;
        fastest = Math.max(fastest, velocity);
        rotation = Math.max(rotation, orientation.angleTo(f.camera.quaternion) * fps);
        assert(now.z >= last.z - .000001, 'no reversal at ' + t);
        assert(Math.abs(angle - f.camera.fov) * fps < 9, 'no lens jump at ' + t);
        assert.equal(f.camera.far, 48000);
        if (t >= 31.89) lastMoving = Math.max(lastMoving, velocity);
        last = now;
        angle = f.camera.fov;
        orientation.copy(f.camera.quaternion);
      }
      assert(fastest < 3.4 && rotation < .12);
      assert(lastMoving < .09);
      assert.equal(f.cuts, 1);
      assert.equal(f.camera.fov, 58);
      assert.equal(f.camera.near, .28);
      assert(last.distanceTo(new THREE.Vector3(0, 2.08, 6.6)) < .000001);
      console.log({fps, aspect, replay, fastest, rotation, lastMoving});
    } finally { f.close(); }
  }
});

test('reduced motion retains the real stationary camera for the whole interview', () => {
  const f = fixture({view: 'third-person', still: true});
  try {
    const parked = f.pose();
    f.film.start();
    for (const t of [1, 5, 12, 15.8, 17, 22.5, 25, 29, 31.9, 32]) {
      f.tick(t - f.film.time);
      assert.deepEqual(f.pose(), parked);
      assert(!f.film.cabin);
    }
    assert.equal(f.cranks, 1);
    assert.equal(f.finishes.length, 1);
  } finally { f.close(); }
});
