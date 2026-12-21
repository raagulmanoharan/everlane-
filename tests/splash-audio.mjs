// Exercise real Web Audio in isolation. Do not start the game or its renderer.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const host = await openMapHost();
let browser;
try {
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
  const page = await browser.newPage({isMobile: true, hasTouch: true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(host.url + '/credits.html');
  const report = await page.evaluate(async () => {
    const {createSplashAudio} = await import('/src/splash-audio.js');
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const contexts = [], messages = [], sources = [];
    let fallback = false;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        contexts.push(this);
        if (fallback) Object.defineProperty(this, 'audioWorklet', {value: null});
      }
      createGain() { const gain = super.createGain(); this.master ??= gain; return gain; }
      createBufferSource() {
        const source = super.createBufferSource();
        const start = source.start.bind(source);
        source.start = (when, ...args) => {
          start(when, ...args);
          sources.push({when, length:source.buffer.duration, loop:source.loop, duration:(args[1] ?? source.buffer.duration) / source.playbackRate.value});
        };
        return source;
      }
    };
    window.AudioWorkletNode = class extends AudioWorkletNode {
      constructor(...args) {
        super(...args);
        const send = this.port.postMessage.bind(this.port);
        this.port.postMessage = data => { messages.push(structuredClone(data)); send(data); };
      }
    };
    localStorage.setItem('everwild.interface.v1', '{"sound":0}');
    const audio = createSplashAudio();
    audio.stroke();
    await audio.thunder(2);
    await audio.setHidden(true);
    await audio.setHidden(false);
    const before = contexts.length;
    await audio.unlock();
    const muted = contexts.length;
    await audio.setVolume(.7);
    await audio.unlock();
    const [ctx] = contexts;
    const splitter = ctx.createChannelSplitter(2);
    ctx.master.connect(splitter);
    const meters = [ctx.createAnalyser(), ctx.createAnalyser()];
    meters.forEach((meter, i) => { meter.fftSize = 8192; splitter.connect(meter, i); });
    await wait(1200);
    const [left,right] = meters.map(m => {
      const data = new Float32Array(m.fftSize);
      m.getFloatTimeDomainData(data);
      return data;
    });
    const rms = a => Math.sqrt(a.reduce((sum, value) => sum + value ** 2, 0) / a.length);
    const rain = [rms(left), rms(right), rms(left.map((x, i) => x - right[i]))];
    audio.stroke();
    await audio.thunder(2.4);
    await audio.setHidden(true);
    audio.stroke();
    await audio.thunder(1);
    const paused = ctx.state;
    await audio.setHidden(false);
    const resumed = ctx.state;
    await Promise.all([audio.setHidden(true), audio.setHidden(false)]);
    const quickReturn = ctx.state;
    audio.dispose();
    audio.dispose();
    await audio.unlock();
    audio.stroke();
    await audio.thunder(0);
    await wait(140);
    const worklet = {rain, paused, resumed, quickReturn, sources: sources.splice(0), messages};
    fallback = true;
    const older = createSplashAudio({volume: .6});
    await older.unlock();
    await wait(400);
    await older.thunder(1.8);
    older.stroke();
    await older.setVolume(0);
    older.dispose();
    await wait(100);
    fallback = false;
    const short = createSplashAudio({volume: .7});
    const loading = short.unlock();
    short.dispose();
    await loading;
    await wait(100);
    window.AudioContext = undefined;
    const none = createSplashAudio({volume: .7});
    await none.unlock();
    none.stroke();
    await none.thunder(2);
    none.dispose();
    return {before, muted, states: contexts.map(c => c.state), worklet, fallback: sources.length};
  });
  assert.equal(report.before, 0);
  assert.equal(report.muted, 0);
  assert.deepEqual(report.states, ['closed', 'closed', 'closed']);
  const {rain, paused, resumed, sources, messages} = report.worklet;
  assert(rain.every(r => r > .001 && r < .1), 'gentle rain with independent stereo channels');
  assert.equal(paused, 'suspended');
  assert.equal(resumed, 'running');
  assert.equal(report.worklet.quickReturn, 'running');
  assert.equal(sources.filter(s=>s.loop && Math.abs(s.length-13.2)<.09).length,1);
  const sweeps=sources.filter(s=>!s.loop && Math.abs(s.length-4)<.09);
  assert.equal(sweeps.length, 2);
  assert(Math.abs(sweeps[1].when - sweeps[0].when - 1.43 * .535) < .001);
  assert(Math.abs(sweeps[0].duration + sweeps[1].duration - 1.43) < .001);
  const flashes = messages.filter(m => m.type === 'thunder');
  assert.equal(flashes.length, 1);
  assert(Math.abs(flashes[0].event.when - flashes[0].event.time - 2.4) < .01);
  assert.equal(messages.at(-1).type, 'dispose');
  assert.equal(report.fallback, 6, 'native fallback nodes, recorded rain, rolling thunder and both blade passes');
  assert.deepEqual(errors, []);
  console.log('Splash audio passed', {rain, paused, resumed, states: report.states});
} finally {
  await browser?.close();
  await host.close();
}
