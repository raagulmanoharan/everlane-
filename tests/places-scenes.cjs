const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const result = { checks: [], errors: [], scenes: [], streaming: [] };
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.mkdirSync(path.join(root, 'public/review'), { recursive: true });

(async () => {
  const { World } = await import('../src/world.js');
  const { createRegions } = await import('../src/regions.js');
  let seed = 2166136261;
  for (const c of 'evergreen') seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed |= 0;
  const world = Object.assign(Object.create(World.prototype), { seed }), regions = createRegions(seed);
  const village = regions.anchor(-1), mountain = regions.anchor(-2);
  let railView;
  for (let z = mountain.z - 450; z < mountain.z + 450; z += 4) for (const side of [-1, 1]) {
    let score = 0;
    for (let d = -50; d <= -8; d += 2) score += Number(world.barrierAt(side, z + d).kind === 'guardrail');
    score += regions.sample(z).weights.mountain * 10;
    if (world.barrierAt(side, z - 18).kind === 'guardrail' && (!railView || score > railView.score)) railView = { z, side, score };
  }
  assert(railView, 'the mountain region must offer a visible guardrail run');
  result.views = { village: village.z, mountain: mountain.z, guardrail: railView };

  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
    page.on('pageerror', e => result.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') result.errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) result.errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5191/?qa=1', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 13, undefined, { timeout: 180000 });
    result.buildAsset = await page.locator('script[type=module]').getAttribute('src');
    await page.evaluate(() => window.__everwild.stop());
    const snapshot = () => page.evaluate(() => window.__everwild.snapshot());
    const refresh = () => page.evaluate(() => {
      const start = window.__everwild.snapshot().frames;
      let n = 15 - start % 15; if (n < 12) n += 15;
      for (let i = 0; i < n; i++) window.__everwild.advance(.01);
    });
    const descriptorSet = state => state.buildings.map(lot => ({ index: lot.index, type: lot.type, x: lot.x, z: lot.z })).sort((a, b) => String(a.index).localeCompare(String(b.index)));
    const capture = async (name, z, yaw = .12) => {
      await page.evaluate(({ z, yaw }) => { window.__everwild.relocate(z); window.__everwild.look(yaw, -.06); window.__everwild.evolve(5); }, { z, yaw });
      await refresh();
      const state = await snapshot(), file = path.join(root, `public/review/places-${name}.jpg`);
      assert.equal(state.chunks, 81, 'the near world must finish streaming to exactly 81 chunks');
      assert(state.place && state.roadside, 'region and roadside evidence must be exposed');
      assert(state.cockpit.asset.includes('Defender'), 'captures must come from the real enclosed cockpit');
      await page.screenshot({ path: file, type: 'jpeg', quality: 94, timeout: 90000 });
      result.scenes.push({ name, file, state });
      console.log(JSON.stringify({ capture: name, place: state.place, buildings: state.buildings.length, memory: state.memory }));
      return state;
    };
    const initial = await capture('countryside', 180, .12);
    assert.equal(initial.place.type, 'countryside');
    const baselineBuildings = descriptorSet(initial);
    const villageScene = await capture('village', village.z + 108, .12);
    assert.equal(villageScene.place.type, 'village');
    assert(villageScene.buildings.filter(lot => ['cottage', 'shop', 'barn'].includes(lot.type)).length >= 5, 'a village must render a visible cluster rather than one isolated house');
    const mountainScene = await capture('mountain', mountain.z + 125, -regions.sample(mountain.z).mountainSide * .18);
    assert.equal(mountainScene.place.type, 'mountain');
    const railScene = await capture('guardrail', railView.z, -railView.side * .28);
    assert(railScene.roadside.some(cell => (cell.kind || cell.type) === 'guardrail'), 'the guardrail scene must contain rendered rails');
    result.checks.push('distinct countryside, village and mountain cockpit views', 'visible procedural guardrails');

    for (const z of [-6000, -12800, 180]) {
      const state = await page.evaluate(z => window.__everwild.relocate(z), z);
      assert.equal(state.chunks, 81, 'streamed chunks must remain bounded');
      assert.equal(new Set(state.buildings.map(lot => String(lot.index))).size, state.buildings.length, 'lots must have exactly one owning terrain chunk');
      result.streaming.push({ z, place: state.place, buildings: descriptorSet(state), roadside: state.roadside, chunks: state.chunks, memory: state.memory });
    }
    const returned = await snapshot();
    assert.deepEqual(descriptorSet(returned), baselineBuildings, 'returning to the same location must reproduce its buildings');
    assert.deepEqual(returned.place, initial.place, 'place identity and blend weights must survive revisits');
    assert(returned.memory.geometries <= initial.memory.geometries + 40, 'streamed building and barrier geometry must be released after returning');
    assert(returned.memory.textures <= initial.memory.textures + 32, 'shared material textures must remain bounded');
    result.checks.push('81-chunk budget through 12.8 km and return', 'deterministic place and building revisit', 'bounded geometry and textures after streaming');
    assert.equal(result.errors.length, 0, 'no JavaScript, shader or asset-loading errors');
    result.passed = true;
  } catch (error) { result.failure = error.message; throw error; }
  finally {
    fs.writeFileSync(path.join(root, 'artifacts/places-scenes-results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ passed: result.passed || false, checks: result.checks, errors: result.errors, failure: result.failure }));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
