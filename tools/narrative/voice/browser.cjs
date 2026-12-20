// From the repository root run node tools/narrative/voice/browser.cjs.
// Step the game clocks between phrases. Each take plays in full on a live
// Chromium audio clock. Only the numerical report leaves the browser.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const folder = path.resolve('artifacts/voiced');
const file = path.join(folder, process.env.VOICE_REPORT || 'browser.json');

async function check() {
  const [{createDrivingAudio}, {createNarrativeSound}, {createOpening}, {createDirector}, {LINES, OPENING_LINES, isPassengerLine}] =
    await Promise.all(['drive-audio', 'narrative/sound', 'narrative/opening', 'narrative/director', 'narrative/lines']
      .map(name => import('/src/' + name + '.js')));
  const enabled = Object.values(LINES).filter(line => line.recorded);
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const round = n => Number(n.toFixed(5));
  const app = document.body;
  const audio = createDrivingAudio({recordingBank: 'touring', contextFactory: () => new AudioContext({sampleRate: 48000})});
  const requests = [], played = [], takes = [];
  let hold, maxOutstanding = 0;
  const sound = createNarrativeSound({app, audio, async fetcher(url, options) {
    if (url === '/bad.mp3') return new Response('deliberately invalid MPEG');
    if (url === '/absent.mp3') return new Response(null, {status: 404});
    requests.push({url, signal: options.signal});
    maxOutstanding = Math.max(maxOutstanding, requests.filter(r => !r.signal.aborted).length);
    const response = await fetch(url, options);
    if (hold) await hold;
    return response;
  }});
  // Audio is real. Neither the render loop nor the driving simulation is needed.
  const film = createOpening({
    app, audio, sound, reducedMotion: {matches: false},
    cockpit: {glazing: {state: {wiperMode: 'Auto'}, setWiperMode() {}, recollect() {}, control() {}}},
    getView: () => 'cockpit', setView() {}, cut() {}, finish() {}
  });
  sound.setVolume('effects', 0);
  await film.prepare();
  sound.say(LINES.A01);
  assert(requests.length === 0 && sound.state.caption === LINES.A01.text, 'locked audio fallback');
  sound.stop();
  document.querySelector('button').onclick = () => { window.testResult = play(); };

  async function play() {
    const start = performance.now();
    sound.opening(0);
    // Hold this caller after its first decode to verify ordinary input
    // still gets a running bus independent of the optional opening task.
    let primeStartMs, primeMs, releaseOpening, openingDone = false;
    const gate = new Promise(resolve => { releaseOpening = resolve; });
    const opening = audio.unlock(async () => {
      const t = performance.now();
      primeStartMs = t - start;
      await film.prepare();
      primeMs = performance.now() - t;
      await gate;
    }).then(ok => { openingDone = true; return ok; });
    const other = await Promise.race([audio.unlock(), wait(15000).then(() => false)]);
    assert(other && !openingDone, 'opening blocked concurrent driving unlock');
    const unlockMs = performance.now() - start;
    releaseOpening();
    assert(await opening && primeStartMs <= unlockMs && primeMs >= 0, 'opening prime did not overlap unlock');
    assert(await audio.unlock(() => { throw Error('injected warmup failure'); }), 'failed prime blocked driving');
    const {context, destination} = audio.getBus();
    const stereo = context.createGain(), split = context.createChannelSplitter(2);
    stereo.channelCount = 2;
    stereo.channelCountMode = 'explicit';
    destination.connect(stereo).connect(split);
    const meters = [0, 1].map(i => {
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      split.connect(analyser, i);
      return analyser;
    });
    const pcm = new Float32Array(1024);
    function energy(meter) {
      meter.getFloatTimeDomainData(pcm);
      let sum = 0;
      for (const sample of pcm) sum += sample * sample;
      return sum / pcm.length;
    }
    // Observe native source starts without changing buffers, timing or routing.
    const create = context.createBufferSource.bind(context);
    context.createBufferSource = () => {
      const node = create(), nativeStart = node.start.bind(node);
      node.start = (...args) => {
        nativeStart(...args);
        if (args.length !== 3) return;
        const buffer = node.buffer;
        const entry = {offset: args[1], duration: args[2], start: context.currentTime,
          length: buffer.duration, channels: buffer.numberOfChannels, peak: 0};
        node.addEventListener('ended', () => { entry.ended = context.currentTime; });
        for (const value of buffer.getChannelData(0)) entry.peak = Math.max(entry.peak, Math.abs(value));
        played.push(entry);
      };
      return node;
    };

    async function hear(line) {
      const {id, seconds, speaker} = line;
      const source = played.at(-1);
      assert(played.length === takes.length + 1 && sound.state.line === id, id + ' absent or late');
      const caption = id === 'A13' ? 'I think…' : line.text;
      assert(sound.state.caption === caption, id + ' caption');
      if (id.startsWith('A')) assert(app.querySelector('.story-voice').textContent === caption, id + ' name in caption');
      assert(source.channels === 1 && Math.abs(source.length - seconds) < .06, id + ' decoded duration ' + source.length);
      assert(source.peak > .015 && source.peak < 1, id + ' silent or clipped');
      assert(source.offset < .005 && Math.abs(source.duration - seconds) < .006, id + ' trimmed');
      // Isolate dialogue on the real master. No tyre, engine, rain or foley
      // should count towards a speaking voice or its left/right balance.
      audio.setNarrativeMix({vehicle: 0, weather: 0, ambience: 0});
      let left = 0, right = 0, samples = 0, min = 1, max = 0, travel = 0, previous = 0;
      const watch = performance.now();
      while (context.currentTime - source.start < seconds) {
        assert(performance.now() - watch < 15000, id + ' audio clock stopped');
        left += energy(meters[0]); right += energy(meters[1]); samples++;
        const jaw = sound.speechLevel;
        if (isPassengerLine(line)) {
          assert(jaw >= 0 && jaw <= 1, id + ' missing mouth signal');
          min = Math.min(min, jaw); max = Math.max(max, jaw);
          travel += Math.abs(jaw - previous);
          previous = jaw;
        } else assert(jaw === undefined, id + ' moved the seated passenger’s mouth');
        await wait(15);
      }
      for (let i = 0; !source.ended && i < 50; i++) await wait(10);
      assert(source.ended, id + ' did not finish');
      const rms = [Math.sqrt(left / samples), Math.sqrt(right / samples)];
      const balance = 20 * Math.log10(rms[0] / rms[1]);
      assert(Math.min(...rms) > .001, id + ' silent master');
      assert(speaker === 'Driver' ? balance < -.75 : id.startsWith('A') ?
        Math.abs(balance) < 2.7 && (speaker === 'Researcher' ? balance > .65 : balance < -.65) :
        balance > (id.startsWith('R') ? 2 : 3),
        id + ' unexpected left/right balance ' + balance);
      if (isPassengerLine(line)) assert(max > .35 && min < .05 && travel > 1, id + ' stiff mouth signal');
      takes.push({id, speaker, seconds, decoded: round(source.length), startOffset: round(source.offset),
        scheduled: round(source.duration), endedAfter: round(source.ended - source.start), peak: round(source.peak),
        masterRms: rms.map(round), leftMinusRightDb: round(balance), samples,
        jaw: max ? {min: round(min), max: round(max), totalMotion: round(travel)} : null});
      console.log(id, round(source.length), 'seconds, L-R dB', round(balance));
    }

    assert(requests.length === 1 && !played.length, 'priming requested more than A01 or played early');
    film.start();
    for (const line of OPENING_LINES) {
      film.advance(line.start - film.time + .0001);
      await hear(line);
      film.advance(line.end - film.time + .0001);
    }
    film.skip();
    assert(!film.active && !sound.state.caption && requests.length === OPENING_LINES.length, 'opening did not release');
    const actor = {phase: 'waiting', update() { return this; }};
    const director = createDirector({sound, passenger: actor, qa: true});
    const frame = {dt: .05, active: true, input: true, speed: 0, heading: 0, grounded: true,
      position: {x: 0, z: 0}, places: {road: 'test'}};
    const tick = () => { sound.update(frame.dt); director.update(frame); };
    assert(director.qa.force('photographer', {id: 'test', x: 0, y: 0, z: 0, heading: 0}), 'offer rejected');
    tick();
    assert(requests.length === OPENING_LINES.length, 'passing a waiting rider fetched a voice');
    for (const line of Object.values(LINES).filter(line => line.id.startsWith('B'))) {
      if (line.id === 'B03' || line.id === 'B05') {
        actor.phase = line.id === 'B03' ? 'approach' : 'entry';
        tick();
        assert(requests.at(-1).url === line.file, line.id + ' did not warm on approach or entry');
        await wait(350);
        actor.phase = line.id === 'B03' ? 'asking' : 'riding';
        frame.speed = actor.phase === 'riding' ? 12 : 0;
      }
      for (let i = 0; i < 800 && director.state.line !== line.id; i++) tick();
      await hear(line);
      while (director.state.line === line.id) tick();
    }
    director.dispose();
    // Audit any additional recorded groups on the same master. Their natural
    // trigger paths and declines are exercised in separate director tests.
    sound.setSignal(1);
    for (const line of enabled.filter(cue => !/^[AB]/.test(cue.id))) {
      await sound.prepare(line);
      sound.say(line);
      await hear(line);
      sound.cancel();
    }
    const transcript = requests.map(r => r.url);
    assert(played.length === enabled.length && !sound.state.failures && enabled.every(cue => transcript.includes(cue.file)) && transcript.length === enabled.length,
      'unexpected voice count or duplicate download');
    assert(maxOutstanding === 2 && requests.every(r => r.signal.aborted), 'unbounded lookahead or leaked request');

    sound.say({...LINES.W01, recorded: false});
    assert(sound.state.caption === LINES.W01.text && requests.length === enabled.length, 'unvoiced line fetched');
    audio.setVolume(0);
    await film.prepare();
    sound.say(LINES.A01);
    assert(sound.state.caption === LINES.A01.text && requests.length === enabled.length, 'muted line fetched');
    audio.setVolume(.7);
    for (const url of ['/bad.mp3', '/absent.mp3']) {
      const broken = {...LINES.B03, file: url};
      await sound.prepare(broken); sound.say(broken);
      assert(sound.state.caption === broken.text && !sound.speechLevel, 'missing audio lost caption');
    }
    assert(sound.state.failures === 2 && played.length === enabled.length, 'expected two controlled failures');
    sound.stop();
    // Delay delivery across skip. A previous decode cannot play on replay.
    let release;
    hold = new Promise(resolve => { release = resolve; });
    const pending = film.prepare();
    film.start({replay: true}); film.advance(.25);
    await wait(80);
    film.skip(); release(); hold = null;
    await pending;
    await wait(80);
    assert(requests.every(r => r.signal.aborted) && played.length === enabled.length, 'voice leaked across skip');
    await film.prepare();
    film.start({replay: true}); film.advance(.25);
    await wait(285);
    assert(played.length === enabled.length + 1 && energy(meters[0]) > 1e-7, 'replay failed');
    window.dispatchEvent(new Event('blur'));
    await wait(100);
    const frozen = context.currentTime;
    await wait(90);
    assert(context.state === 'suspended' && frozen === context.currentTime && film.held, 'background clock advanced');
    window.dispatchEvent(new Event('focus'));
    await wait(100);
    assert(context.state === 'running' && context.currentTime > frozen && !film.held, 'resume failed');
    film.skip(); audio.setNarrativeMix({weather: 0, vehicle: 0, ambience: 0});
    await wait(400);
    const residual = Math.max(...meters.map(m => Math.sqrt(energy(m))));
    assert(residual < .0001 && !sound.state.caption && requests.every(r => r.signal.aborted), 'skip leaked sound');
    film.dispose(); sound.dispose(); audio.dispose();
    return {sampleRate: context.sampleRate, unlockMs: round(unlockMs), primeStartMs: round(primeStartMs),
      primeMs: round(primeMs), primeCompleteMs: round(primeStartMs + primeMs),
      takes, firstPass: {voiceStarts: takes.length, requests: transcript.length, maxOpenRequests: maxOutstanding,
        failedTakes: 0, totalSeconds: round(takes.reduce((total, t) => total + t.seconds, 0))},
      checks: {concurrentUnlock: true, failedPrimeIsolation: true,
        locked: true, unrecorded: true, muted: true, corrupt: true, missing: true,
        skipDuringFetch: true, replay: true, blur: true, resume: true, skipDuringSpeech: true, skipResidualRms: residual}};
  }
}

(async () => {
  const {createServer} = await import('vite');
  fs.mkdirSync(folder, {recursive: true});
  const report = {passed: false, mode: 'Chromium Web Audio, stepped game clocks, live full-length dialogue, no GPU scene'};
  const server = await createServer({configFile: false, cacheDir: path.join(folder, 'vite'),
    server: {host: '127.0.0.1', port: 0, watch: null, hmr: false},
    optimizeDeps: {include: ['alea', 'tone', 'three'], noDiscovery: true},
    plugins: [{name: 'voice-probe', configureServer(host) {
      host.middlewares.use('/listen', (_, res) => {
        res.setHeader('Content-Type', 'text/html');
        res.end('<link rel="icon" href="data:,"><button>Start</button>');
      });
    }}]});
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
      args: ['--disable-gpu', '--disable-background-timer-throttling']});
    report.browser = browser.version();
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', m => console.log(m.text().slice(0, 200)));
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/listen');
    await page.evaluate(check);
    await page.click('button');
    Object.assign(report, await page.evaluate(() => window.testResult));
    if (errors.length) throw Error(errors.join(', '));
    report.passed = true;
    console.log('Passed', report.firstPass, file);
  } catch (error) {
    report.error = error.message;
    throw error;
  } finally {
    fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
    await browser?.close();
    await server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
