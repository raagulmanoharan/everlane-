const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const result = { checks: [], errors: [], scenes: [], streaming: [] };
const output = path.join(root, 'public/review');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
    page.on('pageerror', e => result.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') result.errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) result.errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5178/?qa=1', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 13, undefined, { timeout: 180000 });
    await page.evaluate(() => window.__everwild.stop());
    const snapshot = () => page.evaluate(() => window.__everwild.snapshot());
    const refresh = () => page.evaluate(() => { for (let i = 0; i < 12; i++) window.__everwild.advance(.01); });
    const shot = async name => {
      const file = path.join(output, `buildings-${name}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 94, timeout: 90000 });
      const state = await snapshot();
      result.scenes.push({ name, file, state });
      return state;
    };
    const initial = result.initial = await shot('mobile');
    assert(initial.buildings.some(b => b.index === 0 && b.type === 'cafe'), 'first café must load at the initial viewpoint');
    assert.equal(new Set(initial.buildings.map(b => b.index)).size, initial.buildings.length, 'each building must have exactly one owning chunk');
    result.checks.push('initial café loaded with the landscape');
    const baseline = initial.buildings.map(b => ({ index: b.index, type: b.type, x: b.x, z: b.z }));
    assert.equal(initial.audio.status, 'locked', 'driving audio must wait for a real user gesture');
    assert.equal(initial.audio.loops, 0, 'audio sources must not be created before interaction');
    await page.locator('#view').tap();
    await page.waitForFunction(() => window.__everwild.snapshot().audio.running, undefined, { timeout: 15000 });
    result.audioUnlocked = (await page.evaluate(() => window.__everwild.advance(.01))).audio;
    assert.equal(result.audioUnlocked.status, 'running');
    assert.equal(result.audioUnlocked.loops, 3, 'engine, wind and rain loops must exist after gesture');
    result.checks.push('audio remains locked until gesture then starts three loops');

    for (const [name, routeZ, index] of [['cafe', 96, 0], ['service', -544, -1], ['lodge', -1184, -2]]) {
      const state = await page.evaluate(z => window.__everwild.relocate(z + 10), routeZ);
      const lot = state.buildings.find(b => b.index === index);
      assert(lot && lot.type === name, `${name} must stream in at its seeded location`);
      const side = lot.side || (lot.x < state.position[0] ? -1 : 1);
      await page.evaluate(side => window.__everwild.look(-side * 1.05, -.015), side);
      await refresh();
      await shot(name);
    }
    result.checks.push('café, service station and lodge render from the Jeep');

    for (const z of [-6000, -12800, 180]) {
      const state = await page.evaluate(z => window.__everwild.relocate(z), z);
      assert(state.chunks <= 81 && state.buildings.length <= 24, 'loaded world detail must remain bounded');
      result.streaming.push({ z, chunks: state.chunks, buildings: state.buildings, memory: state.memory });
    }
    const returned = await snapshot();
    assert.deepEqual(returned.buildings.map(b => ({ index: b.index, type: b.type, x: b.x, z: b.z })), baseline,
      'returning to a location must reproduce the same buildings');
    assert(returned.memory.geometries <= initial.memory.geometries + 40,
      'building geometry must be disposed when chunks stream out');
    assert(returned.memory.textures <= initial.memory.textures + 16,
      'material textures must remain bounded across site types');
    result.checks.push('buildings regenerate identically on return', '81-chunk budget over 12.8 km', 'geometry and texture counts remain bounded');
    const { createRoute } = await import('../src/route.js');
    let seed = 2166136261; for (const c of 'evergreen') seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    const route = createRoute(seed | 0); let resetZ = 0;
    for (let z = -10000; z < 0; z += 25) if (Math.abs(route.derivative(z)) > Math.abs(route.derivative(resetZ))) resetZ = z;
    await page.evaluate(z => { window.__everwild.relocate(z); window.__everwild.advance(1.5, ['gas', 'left']); }, resetZ);
    await page.locator('#reset').tap();
    result.resetSettled = await page.evaluate(() => window.__everwild.advance(.8));
    assert(Math.abs(result.resetSettled.position[0] - (route.center(result.resetSettled.position[2]) - 1.8)) < .15, 'reset must return to its lane');
    result.resetDriven = await page.evaluate(() => window.__everwild.advance(3, ['gas']));
    result.resetLaneError = Math.abs(result.resetDriven.position[0] - (route.center(result.resetDriven.position[2]) - 1.8));
    assert(result.resetLaneError < .6, 'reset heading must follow the route tangent');
    result.checks.push('reset restores the lane and heading on an angled route');
    result.audioDriving = result.resetDriven.audio;
    assert(result.audioDriving.speed > 5 && result.audioDriving.levels.wind > 0, 'motion must drive engine/wind audio');
    result.audioRain = (await page.evaluate(() => { window.__everwild.weather(.9, .9); return window.__everwild.advance(.1); })).audio;
    assert(result.audioRain.levels.rain > .08, 'rain weather must raise the rain audio level');
    result.audioClear = (await page.evaluate(() => { window.__everwild.weather(0, 0); return window.__everwild.advance(.1); })).audio;
    assert.equal(result.audioClear.levels.rain, 0, 'clear weather must silence the rain loop');
    result.checks.push('driving speed and weather modulate audio levels');
    assert.equal(result.errors.length, 0, 'no JavaScript, shader or loading errors');
    result.passed = true;
  } catch (error) {
    result.failure = error.message;
    throw error;
  } finally {
    fs.writeFileSync(path.join(root, 'artifacts/building-scenes-results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ passed: result.passed || false, checks: result.checks, failure: result.failure, errors: result.errors }));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
