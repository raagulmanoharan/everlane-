// Real Web Audio, touring samples, V6 opening and input hooks. Simulate
// visibility events and device refusal because headless browsers do not
// receive calls or lock screens. Run again with --webkit on a WebKit host.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';

const {chromium, webkit, devices} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const apple = process.argv.includes('--webkit');
const browser = await (apple ? webkit : chromium).launch({
  executablePath: apple ? process.env.WEBKIT_BIN || undefined : process.env.CHROMIUM_PATH || '/usr/bin/chromium'
});
const host = await openMapHost();
try {
  const page = await browser.newPage({...devices['iPhone 13 landscape']});
  const errors = [], voices = [], motor = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/audio/story-v6/')) voices.push(path);
    if (path.includes('/assets/v8/') || path.includes('/engine-bmw-') || path.includes('/engine-rally-')) motor.push(path);
  });
  page.setDefaultTimeout(10000);
  await page.goto(host.url + '/credits.html');
  await page.evaluate(async () => {
    const {createDrivingAudio} = await import('/src/drive-audio.js');
    const {bindDrivingAudio} = await import('/src/drive-audio-lifecycle.js');
    const {createNarrativeSound} = await import('/src/narrative/sound.js');
    const {createOpening} = await import('/src/narrative/opening.js');
    const {OPENING_LINES} = await import('/src/narrative/v6-lines.js');
    const app = document.body;
    app.innerHTML = '<button id="play">Play</button><button id="drive">Drive</button>';
    const f = window.fixture = {playing:false, pending:false, devices:0, OPENING_LINES};
    const audio = f.audio = createDrivingAudio({recordingBank:'touring', contextFactory(){
      f.devices++;
      return f.ctx = new AudioContext();
    }});
    const sound = f.sound = createNarrativeSound({audio, app});
    // Keep the room, page and chair out of the opening speech measurement.
    sound.setVolume('effects', 0);
    const film = f.film = createOpening({app, sound, audio, reducedMotion:{matches:true},
      cockpit:{glazing:{state:{wiperMode:'Auto'}, setWiperMode(){}, recollect(){}}},
      getView:()=> 'cockpit', cut(){}, finish(){}});
    f.unbind = bindDrivingAudio(audio,{playing:()=>f.playing, pending:()=>f.pending, film});
    f.hide = hidden => {
      if (hidden) Object.defineProperty(document,'hidden',{configurable:true, value:true});
      else delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    document.querySelector('#play').onclick = () => {
      f.pending = true;
      sound.opening(0);
      f.started = audio.unlock(() => film.prepare());
    };
    f.measure = async () => {
      const samples = new Float32Array(f.meter.fftSize);
      let peak = 0;
      for (let i = 0; i < 18; i++) {
        await new Promise(resolve => setTimeout(resolve, 40));
        f.meter.getFloatTimeDomainData(samples);
        for (const value of samples) peak = Math.max(peak, Math.abs(value));
      }
      return peak;
    };
  });
  const run = () => page.waitForFunction(() => fixture.audio.running);
  const suspended = () => page.waitForFunction(() => fixture.ctx.state === 'suspended' && !fixture.audio.running);
  const hide = hidden => page.evaluate(value => fixture.hide(value), hidden);

  // Automatic silent entry and synthetic input cannot start a new context.
  assert.equal(await page.evaluate(() => {
    fixture.playing = true;
    fixture.hide(true);
    fixture.hide(false);
    document.dispatchEvent(new Event('touchend'));
    fixture.playing = false;
    return fixture.devices;
  }), 0);
  await page.tap('#play');
  assert.equal(await page.evaluate(() => fixture.started), true);
  await hide(true); // Still in the preparation gate
  await suspended();
  await hide(false);
  await run();
  await page.evaluate(async () => {
    const f = fixture;
    f.pending = false;
    f.playing = true;
    f.film.start();
    await f.sound.prepare(f.OPENING_LINES[0]);
    f.meter = f.ctx.createAnalyser();
    f.audio.getBus().destination.connect(f.meter);
    f.film.advance(1.83);
    window.dispatchEvent(new Event('blur'));
    f.hide(true);
  });
  await suspended();
  await hide(false);
  await suspended(); // Still blurred
  assert.deepEqual(await page.evaluate(() => {
    fixture.film.advance(9);
    return [fixture.film.time, fixture.sound.state.caption, fixture.sound.state.starts];
  }), [1.83, 'Take your time.', 1]);
  // Simulate a rejected foreground resume. A trusted touch must recover
  // the original graph without replaying the take or fetching it twice.
  await page.evaluate(() => {
    fixture.ctx.resume = async () => {throw new DOMException('Gesture required','NotAllowedError');};
    window.dispatchEvent(new Event('focus'));
    fixture.film.advance(12); // Discard hidden time
    fixture.film.advance(.2);
    delete fixture.ctx.resume;
  });
  assert.deepEqual(await page.evaluate(() => [fixture.audio.interrupted,fixture.film.time]), [true,1.83]);
  await page.tap('#drive');
  await run();
  const first = await page.evaluate(() => fixture.measure());
  assert(first > .01 && first < 1, 'Opening speech must reach the master');
  assert.deepEqual(voices.filter(path => path.endsWith('/opening01.mp3')), ['/audio/story-v6/opening01.mp3']);
  assert.equal(await page.evaluate(() => fixture.sound.state.starts), 1);

  // A denied device cannot freeze the film. A key press during the lead-in
  // to the next take restores the device and prepares the next phrase.
  await page.evaluate(async () => {
    await fixture.ctx.suspend();
    fixture.film.advance(1.6);
  });
  assert(await page.evaluate(() => fixture.film.time > 3.28));
  await page.keyboard.press('ArrowRight');
  await run();
  await page.evaluate(() => {
    fixture.film.skip();
    fixture.timer = setInterval(() => fixture.audio.update(0,.04,{}, {rpm:850}, {cockpit:true}), 40);
  });
  await hide(true);
  await suspended();
  await hide(false);
  await run();
  const idle = await page.evaluate(() => fixture.measure());
  assert(idle > .001 && idle < 1, 'No idle motor after backgrounding');
  // A delayed older resume must not run its callback after a new gesture.
  await page.evaluate(async () => {
    const f = fixture;
    await f.ctx.suspend();
    f.ctx.resume = () => new Promise(resolve => { f.release = resolve; });
    f.blocked = f.audio.unlock(() => { f.stale = true; });
    delete f.ctx.resume;
  });
  await page.tap('#drive');
  await run();
  assert.equal(await page.evaluate(async () => {
    fixture.release();
    await fixture.blocked;
    return !!fixture.stale;
  }), false);
  await page.evaluate(async () => {
    fixture.playing = false;
    await fixture.audio.pause();
    fixture.hide(true);
    fixture.hide(false);
  });
  await page.tap('#drive');
  await suspended();
  await page.evaluate(() => {fixture.playing = true; fixture.audio.setVolume(0);});
  await page.tap('#drive');
  await suspended();
  await page.evaluate(() => fixture.audio.setVolume(.7));
  await page.tap('#drive');
  await run();
  const resumed = await page.evaluate(() => fixture.measure());
  assert(resumed > .001 && resumed < 1);
  const result = await page.evaluate(() => {
    const {audio,film,sound,devices,unbind,timer} = fixture;
    clearInterval(timer);
    const state = {devices,volume:audio.state.volume,bank:audio.state.engine.status,failures:sound.state.failures};
    unbind();
    film.dispose();
    sound.dispose();
    audio.dispose();
    return state;
  });
  assert.deepEqual(result, {devices:1,volume:.7,bank:'running',failures:0});
  assert.equal(motor.length, 8);
  assert.equal(new Set(motor).size, 8);
  assert.equal(motor.filter(path=>path.includes("/assets/v8/chevy-")).length, 8);
  assert.deepEqual(errors, []);
  console.log(apple ? 'WebKit' : 'Chromium', browser.version(), {first,idle,resumed,voices,motor: motor.length,...result});
} finally {
  await browser.close();
  await host.close();
}
