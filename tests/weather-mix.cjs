const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const report = { errors: [] };
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => report.errors.push(e.message));
    await page.goto('http://127.0.0.1:5400/credits.html');
    report.mix = await page.evaluate(async () => {
      const { createDrivingAudio } = await import('/src/drive-audio.js');
      const ctx = new AudioContext(), analyser = ctx.createAnalyser(), mute = ctx.createGain();
      analyser.fftSize = 4096; mute.gain.value = 0; analyser.connect(mute); mute.connect(ctx.destination);
      const compressor = ctx.createDynamicsCompressor.bind(ctx);
      ctx.createDynamicsCompressor = () => { const node = compressor(); node.connect(analyser); return node; };
      const audio = createDrivingAudio({ contextFactory: () => ctx, seed: 'full-weather-mix' });
      await audio.unlock();
      const spatial = { cockpit: false, position: { x: 0, y: 0, z: 0 }, forward: { x: 0, z: -1 } };
      const weather = { elapsed: 0, seasonIndex: 1, weatherAmount: 0, wind: .4, mist: .8, daylight: .1 };
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const samples = new Float32Array(analyser.fftSize);
      const level = () => { analyser.getFloatTimeDomainData(samples); return { rms: Math.sqrt(samples.reduce((s, x) => s + x * x, 0) / samples.length), peak: samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0) }; };
      audio.update(0, .016, weather, {}, spatial); await wait(1500); const idle = level();
      audio.update(0, .016, { ...weather, weatherAmount: 1 }, {}, spatial); await wait(2500); const rain = level();
      audio.update(0, .016, { ...weather, weatherAmount: 1, storm: { event: { id: 'near', time: 0, distance: 400, energy: 1, seed: 1227, x: -400, z: 0 } } }, {}, spatial);
      await wait(1200); let thunderPeak = 0;
      for (let i = 0; i < 30; i++) { thunderPeak = Math.max(thunderPeak, level().peak); await wait(50); }
      audio.update(0, .016, { ...weather, weatherAmount: 1 }, {}, { ...spatial, cockpit: true }); await wait(1200); const cabin = level();
      const state = audio.state; audio.dispose(); return { idle, rain, thunderPeak, cabin, weatherProcessor: state.weather.status, idleLevel: state.levels.idle };
    });
    assert.equal(report.mix.weatherProcessor, 'running');
    assert(report.mix.idle.rms > .001 && report.mix.idleLevel > 0);
    assert(report.mix.rain.rms < report.mix.idle.rms * 1.6, 'rain must not dominate the parked engine');
    assert(report.mix.thunderPeak < .18, 'even a close high-energy strike stays below an abrupt foreground peak');
    assert(report.mix.cabin.rms < report.mix.idle.rms * 1.4);
    assert.deepEqual(report.errors, []); report.passed = true;
    console.log(JSON.stringify(report, null, 2));
  } finally { fs.writeFileSync('artifacts/weather-mix.json', JSON.stringify(report, null, 2)); await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
