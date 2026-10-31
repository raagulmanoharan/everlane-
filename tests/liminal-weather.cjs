const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts');
fs.mkdirSync(output, { recursive: true });
const result = { checks: [], errors: [], captures: [], streaming: [] };

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    page.on('pageerror', e => result.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') result.errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) result.errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5177/?qa=1', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 4, undefined, { timeout: 180000 });
    await page.evaluate(() => window.__everwild.stop());
    const snapshot = () => page.evaluate(() => window.__everwild.snapshot());
    const capture = async name => {
      const file = path.join(output, `liminal-${name}.png`);
      await page.screenshot({ path: file, timeout: 90000 });
      result.captures.push(file);
      return file;
    };
    result.initial = await snapshot();
    assert(result.initial.cockpit.glass.meshCount > 0, 'weather shader must be bound to actual window meshes');
    assert(result.initial.driverEye.every(Number.isFinite), 'driver eye must be finite');
    result.checks.push('weather shader bound to actual model glass');

    result.dry = await page.evaluate(() => window.__everwild.weather(0, 0));
    assert.equal(result.dry.cockpit.glass.rain, 0, 'clear conditions must not spawn falling droplets');
    const dryFile = await capture('dry-mobile');
    result.rain = await page.evaluate(() => { window.__everwild.weather(.9, .9); window.__everwild.advance(3); for(let i=0;i<12;i++)window.__everwild.advance(.06); return window.__everwild.snapshot(); });
    assert(result.rain.cockpit.glass.rain > .8, 'rain must drive the glass rain uniform');
    assert(result.rain.cockpit.glass.wetness > result.dry.cockpit.glass.wetness, 'rain must wet the glass');
    assert.equal(result.rain.cockpit.glass.wipers, 2, 'authored model must have two wipers');
    assert(result.rain.cockpit.glass.wipersActive && result.rain.cockpit.glass.wiperAngle > .01, 'rain must sweep actual wipers');
    assert(result.rain.cockpit.glass.wiperMeshAngles.every(a => Math.abs(a + result.rain.cockpit.glass.wiperAngle) < .001), 'actual wiper quaternions must follow commanded sweep');
    const rainFile = await capture('rain-mobile');
    assert.notEqual(fs.readFileSync(dryFile).toString('base64'), fs.readFileSync(rainFile).toString('base64'), 'rain render must differ from clear render');
    const time = result.rain.cockpit.glass.time;
    result.animated = await page.evaluate(() => window.__everwild.advance(.5));
    assert(result.animated.cockpit.glass.time > time, 'droplet animation clock must advance');
    result.checks.push('clear conditions stop falling droplets', 'rain drives wetness and droplets', 'rain animation advances');

    result.parked = await page.evaluate(() => { window.__everwild.weather(0, 0); return window.__everwild.advance(2); });
    assert(!result.parked.cockpit.glass.wipersActive && result.parked.cockpit.glass.wiperAngle === 0, 'wipers must park after rain stops');
    result.checks.push('rain sweeps both authored wiper meshes', 'wipers park after rain stops');
    await page.evaluate(() => window.__everwild.weather(.3, .15));
    for (const z of [180, -600, -1800, -6000, 180]) {
      const state = await page.evaluate(z => window.__everwild.relocate(z), z);
      assert(state.position.every(Number.isFinite), 'streamed position must remain finite');
      assert(state.chunks <= 81, `chunk count remains bounded at ${z}`);
      assert(state.render.calls > 0 && state.render.triangles > 0, 'streamed terrain must render');
      result.streaming.push({ z, chunks: state.chunks, calls: state.render.calls, triangles: state.render.triangles });
    }
    result.checks.push('streaming stays bounded across 6 km and return');
    if (Number.isFinite(Number(process.env.LIMINAL_CAPTURE_Z))) await page.evaluate(z => window.__everwild.relocate(z), Number(process.env.LIMINAL_CAPTURE_Z));
    await page.evaluate(() => window.__everwild.look(.50, -.08));
    await capture('look-mobile');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.__everwild.look(0, -.08));
    result.portraitLayout = await page.evaluate(() => {
      const app = document.getElementById('app'), b = app.getBoundingClientRect();
      return { internal: [app.clientWidth, app.clientHeight], bounds: [b.width, b.height], transform: getComputedStyle(app).transform };
    });
    assert.deepEqual(result.portraitLayout.internal, [844, 390]);
    assert.deepEqual(result.portraitLayout.bounds, [390, 844]);
    await capture('portrait');
    result.checks.push('portrait device retains landscape game surface');

    result.imageStats = JSON.parse(execFileSync('python3', ['-c', `import sys,json\nfrom PIL import Image,ImageStat\nout=[]\nfor p in sys.argv[1:]:\n im=Image.open(p).convert('RGB'); w,h=im.size; crop=im.crop((int(w*.25),int(h*.15),int(w*.75),int(h*.55))); stats=ImageStat.Stat(crop); out.append({'file':p,'mean':stats.mean,'stddev':stats.stddev})\nprint(json.dumps(out))`, dryFile, rainFile], { encoding: 'utf8' }));
    for (const entry of result.imageStats) {
      assert(entry.mean.reduce((a,b) => a+b, 0) / 3 > 18, 'windshield region must not be black');
      assert(entry.stddev.some(v => v > 6), 'windshield region must retain visible scene contrast');
    }
    result.checks.push('daylight windshield contains visible scene contrast');
    assert.equal(result.errors.length, 0, 'no browser, shader or asset loading errors');
    result.passed = true;
  } catch (error) {
    result.failure = error.message; throw error;
  } finally {
    fs.writeFileSync(path.join(output, 'liminal-weather-results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ passed: result.passed || false, checks: result.checks, failure: result.failure, errors: result.errors }));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
