// Isolate the real mixer from the terrain and GPU. A decoded bank can be
// "running" even when Web Audio is suspended or no signal reaches the master.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';

const {chromium, webkit, devices} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const apple = process.argv.includes('--webkit');
const host = await openMapHost();
let browser;
try {
  browser = apple
    ? await webkit.launch({executablePath: process.env.WEBKIT_BIN || undefined})
    : await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
  const page = await browser.newPage({...devices['iPhone 13 landscape']});
  const errors = [], voices = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/audio/narrative/')) voices.push(path);
  });
  await page.goto(host.url + '/credits.html');
  await page.evaluate(async () => {
    const {createDrivingAudio} = await import('/src/drive-audio.js');
    const {createNarrativeSound} = await import('/src/narrative/sound.js');
    const {LINES} = await import('/src/narrative/lines.js');
    const {readUISettings} = await import('/src/game-ui.js');
    const audio = createDrivingAudio({recordingBank:'touring'});
    audio.setVolume(readUISettings().sound / 100);
    // Desktop engines without AudioSession can only check our ownership of
    // its type. A physical phone must still verify the actual output route.
    const nativeSession = !!navigator.audioSession;
    if (!nativeSession) Object.defineProperty(navigator, 'audioSession', {value:{type:'auto'}});
    const muted = createDrivingAudio();
    muted.setVolume(0);
    await muted.unlock();
    if (muted.state.context || navigator.audioSession.type !== 'auto') throw Error('Started a muted device');
    muted.dispose();
    const {playbackSession} = await import('/src/playback-session.js');
    const title = playbackSession();
    title(true);
    document.body.innerHTML = '<button>New Journey</button>';
    const sound = createNarrativeSound({audio, app:document.body});
    window.fixture = {audio, sound, LINES, nativeSession};
    document.querySelector('button').addEventListener('click', () => {
      window.started = audio.unlock(() => sound.prepare(LINES.A01));
      title(false);
    });
  });
  assert.equal(voices.length, 0);
  await page.tap('button');
  await page.waitForFunction(() => window.fixture.audio.running, null, {timeout:5000});
  const result = await page.evaluate(async () => {
    const {audio, sound, LINES, nativeSession} = window.fixture;
    await window.started;
    const session = [navigator.audioSession.type];
    const {context, destination} = audio.getBus();
    const meter = context.createAnalyser();
    meter.fftSize = 2048;
    destination.connect(meter);
    const pcm = new Float32Array(meter.fftSize);
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    async function sample(speech = false) {
      let peak = 0;
      // Some performances begin with a pause of more than 800 ms.
      for (let i = 0; i < (speech ? 36 : 12); i++) {
        await wait(45);
        meter.getFloatTimeDomainData(pcm);
        for (const value of pcm) peak = Math.max(peak, Math.abs(value));
        if (speech && peak > .03) break;
      }
      return peak;
    }
    // Silence other buses so rain or an idling motor cannot pass as speech.
    audio.setNarrativeMix({vehicle:0, weather:0});
    const lines = Object.values(LINES).filter(line => line.recorded && /^[AB]/.test(line.id));
    const speech = {};
    for (const line of lines) {
      await sound.prepare(line);
      sound.say(line);
      speech[line.id] = await sample(true);
      sound.cancel();
      await wait(100);
    }
    audio.setNarrativeMix();
    const timer = setInterval(() => audio.update(0, .04, {rainIntensity:.8}, {rpm:850}, {cockpit:true}), 40);
    await wait(500);
    const idle = await sample();
    const volume = audio.state.volume;
    audio.setVolume(0);
    session.push(navigator.audioSession.type);
    sound.say(LINES.A01);
    await wait(120);
    const muted = await sample();
    const caption = sound.state.caption;
    sound.cancel();
    audio.setVolume(volume);
    session.push(navigator.audioSession.type);
    await context.suspend();
    const runningWhileSuspended = audio.running;
    // An autoplay-blocked resume may still be pending at the next gesture.
    // Only that first Promise is simulated. The retry must restart the same
    // real device and reach its original meter without loading new samples.
    const resume = context.resume.bind(context);
    let release;
    context.resume = () => new Promise(resolve => { release = resolve; });
    const blocked = audio.unlock();
    context.resume = resume;
    const recovered = await Promise.race([audio.unlock(), wait(2000).then(() => false)]);
    release();
    await blocked;
    const resumed = await sample();
    audio.holdRecollection(true);
    audio.holdRecollection(false);
    await wait(250);
    const quickReturn = audio.running;
    await audio.pause();
    const paused = context.state;
    session.push(navigator.audioSession.type);
    clearInterval(timer);
    const report = {volume, speech, idle, muted, caption, runningWhileSuspended, recovered,
      resumed, quickReturn, paused, nativeSession, session,
      starts:sound.state.starts, failures:sound.state.failures, bank:audio.state.engine.status};
    sound.dispose();
    audio.dispose();
    return report;
  });
  console.log(apple ? 'WebKit' : 'Chromium', browser.version(), result);
  assert.equal(result.volume, .7);
  assert.equal(result.bank, 'running');
  assert.equal(result.starts, 22);
  assert.equal(result.failures, 0);
  assert.equal(voices.length, 22);
  assert.equal(new Set(voices).size, 22);
  for (const [id, peak] of Object.entries(result.speech)) assert(peak > .001 && peak < 1, id);
  assert(result.idle > .001);
  assert.equal(result.muted, 0);
  assert.equal(result.caption, 'Memory test. Trial two.');
  assert.equal(result.runningWhileSuspended, false);
  assert.equal(result.recovered, true);
  assert.equal(result.quickReturn, true);
  assert(result.resumed > .001);
  assert.equal(result.paused, 'suspended');
  assert.deepEqual(result.session, ['playback','auto','playback','auto']);
  assert.deepEqual(errors, []);
  if (process.env.PHONE_AUDIO_CAPTURE) {
    const engine = apple ? 'webkit' : 'chromium';
    const report = {engine, version:browser.version(), profile:'iPhone 13 landscape',
      measurement:'Peak absolute master signal sampled until the first audible speech (up to 1.62 s).',
      simulation:'Pending first resume and, where nativeSession is false, the audioSession type property.',
      requests:voices.length, unique:new Set(voices).size, errors, ...result};
    mkdirSync('artifacts/phone-audio', {recursive:true});
    writeFileSync('artifacts/phone-audio/' + engine + '.json', JSON.stringify(report, null, 2) + '\n');
  }
} finally {
  await browser?.close();
  await host.close();
}
