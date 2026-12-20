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
import {CUTS, createOpening, openingCue} from '../src/narrative/opening.js';
import {OPENING_LINES} from '../src/narrative/lines.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url));
const specs = JSON.parse(read('public/assets/uploaded-car-surfaces.json'));
const eye = new THREE.Vector3(.4, 1.27803493, -.15370193);
const seconds = stamp => stamp.split(':').reduce((time, part) => time * 60 + Number(part), 0);

test('the timing study has 768 picture frames, eleven original phrases, two V3 captions and one title', () => {
  const lengths = Array(8).fill(0);
  for (let frame = 0; frame < 768; frame++) lengths[openingCue(frame / 24).shot - 1]++;
  assert.deepEqual(lengths, [120, 120, 72, 72, 192, 60, 60, 72]);
  const reference = ['Opening','Opening-V3']
    .flatMap(name => String(read('docs/elsewhere-narrative/'+name+'.ass')).split('\n'))
    .filter(row => row.startsWith('Dialogue:') && row.includes(',Caption,'));
  assert.equal(reference.length,13);
  assert.equal(OPENING_LINES.length, reference.length);
  assert.equal(openingCue(26).line.text,'Where were you going?');
  assert.equal(openingCue(29).line.text,'I think I’d recognise it if I saw it.');
  reference.forEach((row, index) => {
    const [, start, end] = row.split(',');
    const line = OPENING_LINES[index];
    assert.equal(line.start, seconds(start));
    assert.equal(line.end, seconds(end));
    assert(row.trim().endsWith(line.speaker + '   ' + line.text));
    assert.equal(openingCue(line.start).line, line);
    assert.equal(openingCue(line.end).line, undefined);
  });
  assert.equal(openingCue(4.5).shade, 1);
  assert.equal(openingCue(12).mist, 1);
  assert.equal(openingCue(12).bonnet, 0);
  assert.equal(openingCue(15.9).bonnet, 1);
  assert.equal(openingCue(15.9).mist, 1);
  assert.equal(openingCue(20.4).mist, 0);
  assert.equal(openingCue(29).title, 0);
  assert.equal(openingCue(30).title, 1);
  assert.equal(openingCue(32).title, 0);
});

function fixture({view = 'cockpit', mode = 'Auto', driverEye = eye} = {}) {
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
  let grip = 0, mirror;
  const cockpit = {glazing: glass, driverEye, reachKey(amount) { grip = amount; },
    mirrors: {setMode(mode) { mirror = mode; }}};
  const film = createOpening({
    app, audio, sound, cockpit,
    getView: () => view, setView: next => { view = next; },
    reducedMotion: {matches: false}, cut() {}, finish: event => finishes.push(event)
  });
  const camera = new THREE.PerspectiveCamera(76, 16 / 9, .095, 48000), car = new THREE.Group();
  const pose = () => {
    camera.position.set(2, 3, 4);
    camera.quaternion.identity();
    camera.fov = view === 'cockpit' ? 76 : 58;
    film.frame(camera, car);
    return [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov];
  };
  return {
    film, layer, glass, audio, car, camera, pose, phrases, prepared, offsets, effects, finishes,
    get cranks() { return cranks; }, get view() { return view; }, get mix() { return priorMix; },
    get grip() { return grip; }, get mirror() { return mirror; },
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
      let peak = 0, road;
      for (let frame = 1; frame <= 1920; frame++) {
        const t = frame / 60;
        f.tick(t - f.film.time);
        const {shot} = f.film.state;
        assert.equal(f.camera.far, shot < 5 ? 2.56 : 48000);
        if (shot < 8) assert.equal(f.mirror, shot < 5 ? 'third-person' : 'cockpit');
        if (shot === 4 && !road) road = f.pose();
        if (shot === 5 || shot === 7) assert.deepEqual(f.pose(), road);
        if (t < 26.5) assert.equal(f.glass.sweep, 0);
        if (t < 24.35) assert.equal(f.cranks, 0);
        if (t >= 24.35) assert.equal(f.cranks, 1);
        if (t <= 23.75 || t >= 26.09) assert.equal(f.grip, 0);
        else if (t >= 24.31 && t <= 25.44) assert.equal(f.grip, 1);
        else assert(f.grip > 0 && f.grip < 1);
        if (shot === 7) peak = Math.max(peak, f.glass.sweep);
        if (frame === 1635) {
          const track = f.glass.material.glassUniforms.glassSweep.value.image.data;
          assert(track.some(n => n < 20));
          assert(f.glass.state.wiperMeshAngles.every(angle => angle < -1.1));
        }
      }
      assert.equal(f.film.active, false);
      assert.equal(f.view, view);
      assert.equal(f.mix, null);
      assert.equal(f.glass.state.wiperCycles, 1);
      assert.equal(f.glass.state.wiperMode, 'Intermittent');
      assert.equal(f.glass.state.wetness, 0);
      assert.equal(f.glass.material.glassUniforms.glassRain.value, 0);
      assert(peak > 1.30);
      assert.deepEqual(f.phrases, OPENING_LINES.map(line => line.id));
      assert.deepEqual(f.prepared, f.phrases);
      assert(f.offsets.every(seek => seek === 0));
      assert.deepEqual(f.effects, [['breath', .23], ['breath', .23], ['drop', .29],
        ['key', 1], ['wipe', .66], ['return', .66]]);
      assert.deepEqual(f.finishes, [{replay: false, skipped: false}]);
      assert(f.audio.ignitionTime() >= readyAt);
      assert(f.car.position.equals(position) && f.car.quaternion.equals(orientation));
    } finally { f.close(); }
  }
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

test('skip every phrase and cut, replay repeatedly and discard stale buttons', () => {
  const f = fixture({view: 'third-person', mode: 'Low'});
  try {
    const times = [0, ...CUTS.slice(1, -1), ...OPENING_LINES.map(line => line.start), 24.51, 27.33, 31.97];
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
      assert.equal(f.glass.material.glassUniforms.glassMemory.value.length(), 0);
      assert(f.audio.ignitionTime() >= readyAt);
      assert.equal(f.cranks - before, Number(time >= 24.35 && time < 26.5));
    }
    assert.equal(f.finishes.length, times.length);
    assert(f.finishes.every(result => result.skipped && result.replay));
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
    assert.equal(f.view, 'cockpit');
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

test('real sedan and seated rig leave the radio, ignition and gauge inserts unobstructed', async () => {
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
  const f = fixture({driverEye: driver.eye});
  const ray = new THREE.Raycaster();
  function visible(point, name) {
    const target = new THREE.Vector3().fromArray(point);
    const distance = target.distanceTo(f.camera.position);
    const ndc = target.project(f.camera);
    assert(Math.max(Math.abs(ndc.x), Math.abs(ndc.y)) < .98, name + ' must be in frame');
    ray.setFromCamera(ndc, f.camera);
    assert(!ray.intersectObject(cabin, true).some(h => h.distance < distance - .008),
      name + ' hidden by the sedan or driver');
  }
  try {
    f.film.start();
    f.tick(8.51);
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      ray.setFromCamera(new THREE.Vector2(x, y), f.camera);
      assert.equal(ray.intersectObject(cabin, true)[0].object.name, 'Weather_Glass');
    }
    f.tick(2.9);
    visible(specs.surfaces.radio.center, 'radio');
    f.tick(13.32);
    visible(specs.surfaces.tachometer.center, 'tachometer');
    visible([.157, .831, -.628], 'key');
    visible([.157, .77, -.628], 'spare key');
  } finally {
    f.close();
    delete globalThis.self;
    delete globalThis.createImageBitmap;
  }
});
