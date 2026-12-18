import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createNarrativeSound, speechEnvelope} from '../src/narrative/sound.js';
import {FOLEY, makeFoley} from '../src/narrative/foley.js';
import {LINES} from '../src/narrative/lines.js';

test('every enabled line ships with its matching reviewed performance', () => {
  const hashes = JSON.parse(readFileSync(new URL('../tools/narrative/voice/checksums.json', import.meta.url)));
  const recorded = Object.values(LINES).filter(line => line.recorded);
  assert.deepEqual(recorded.map(line => line.id).sort(), Object.keys(hashes).sort());
  for (const line of recorded) {
    const bytes = readFileSync(new URL('../public' + line.file, import.meta.url));
    assert.ok(bytes.length > 0 && bytes.length <= 768000, line.id);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hashes[line.id], line.id);
  }
});

const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture({running = true, delay = false, master = 1, samples, fail = false} = {}) {
  const caption = {setAttribute() {}, firstChild: {}, lastChild: {}, remove() { this.removed = true; }};
  const app = {append() {}};
  globalThis.document = {createElement: () => caption};
  const created = [], starts = [], requests = [], buses = [], mixes = [];
  const waiting = [];
  const param = () => ({value: 0, setTargetAtTime(value) { this.value = value; }});
  const node = () => {
    const n = {context, connect(target) { this.target = target; }, disconnect() { this.target = null; }};
    created.push(n);
    return n;
  };
  const context = {
    state: 'running', currentTime: 0,
    createBuffer(_, length, sampleRate) {
      const data = new Float32Array(length);
      return {sampleRate, duration: length / sampleRate, length, getChannelData: () => data};
    },
    createBufferSource() {
      return Object.assign(node(), {
        playbackRate: param(), start(at, offset, duration) { starts.push({voice: this, at, offset, duration}); },
        stop() { this.stopped = true; }
      });
    },
    createStereoPanner() { return Object.assign(node(), {pan: param()}); },
    createBiquadFilter() { return Object.assign(node(), {frequency: param(), Q: param()}); },
    createGain() {
      const n = Object.assign(node(), {gain: param()});
      buses.push(n);
      return n;
    },
    decodeAudioData: async () => {
      if (delay) await new Promise(resolve => waiting.push(resolve));
      if (fail) throw Error('bad file');
      const pcm = samples ?? new Float32Array(24000);
      return {duration: 8, sampleRate: 24000, getChannelData: () => pcm};
    }
  };
  const audio = {
    getBus: () => running ? {context, destination: {gain: {value: master}}, noise: {duration: 6}} : null,
    setNarrativeMix: mix => mixes.push({...mix})
  };
  const fetcher = async (file, {signal}) => {
    requests.push({file, signal});
    context.currentTime += .14;
    return {ok: !file.includes('missing'), arrayBuffer: async () => new ArrayBuffer(300)};
  };
  const sound = createNarrativeSound({app, audio, fetcher});
  return {
    sound, context, starts, requests, caption, buses, created, mixes,
    loaded: () => waiting.shift()(),
    close() { sound.dispose(); delete globalThis.document; }
  };
}

test('missing recordings stay readable on muted devices and issue zero requests', () => {
  for (const running of [false, true]) {
    const f = fixture({running});
    try {
      for (const line of Object.values(LINES).filter(line => !line.recorded)) {
        f.sound.say(line);
        assert.equal(f.caption.firstChild.textContent, line.speaker);
        assert.equal(f.caption.lastChild.textContent, line.text);
        f.sound.update(line.seconds - .05);
        assert.equal(f.sound.state.caption, line.text);
        f.sound.update(.051);
        assert.equal(f.sound.state.caption, '');
      }
      assert.equal(f.requests.length, 0);
      assert.equal(f.starts.length, 0);
      f.sound.say(LINES.W02);
      f.sound.hide(true);
      assert(f.caption.hidden);
      f.sound.hide(false);
      assert(!f.caption.hidden);
      f.sound.setCaptions(false);
      assert(f.caption.hidden);
      f.sound.setCaptions(true);
      assert(!f.caption.hidden);
    } finally { f.close(); }
    assert(f.caption.removed);
  }
});

test('the first word plays from sample zero after priming, with just one next take retained', async () => {
  const f = fixture();
  try {
    assert.equal(f.requests.length, 0);
    const warm = f.sound.prepare(LINES.A01);
    assert.equal(f.sound.prepare(LINES.A01), warm, 'share an in-flight fetch');
    await warm;
    f.sound.stop({keep: LINES.A01});
    assert.deepEqual(f.requests.map(x => x.file), ['/audio/narrative/A01.mp3']);
    assert.equal(f.starts.length, 0);
    f.sound.say(LINES.A01);
    assert.equal(f.starts.length, 1, 'a decoded take starts immediately');
    assert.equal(f.starts[0].offset, 0);
    assert.equal(f.starts[0].duration, LINES.A01.seconds);
    await f.sound.prepare(LINES.A02);
    await f.sound.prepare(LINES.A03);
    assert(f.requests[1].signal.aborted, 'evicted second cue after a stall');
    assert(!f.requests[0].signal.aborted, 'warming cannot interrupt the speaker');
    f.sound.cancel();
    assert(!f.requests[2].signal.aborted, 'between-phrase silence preserves the next take');
    f.sound.say(LINES.A03);
    assert.equal(f.requests.length, 3);
    assert.equal(f.starts[1].offset, 0);
    f.sound.stop();
    assert(f.requests.every(req => req.signal.aborted));
    assert(f.starts.every(play => play.voice.stopped));
  } finally { f.close(); }
});

test('skip aborts both the pending phrase and the next decode, even if a replay starts', async () => {
  const f = fixture({delay: true});
  try {
    void f.sound.prepare(LINES.A01);
    f.sound.say(LINES.A01);
    void f.sound.prepare(LINES.A02);
    await flush();
    assert.equal(f.requests.length, 2);
    f.sound.stop();
    assert(f.requests.every(r => r.signal.aborted));
    f.sound.say(LINES.A01);
    await flush();
    f.loaded();
    f.loaded();
    await flush();
    assert.equal(f.starts.length, 0, 'old decode played after skip');
    f.loaded();
    await flush();
    assert.equal(f.starts.length, 1);
  } finally { f.close(); }
});

test('muted, locked and failed takes preserve the exact caption without retrying', async () => {
  for (const options of [{master: 0}, {running: false}, {dialogue: 0}, {fail: true}]) {
    const f = fixture(options);
    try {
      if (options.dialogue === 0) f.sound.setVolume('dialogue', 0);
      await f.sound.prepare(LINES.B03);
      f.sound.say(LINES.B03);
      await flush();
      assert.equal(f.sound.state.caption, LINES.B03.text);
      assert.equal(f.sound.state.failures, options.fail ? 1 : 0);
      assert.equal(f.requests.length, options.fail ? 1 : 0);
      assert.equal(f.starts.length, 0);
      assert.equal(f.sound.speechLevel, undefined);
      f.sound.update(LINES.B03.seconds);
      assert.equal(f.sound.state.caption, '');
    } finally { f.close(); }
  }
});

test('photographer jaw follows the current take, falls still in pauses and ignores the driver', async () => {
  const samples = new Float32Array(720 * 5);
  samples.fill(.003, 0, 720);
  samples.fill(.19, 720, 1440);
  samples.fill(.065, 2160, 2880);
  const level = speechEnvelope(samples, 24000);
  assert.equal(level(-.1), 0);
  assert.equal(level(.015), 0);
  assert.equal(level(.03), .5);
  assert.equal(level(.045), 1);
  assert.equal(level(.075), 0);
  assert(level(.105) > .49 && level(.105) < .6);
  assert.equal(level(.15), 0);
  const f = fixture({samples});
  try {
    await f.sound.prepare(LINES.B03);
    assert.equal(f.sound.speechLevel, undefined);
    f.sound.say(LINES.B03);
    const at = f.context.currentTime;
    f.context.currentTime = at + .045;
    assert(Math.abs(f.sound.speechLevel - 1) < .001);
    f.context.state = 'suspended';
    f.sound.update(.025);
    assert(Math.abs(f.sound.speechLevel - 1) < .001, 'hold follows the audio clock');
    f.context.state = 'running';
    f.context.currentTime = at + .075;
    assert(f.sound.speechLevel < .001);
    f.sound.cancel();
    assert.equal(f.sound.speechLevel, undefined);
    await f.sound.prepare(LINES.B11);
    f.sound.say(LINES.B11);
    f.context.currentTime += .045;
    assert.equal(f.sound.speechLevel, undefined);
  } finally { f.close(); }
});

test('recording replacement trims late decode and cancels at a phrase boundary', async () => {
  const f = fixture();
  try {
    f.sound.setVolume('dialogue', .32);
    f.sound.say({...LINES.A01, recorded: true}, 'dialogue', .08);
    await flush();
    assert.equal(f.requests.length, 1);
    assert.equal(f.requests[0].file, LINES.A01.file);
    assert.equal(f.starts.length, 1);
    assert(Math.abs(f.starts[0].offset - .22) < .0001);
    assert(Math.abs(f.starts[0].duration - 1.08) < .0001);
    assert.equal(f.buses[0].gain.value, .32);
    f.sound.setVolume('effects', .24);
    f.sound.setVolume('radio', .37);
    assert.equal(f.buses[1].gain.value, .37);
    assert.equal(f.buses[2].gain.value, .24);
    f.sound.say({...LINES.R01a, recorded: true}, 'radio');
    await flush();
    assert(f.starts[0].voice.stopped);
    assert.deepEqual(f.sound.state.beds, ['carrier']);
    const radio = f.starts.at(-1).voice;
    assert.equal(radio.target.type, 'bandpass');
    const weak = radio.target.Q.value;
    f.sound.setSignal(1);
    assert.equal(f.sound.state.beds.length, 0);
    assert(radio.target.Q.value < weak);
    f.sound.cancel();
    assert(f.starts.every(play => play.voice.stopped));
    assert(f.requests.every(req => req.signal.aborted));
    f.sound.say({...LINES.B03, file: 'missing', recorded: true});
    await flush();
    assert.equal(f.sound.state.failures, 1);
    assert.equal(f.sound.state.caption, LINES.B03.text);
  } finally { f.close(); }
  assert(f.created.every(node => !node.target));
});

test('a skipped take cannot leak from a pending decode', async () => {
  const f = fixture({delay: true});
  try {
    f.sound.say({...LINES.A02, recorded: true});
    await flush();
    f.sound.stop();
    f.loaded();
    await flush();
    assert.equal(f.starts.length, 0);
    assert(f.requests.every(request => request.signal.aborted));
  } finally { f.close(); }
});

test('a take decoded while held stays queued at the frozen context time', async () => {
  const f = fixture({delay: true});
  try {
    f.sound.say({...LINES.A03, recorded: true}, 'dialogue', .1);
    await flush();
    f.context.state = 'suspended';
    f.loaded();
    await flush();
    assert.equal(f.starts.length, 1);
    assert(Math.abs(f.starts[0].offset - .24) < .001);
    f.sound.stop();
    assert(f.starts[0].voice.stopped);
  } finally { f.close(); }
});

test('window opening, wet glass, room and decline share bounded gain paths', () => {
  const f = fixture();
  try {
    f.sound.opening(0);
    assert.equal(f.sound.state.mix.weather, 0);
    assert.equal(f.sound.state.mix.vehicle, 0);
    assert.deepEqual(f.sound.state.beds, ['room']);
    f.sound.opening(8.6);
    assert(f.sound.state.mix.weather > 0 && f.sound.state.mix.weather < 1);
    f.sound.opening(24);
    assert.equal(f.sound.state.mix.weather, 1);
    assert.equal(f.sound.state.mix.vehicle, 0);
    assert.equal(f.sound.state.beds.length, 0);
    f.sound.opening(26.5);
    assert.equal(f.sound.state.mix.vehicle, 1);
    f.sound.opening(null);
    assert.equal(f.sound.state.mix.rainFloor, 0);
    const starts = f.starts.length;
    for (let i = 1; i <= 600; i++) {
      f.context.currentTime = i / 60;
      f.sound.mix({window: .5, sea: .8, rain: .7, speed: 42, decline: .75});
    }
    assert.equal(f.mixes.at(-1).window, .5);
    assert.equal(f.mixes.at(-1).ambience, .25);
    assert.equal(f.starts.length - starts, 3);
    f.sound.mix({window: 0});
    assert(f.starts.every(play => play.voice.stopped));
    for (let i = 0; i < 100; i++) f.sound.fx('step');
    assert.equal(f.sound.state.contacts, 6);
    f.sound.stop();
    assert(f.starts.every(play => play.voice.stopped));
    assert.equal(f.sound.state.contacts, 0);
  } finally { f.close(); }
  assert(f.created.every(node => !node.target));
});

test('all original mono effects have finite, unclipped samples and a bounded cache', () => {
  const f = fixture();
  let bytes = 0, peak = 0;
  try {
    for (const id of Object.keys(FOLEY)) {
      const data = makeFoley(f.context, id).getChannelData(0);
      const level = data.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
      assert(level > .01 && level < .5, id);
      assert(Math.abs(data.at(-1)) < .001, id);
      peak = Math.max(peak, level);
      bytes += data.byteLength;
    }
    assert(bytes < 1024 * 1024);
    console.log({effects: Object.keys(FOLEY).length, bytes, peak});
  } finally { f.close(); }
});
