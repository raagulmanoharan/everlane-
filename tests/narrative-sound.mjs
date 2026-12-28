import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createNarrativeSound, speechEnvelope} from '../src/narrative/sound.js';
import {FOLEY, makeFoley} from '../src/narrative/foley.js';
import {LINES} from '../src/narrative/lines.js';
import {CAST_VERSION, isPassengerLine, LINES as V6, OPENING_LINES} from '../src/narrative/v6-lines.js';
import {createDirector} from '../src/narrative/v6-director.js';
import {checkBank, reviewedCues} from '../tools/narrative/voice/register.mjs';

test('the archived voice bank still matches its original approved hashes', () => {
  const recorded = Object.values(LINES).filter(line => line.recorded);
  const bank=checkBank();
  assert.deepEqual(recorded.map(line => line.id).sort(),bank);
  // The existing sessions remain required even as the manifest grows.
  const original=['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10','A11',
    'B03','B05','B07','B08a','B08b','B09a','B09b','B10','B11'];
  for (const id of original)assert.ok(LINES[id]?.recorded, 'missing original cue ' + id);
  for(const id of ['A12','A13']){
    assert.ok(LINES[id].text&&LINES[id].seconds>0);
    assert.equal(LINES[id].recorded,true);
    assert(bank.includes(id));
  }
});

test('the V6 manifest uses separate, present, size-bounded MP3s and non-overlapping opening cues', () => {
  for (const line of Object.values(V6)) {
    assert.ok(line.recorded && line.seconds > 0 && line.text.trim(),line.id);
    assert.equal(line.file,'/audio/story-v6/'+line.id+'.mp3?cast='+CAST_VERSION);
    const bytes=readFileSync(new URL('../public'+line.file,import.meta.url));
    assert.ok(bytes.length>256 && bytes.length<=768000,line.id);
    assert.ok(bytes.toString('ascii',0,3)==='ID3' || (bytes.readUInt16BE()&0xffe0)===0xffe0,line.id);
  }
  assert.equal(OPENING_LINES.length,15);
  let previous=0;
  for (const line of OPENING_LINES) {
    assert.ok(line.start>=previous && line.end<=45,line.id);
    previous=line.end;
  }
});

test('V6 pins every recording, script, speaker and cache revision to one offline model', () => {
  const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
  const bank=read('tools/narrative/voice/v6-cast.json');
  const pinned=read('public/assets/homecoming/voice.json');
  assert.equal(bank.model,'english_2026-04');
  assert.equal(bank.runtime,pinned.runtimeSHA256);
  assert.deepEqual(bank.weights,pinned.modelSHA256);
  assert.equal(bank.revision,CAST_VERSION);
  assert.match(CAST_VERSION,/^[0-9a-f]{12}$/);
  const roles={Man:'researcher',Woman:'june',June:'june',Driver:'driver',
    Photographer:'photographer',Stranger:'stranger'};
  assert.deepEqual(Object.keys(bank.roles).sort(),[...new Set(Object.values(roles))].sort());
  assert.equal(new Set(Object.values(bank.roles).map(v=>v.sha256)).size,5);
  assert.deepEqual(Object.keys(bank.clips).sort(),Object.keys(V6).sort());
  assert.equal(Object.keys(V6).length,122);
  for(const [id,line] of Object.entries(V6)){
    const entry=bank.clips[id];
    assert.equal(line.voice,roles[line.speaker],id);
    assert.equal(entry.role,line.voice,id);
    assert.equal(entry.text,line.text,id);
    assert(entry.seconds>.16 && entry.seconds<=line.seconds+.002,id);
    const data=readFileSync(new URL('../public'+line.file,import.meta.url));
    assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256,id);
  }
});

const flush = () => new Promise(resolve => setImmediate(resolve));

// Synthetic bytes and PCM belong only to tests. The game manifest is immutable.
const future = id => ({...LINES[id], recorded: true, file: '/audio/narrative/' + id + '.mp3'});

function fixture({running = true, delay = false, master = 1, samples, fail = false,
                  slowFetch = false, declared, received = 300, decodedSeconds = 8} = {}) {
  const caption = {setAttribute() {}, firstChild: {}, lastChild: {}, remove() { this.removed = true; }};
  const app = {append() {}};
  globalThis.document = {createElement: () => caption};
  const created = [], starts = [], requests = [], buses = [], mixes = [];
  const waiting = [], destination = {gain: {value: master}};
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
      return {duration: decodedSeconds, sampleRate: 24000, getChannelData: () => pcm};
    }
  };
  const audio = {
    get interrupted() { return running && ['interrupted', 'suspended'].includes(context.state); },
    getBus: () => running ? {context, destination, noise: {duration: 6}} : null,
    setNarrativeMix: mix => mixes.push({...mix})
  };
  const fetcher = async (file, {signal}) => {
    requests.push({file, signal});
    context.currentTime += .14;
    if (slowFetch) await new Promise(resolve => waiting.push(resolve));
    return {ok: !file.includes('missing'), headers: {get: () => declared},
      arrayBuffer: async () => new ArrayBuffer(received)};
  };
  const sound = createNarrativeSound({app, audio, fetcher});
  return {
    sound, context, starts, requests, caption, buses, created, mixes, destination,
    loaded: () => waiting.shift()(),
    close() { sound.dispose(); delete globalThis.document; }
  };
}

test('new approvals require a known cue and one matching file and hash', () => {
  const bytes = Buffer.from('hash fixture, never played');
  const hash = createHash('sha256').update(bytes).digest('hex');
  const bank = {R08c: hash, T02: hash, F01: hash};
  const names = Object.keys(bank).map(id => id + '.mp3');
  assert.deepEqual(reviewedCues(bank, names, () => bytes), ['F01', 'R08c', 'T02']);
  assert.throws(() => reviewedCues({ZZ: hash}, ['ZZ.mp3'], () => bytes), /Invalid cue/);
  assert.throws(() => reviewedCues(bank, names.slice(0, 2), () => bytes), /Missing/);
  assert.throws(() => reviewedCues(bank, [...names, 'extra.mp3'], () => bytes), /Unexpected/);
  assert.throws(() => reviewedCues(bank, names, () => Buffer.from('changed')), /unreviewed/);
});

test('only V6 passenger voices drive the jaw, including when the driver replies mid-ride', async () => {
  const f = fixture({samples: new Float32Array(24000).fill(.19)});
  try {
    assert.equal(isPassengerLine(undefined), false);
    const cues=[...Object.values(V6),future('R08a')];
    for (const cue of cues) {
      const {id}=cue;
      const speaking = /^(photographer|stranger)/.test(id) && cue.speaker !== 'Driver';
      assert.equal(isPassengerLine(cue), speaking, id);
      await f.sound.prepare(cue);
      f.sound.say(cue);
      f.context.currentTime += .045;
      assert.equal(f.sound.speechLevel, speaking ? 1 : undefined, id);
      assert.equal(f.sound.state.channel, id.startsWith('R') ? 'radio' : 'dialogue');
      assert.equal(f.starts.at(-1).offset, 0);
      f.sound.cancel();
    }
    assert.equal(f.sound.state.starts, cues.length);
    assert.equal(f.requests.length, f.sound.state.starts);
    assert(f.requests.every(request => request.signal.aborted));
  } finally { f.close(); }
});

test('switching to another road discards the wrong response and keeps just one successor', async () => {
  const f = fixture({slowFetch: true});
  try {
    const before = future('R08a'), water = future('R08c'), mountain = future('R08d');
    const pending = f.sound.prepare(before);
    f.loaded(); await pending;
    f.sound.say(before);
    const wrong = f.sound.prepare(water);
    const right = f.sound.prepare(mountain);
    assert.deepEqual(f.requests.map(r => r.signal.aborted), [false, true, false]);
    f.loaded(); await wrong;
    f.loaded(); await right;
    f.sound.say(mountain);
    assert.equal(f.sound.state.starts, 2);
    assert.equal(f.sound.state.line, 'R08d');
    assert.equal(f.requests.length, 3);
    // A route change can also skip the prepared voice altogether.
    const skipped = f.sound.prepare(future('F02'));
    f.sound.say({...LINES.W01, recorded: false});
    assert(f.requests.every(r => r.signal.aborted));
    f.loaded(); await skipped;
    assert.equal(f.sound.state.starts, 2);
    assert.equal(f.sound.state.failures, 0);
    assert.deepEqual(f.sound.state.beds, []);
  } finally { f.close(); }
});

test('mute during download aborts the right channel without losing the caption', async () => {
  const f = fixture({slowFetch: true});
  try {
    f.sound.setVolume('dialogue', 0);
    await f.sound.prepare(future('T04'));
    const first = future('R05a');
    f.sound.say(first);
    const next = f.sound.prepare(future('R05b'));
    assert.equal(f.requests.length, 2, 'radio is independent of dialogue volume');
    f.sound.setVolume('radio', 0);
    f.loaded(); f.loaded(); await next; await flush();
    assert.equal(f.sound.state.starts, 0);
    assert.equal(f.sound.state.caption, first.text);
    assert(f.requests.every(r => r.signal.aborted));
    assert.deepEqual(f.sound.state.beds, []);
    await f.sound.prepare(future('R05c'));
    assert.equal(f.requests.length, 2, 'a muted receiver cannot fetch');
    f.sound.setVolume('dialogue', 1);
    f.sound.say(future('H01'));
    const answer = f.sound.prepare(future('H02'));
    f.destination.gain.value = 0;
    f.sound.update(.04);
    assert(f.requests.every(r => r.signal.aborted));
    f.destination.gain.value = 1;
    f.loaded(); f.loaded(); await answer; await flush();
    assert.equal(f.sound.state.starts, 0, 'unmuting cannot start a stale phrase');
    assert.equal(f.sound.state.caption, LINES.H01.text);
  } finally { f.close(); }
});

test('late delivery never speaks over the next pause or starts an expired line', async () => {
  const f = fixture({slowFetch: true});
  try {
    f.sound.say(future('P03'));
    f.context.currentTime += 2;
    f.loaded(); await flush();
    assert.equal(f.sound.state.starts, 0);
    f.sound.update(2);
    assert(f.requests[0].signal.aborted);
    f.sound.say(future('F07'));
    f.sound.update(10);
    f.loaded(); await flush();
    assert.equal(f.sound.state.starts, 0);
    assert.equal(f.sound.state.caption, '');
  } finally { f.close(); }
});

test('invalid announced size, empty body and oversized body never reach playback', async () => {
  for (const options of [{declared: '768001'}, {received: 0}, {received: 768001}]) {
    const f = fixture(options);
    try {
      const line = future('W01');
      await f.sound.prepare(line);
      f.sound.say(line);
      assert.equal(f.sound.state.starts, 0);
      assert.equal(f.sound.state.failures, 1);
      assert.equal(f.sound.state.caption, line.text);
      assert.equal(f.requests.length, 1);
    } finally { f.close(); }
  }
});

test('boarding shares a bounded contact edit until latching and has a no-download fallback', async () => {
  const received=readFileSync(new URL('../public/assets/field-audio/boarding.mp3', import.meta.url)).length;
  assert(received<32768);
  const f=fixture({decodedSeconds:3.08,received});
  try{
    await Promise.all([f.sound.prepareBoarding(),f.sound.prepareBoarding()]);
    assert.equal(f.requests.length,1);
    assert.equal(f.sound.state.boarding,true);
    for(const id of ['hinge','seat','door','buckle'])assert(f.sound.fx(id));
    assert.deepEqual(f.starts.map(x=>x.offset),[0,.64,1.28,1.92]);
    assert(f.starts.every(x=>x.voice.buffer===f.starts[0].voice.buffer&&x.duration===.635));
    assert(f.sound.fx('unbuckle',1,.31,.72));
    assert.equal(f.starts.at(-1).offset,1.92);
    assert.equal(f.starts.at(-1).at,f.context.currentTime+.72);
    assert(f.starts.at(-1).voice.playbackRate.value>1);
    f.starts.at(-1).voice.onended();
    f.sound.releaseBoarding();
    assert.equal(f.sound.state.boarding,false);
    assert(f.sound.fx('hinge'));
    assert.notEqual(f.starts.at(-1).voice.buffer,f.starts[0].voice.buffer);
    await f.sound.prepareBoarding('stranger');
    assert(f.sound.fx('door'));
    assert(f.starts.at(-1).voice.playbackRate.value<1);
    f.sound.releaseBoarding();
    for(const s of f.starts)s.voice.onended?.();
    await f.sound.prepareKey();
    assert(f.sound.fx('key'));
    assert.equal(f.starts.at(-1).offset,2.56);
    f.sound.releaseBoarding();
  }finally{f.close();}
  for(const options of [{slowFetch:true},{fail:true},{received:32769},{decodedSeconds:2}]){
    const g=fixture({decodedSeconds:3.08,...options});
    try{
      const ready=g.sound.prepareBoarding();
      if(options.slowFetch){
        g.sound.releaseBoarding();
        assert(g.requests[0].signal.aborted);
        g.loaded();
      }
      await ready;
      assert.equal(g.sound.state.boarding,false);
      assert(g.sound.fx('buckle'));
    }finally{g.close();}
  }
});

test('V6 captions reveal no speaker names and room voices remain distinct from the passenger', async () => {
  const f = fixture();
  try {
    for (const line of Object.values(V6)) {
      await f.sound.prepare(line);
      f.sound.say(line);
      assert.equal(f.caption.firstChild.textContent, '');
      assert.equal(f.caption.lastChild.textContent, line.text);
      const first=f.starts.at(-1).voice.target;
      if(['researcher','june'].includes(line.voice)){
        assert.equal(first.type,'lowpass');
        const studio = line.voice === 'june' ? 9500 : 8600;
        assert.equal(first.frequency.value, ['reveal23','loss08'].includes(line.id) ? 3800 :
          line.start == null ? studio : studio * .55);
      }
      if(line.id==='photographer01')assert.equal(first.frequency.value,2650);
      else if(line.voice==='driver'||isPassengerLine(line))assert.notEqual(first.type,'lowpass');
      const pan = (first.type==='lowpass'?first.target:first).target.pan.value;
      if (isPassengerLine(line)) assert(pan<-.2 && pan>-.65,line.id);
      else assert(Math.abs(pan)<.2 && (line.speaker==='Man' ? pan<0 : pan>0),line.id);
    }
  } finally { f.close(); }
});

// Use the driving director with the real mixer. Scheduling and the sound
// device have separate clocks, just as they do when a tab loses audio.
function drive(f, scene) {
  const director = createDirector({qa: true, sound: f.sound});
  director.qa.jump(scene);
  return {
    director,
    tick(frames, live = true) {
      for (let i = 0; i < frames; i++) {
        if (live) f.context.currentTime += .05;
        f.sound.update(.05);
        director.update({dt: .05, speed: 14, engineOn: true, places: {}});
      }
    }
  };
}

test('a cold destination question starts at sample zero with its caption and keeps the long pause', async () => {
  const f = fixture({slowFetch: true});
  try {
    const {tick, director} = drive(f, 'destination');
    tick(14);
    assert.equal(f.requests.length, 1);
    assert.equal(director.state.line, null);
    assert.equal(f.sound.state.caption, '');
    assert(director.state.distance > 9, 'driving continues during the download');
    f.loaded(); await flush();
    tick(1);
    assert.equal(f.sound.state.caption, V6.destination01.text);
    assert.equal(f.starts[0].offset, 0);
    assert.equal(f.starts[0].duration, V6.destination01.seconds);
    assert.equal(f.requests[1].file, V6.destination02.file);
    f.loaded(); await flush();
    tick(Math.ceil(V6.destination01.seconds / .05));
    assert.equal(f.sound.state.caption, '');
    tick(149);
    assert.equal(f.starts.length, 1);
    tick(1);
    assert.equal(f.starts.length, 2);
    assert.equal(f.sound.state.caption, V6.destination02.text);
    assert.equal(f.starts[1].offset, 0);
  } finally { f.close(); }
});

test('a stalled take falls back to a full caption and never starts late, even with a frozen audio clock', async () => {
  for (const [scene, frames] of [['destination', 30], ['driver', 8]]) {
    const f = fixture({delay: true});
    try {
      const {tick} = drive(f, scene);
      tick(frames - 1, false);
      await flush();
      assert.equal(f.sound.state.caption, '');
      tick(2, false);
      const line = V6[scene + '01'];
      assert.equal(f.sound.state.caption, line.text);
      assert(f.requests[0].signal.aborted);
      assert.equal(f.requests.length, 2);
      f.loaded(); await flush();
      assert.equal(f.starts.length, 0);
      tick(Math.floor(line.seconds / .05) - 2);
      assert.equal(f.sound.state.caption, line.text);
      tick(3);
      assert.equal(f.sound.state.caption, '');
    } finally { f.close(); }
  }
});

test('resuming a phrase after its long lead-in gives the replacement take time to decode', async () => {
  const f = fixture();
  try {
    const {director, tick} = drive(f, 'destination');
    tick(1); await flush();
    tick(1); await flush();
    tick(Math.ceil(V6.destination01.seconds / .05) + 150);
    assert.equal(director.state.line, 'destination02');
    director.interrupt();
    assert.equal(f.sound.state.caption, '');
    tick(5);
    assert.equal(director.state.line, null);
    await flush(); tick(1);
    assert.equal(director.state.line, 'destination02');
    assert.equal(f.starts.length, 3);
    assert.equal(f.starts.at(-1).offset, 0);
    assert.equal(f.starts.at(-1).duration, V6.destination02.seconds);
  } finally { f.close(); }
});

test('muted and failed driving takes use subtitles immediately without retrying', async () => {
  for (const options of [{master: 0}, {running: false}, {fail: true}]) {
    const f = fixture(options);
    try {
      const {tick} = drive(f, 'destination');
      tick(1);
      if (options.fail) { await flush(); tick(1); }
      assert.equal(f.sound.state.caption, V6.destination01.text);
      assert.equal(f.requests.filter(r => r.file === V6.destination01.file).length, options.fail ? 1 : 0);
      assert.equal(f.starts.length, 0);
    } finally { f.close(); }
  }
});

test('the interview clears through the drive and preloads across the chair in the reveal', async () => {
  const f = fixture();
  try {
    await f.sound.prepare(V6.opening01);
    f.sound.say(V6.opening01);
    const opening = f.starts.at(-1).voice.target.frequency.value;
    f.sound.stop();
    const middle = drive(f, 'destination');
    middle.tick(1); await flush(); middle.tick(1);
    const approaching = f.starts.at(-1).voice.target.frequency.value;
    middle.director.dispose();
    const reveal = drive(f, 'reveal');
    reveal.tick(1); await flush(); reveal.tick(27);
    assert.equal(f.sound.state.caption, V6.reveal01.text);
    const clear = f.starts.at(-1).voice.target.frequency.value;
    assert(opening < approaching && approaching < clear);
    assert.equal(clear, 8600);
    assert.equal(f.requests.at(-1).file, V6.reveal02.file);
    await flush();
    reveal.tick(40);
    assert.equal(f.sound.state.caption, '');
    assert(!f.requests.at(-1).signal.aborted);
    reveal.tick(26);
    assert.equal(f.sound.state.caption, V6.reveal02.text);
    assert.equal(f.requests.filter(r => r.file === V6.reveal02.file).length, 1);
  } finally { f.close(); }
});

test('missing recordings stay readable on muted devices and issue zero requests', () => {
  for (const running of [false, true]) {
    const f = fixture({running});
    try {
      const missing = [...Object.values(LINES).filter(line => !line.recorded),
        {...V6.opening01,recorded:false},{...V6.photographer01,recorded:false}];
      for (const line of missing) {
        f.sound.say(line);
        assert.equal(f.caption.firstChild.textContent, '');
        assert.equal(f.caption.lastChild.textContent, line.text);
        f.sound.update(line.seconds - .05);
        assert.equal(f.sound.state.caption, line.text);
        f.sound.update(.051);
        assert.equal(f.sound.state.caption, '');
      }
      assert.equal(f.requests.length, 0);
      // A radio cue can open its noise gate. It never substitutes a voice.
      assert.ok(f.starts.every(play => play.voice.loop));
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
    const warm = f.sound.prepare(V6.opening01);
    assert.equal(f.sound.prepare(V6.opening01), warm, 'share an in-flight fetch');
    await warm;
    f.sound.stop({keep: V6.opening01});
    assert.deepEqual(f.requests.map(x => x.file), [V6.opening01.file]);
    assert.equal(f.starts.length, 0);
    f.sound.say(V6.opening01);
    assert.equal(f.starts.length, 1, 'a decoded take starts immediately');
    assert.equal(f.starts[0].offset, 0);
    assert.equal(f.starts[0].duration, V6.opening01.seconds);
    await f.sound.prepare(V6.opening02);
    await f.sound.prepare(V6.opening03);
    assert(f.requests[1].signal.aborted, 'evicted second cue after a stall');
    assert(!f.requests[0].signal.aborted, 'warming cannot interrupt the speaker');
    f.sound.cancel();
    assert(!f.requests[2].signal.aborted, 'between-phrase silence preserves the next take');
    f.sound.say(V6.opening03);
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
    void f.sound.prepare(V6.opening01);
    f.sound.say(V6.opening01);
    void f.sound.prepare(V6.opening02);
    await flush();
    assert.equal(f.requests.length, 2);
    f.sound.stop();
    assert(f.requests.every(r => r.signal.aborted));
    f.sound.say(V6.opening01);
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
      await f.sound.prepare(V6.photographer01);
      f.sound.say(V6.photographer01);
      await flush();
      assert.equal(f.sound.state.caption, V6.photographer01.text);
      assert.equal(f.sound.state.failures, options.fail ? 1 : 0);
      assert.equal(f.requests.length, options.fail ? 1 : 0);
      assert.equal(f.starts.length, 0);
      assert.equal(f.sound.speechLevel, undefined);
      f.sound.update(V6.photographer01.seconds);
      assert.equal(f.sound.state.caption, '');
    } finally { f.close(); }
  }
});

test('a delayed device recovers only the remaining opening or ride phrase', async () => {
  const f = fixture();
  try {
    const [opening] = OPENING_LINES;
    f.context.state = 'interrupted';
    f.sound.say(opening);
    f.sound.opening(opening.start + .4);
    assert.equal(f.requests.length, 0);
    assert.equal(f.sound.state.caption, opening.text);
    f.context.state = 'running';
    f.sound.opening(opening.start + .5);
    f.sound.opening(opening.start + .51);
    await flush();
    const spoken = () => f.starts.filter(play => !play.voice.loop);
    assert.equal(spoken().length, 1);
    assert(Math.abs(spoken()[0].offset - .64) < .001, 'seek includes decode delay');
    assert.equal(f.requests.length, 1);
    f.sound.stop();
    f.context.state = 'suspended';
    f.sound.say(V6.photographer01);
    f.sound.update(.5);
    f.context.state = 'running';
    f.sound.update(.1);
    await flush();
    assert.equal(spoken().length, 2);
    assert(Math.abs(spoken()[1].offset - .74) < .001);
    f.sound.cancel();
    for (const action of ['skip', 'mute', 'expire']) {
      f.context.state = 'interrupted';
      f.sound.say(V6.photographer03);
      if (action === 'skip') f.sound.stop();
      if (action === 'mute') {
        f.sound.setVolume('dialogue', 0);
        f.sound.setVolume('dialogue', 1);
      }
      if (action === 'expire') f.sound.update(V6.photographer03.seconds);
      f.context.state = 'running';
      f.sound.update(.2);
      await flush();
      assert.equal(f.requests.length, 2, action);
    }
  } finally { f.close(); }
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
    await f.sound.prepare(V6.photographer01);
    assert.equal(f.sound.speechLevel, undefined);
    f.sound.say(V6.photographer01);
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
    await f.sound.prepare(V6.photographer11);
    f.sound.say(V6.photographer11);
    f.context.currentTime += .045;
    assert.equal(f.sound.speechLevel, undefined);
  } finally { f.close(); }
});

test('recording replacement trims late decode and cancels at a phrase boundary', async () => {
  const f = fixture();
  try {
    f.sound.setVolume('dialogue', .32);
    f.sound.say({...V6.opening01, recorded: true}, 'dialogue', .08);
    await flush();
    assert.equal(f.requests.length, 1);
    assert.equal(f.requests[0].file, V6.opening01.file);
    assert.equal(f.starts.length, 1);
    assert(Math.abs(f.starts[0].offset - .22) < .0001);
    assert(Math.abs(f.starts[0].duration - (V6.opening01.seconds - .22)) < .0001);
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
    f.sound.say({...V6.photographer01, file: 'missing', recorded: true});
    await flush();
    assert.equal(f.sound.state.failures, 1);
    assert.equal(f.sound.state.caption, V6.photographer01.text);
  } finally { f.close(); }
  assert(f.created.every(node => !node.target));
});

test('a skipped take cannot leak from a pending decode', async () => {
  const f = fixture({delay: true});
  try {
    f.sound.say({...V6.opening02, recorded: true});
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
    f.sound.say({...V6.opening03, recorded: true}, 'dialogue', .1);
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

test('The interview drops out for the reply without closing the car mix', () => {
  const f=fixture();
  try {
    f.sound.mix({window:1,sea:.5,speed:44});
    const car=f.sound.state;
    f.sound.room(.82,true);
    assert.deepEqual(f.sound.state.beds,[...car.beds,'room','transport']);
    f.sound.room(0,true);
    assert.deepEqual(f.sound.state.beds,car.beds);
    assert.deepEqual(f.sound.state.mix,car.mix);
    f.sound.room(.58,true);
    f.sound.stop();
    assert.deepEqual(f.sound.state.beds,[]);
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
    assert.equal(f.sound.state.mix.weather,0);
    assert.equal(f.sound.state.mix.rainFloor,0);
    f.sound.opening(12);
    assert(f.sound.state.mix.weather > 0 && f.sound.state.mix.weather < 1);
    assert(f.sound.state.mix.rainFloor>0);
    f.sound.opening(24);
    assert.equal(f.sound.state.mix.weather,1);
    assert.equal(f.sound.state.mix.vehicle, 0);
    assert.equal(f.sound.state.beds.length, 0);
    f.sound.opening(45);
    assert.equal(f.sound.state.mix.vehicle,0,'ignition is manual after the film');
    assert.equal(f.sound.state.mix.rainFloor,0);
    f.sound.opening(null);
    assert.equal(f.sound.state.mix.vehicle,1);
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

test('the second shutter and recalled page retain the same sample, speed and pan after eviction', () => {
  const f = fixture();
  try {
    function play(id) {
      assert.ok(f.sound.foley(id));
      const {voice}=f.starts.at(-1);
      const take={data:voice.buffer.getChannelData(0),rate:voice.playbackRate.value,pan:voice.target.target.pan.value};
      voice.onended();
      return take;
    }
    for (const id of ['shutter','page']) {
      const first=play(id);
      for (const cue of Object.keys(FOLEY)) if (cue!==id) play(cue);
      const replay=play(id);
      assert.notEqual(first.data,replay.data);
      assert.deepEqual(replay,first);
      if(id==='shutter')assert.ok(first.pan<0);
      assert.equal(f.sound.state.cachedEffects,8);
      assert.equal(f.sound.state.contacts,0);
    }
  } finally { f.close(); }
});

test('all original mono effects have finite, unclipped samples and a bounded cache', () => {
  const f = fixture();
  let bytes = 0, peak = 0;
  try {
    for (const id of Object.keys(FOLEY)) {
      assert.equal(f.sound.fx(id), true);
      f.sound.stop();
      assert(f.sound.state.cachedEffects<=8);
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

test('V7 starts a prepared take on the audio clock and claims it once on a late frame',async()=>{
  const f=fixture();
  try{
    const line={...V6.opening01,medium:'tape'};
    await f.sound.prepare(line);
    f.sound.schedule(line,1.25);
    f.sound.schedule(line,.5);
    await Promise.resolve();
    assert.equal(f.starts.length,1);
    assert.equal(f.starts[0].offset,0);
    assert.ok(f.starts[0].at>=1.25);
    f.sound.say(line,'dialogue',.24);
    assert.equal(f.starts.length,1);
    await f.sound.prepare(V6.opening02);
    f.sound.schedule(V6.opening02,1);
    f.sound.stop();
    await Promise.resolve();
    assert.equal(f.starts.length,1);
  }finally{f.close();}
});

test('a slow frame keeps the ring pulses apart and a pause cancels them all',()=>{
  const f=fixture();
  try{
    f.context.currentTime=8;
    for(const delay of [.14,.36,.58])assert(f.sound.fx('phone',1,undefined,delay));
    assert.deepEqual(f.starts.map(s=>s.at),[8.14,8.36,8.58]);
    f.sound.stop();
    assert(f.starts.every(play=>play.voice.stopped));
    assert.equal(f.sound.state.contacts,0);
  }finally{ f.close(); }
});

test('a caption ending between two audio buffers keeps the last word but pausing stops it',async()=>{
  const f=fixture();
  try{
    const line={...V6.opening01,medium:'tape'};
    await f.sound.prepare(line);
    f.sound.schedule(line,.1);
    await Promise.resolve();
    f.sound.say(line);
    f.sound.finishPhrase();
    assert.equal(f.sound.state.caption,'');
    assert(!f.starts.at(-1).voice.stopped);
    f.sound.stop();
    assert(f.starts.at(-1).voice.stopped);
  }finally{f.close();}
});
