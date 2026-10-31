const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const smoke = process.env.SCENERY_SMOKE === '1';
const materialOnly = process.env.SCENERY_MATERIAL_ONLY === '1';
const result = { smoke, materialOnly, checks: [], errors: [], assets: [], captures: [], streaming: [] };
const summer = { elapsed: 1800 * 10.5, weatherAmount: .17, wetness: .15, cloudCover: .62, mist: .28, mood: .58, warmth: .24, wind: .78 };
const autumn = { ...summer, elapsed: 1800 * 17.5, wetness: .43, weatherAmount: .28, cloudCover: .74, mist: .39, mood: .68, warmth: .18 };
const winter = { ...summer, elapsed: 1800 * 24.5, wetness: .45, weatherAmount: .48, cloudCover: .82, mist: .48, mood: .70, warmth: .04 };
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.mkdirSync(path.join(root, 'public/review'), { recursive: true });

function sharedTrees(before, after, label) {
  const previous = new Map(before.map(t => [t.id, t]));
  const shared = after.filter(t => previous.has(t.id));
  assert(shared.length > 5, `${label}: enough nearby trees must overlap for the comparison`);
  for (const tree of shared) assert.deepEqual(tree, previous.get(tree.id), `${label}: ${tree.id} must keep its transform`);
  return shared.length;
}

function inspectRaster(file) {
  const evidence = JSON.parse(execFileSync('python', ['-c', "import json,sys;from PIL import Image,ImageStat;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;crop=im.crop((int(w*.10),int(h*.15),int(w*.90),int(h*.85)));print(json.dumps({'size':[w,h],'range':[b-a for a,b in crop.getextrema()],'stddev':ImageStat.Stat(crop).stddev}))", file], { encoding: 'utf8' }));
  assert(Math.max(...evidence.range) > 40 && Math.max(...evidence.stddev) > 5, `${file}: scene must contain rendered detail rather than a cleared canvas`);
  return evidence;
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
    page.on('pageerror', e => { result.errors.push(e.message); console.error('PAGE', e.message); });
    page.on('console', m => { if (m.type() === 'error') { result.errors.push(m.text()); console.error('CONSOLE', m.text().slice(0, 6000)); } });
    page.on('response', r => {
      if (r.status() >= 400) result.errors.push(`${r.status()} ${r.url()}`);
      if (/\.(glb|jpg|png)(?:\?|$)/.test(r.url())) result.assets.push(r.url());
    });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5193/?qa=1', { waitUntil: 'networkidle', timeout: 180000 });
    await page.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 2 || document.getElementById('error')?.hidden === false, undefined, { timeout: 240000 });
    assert.equal(result.errors.length, 0, 'initial scene must compile and load without errors');
    await page.evaluate(() => window.__everwild.stop());
    result.buildAsset = await page.locator('script[type=module]').getAttribute('src');
    const snapshot = () => page.evaluate(() => window.__everwild.snapshot());
    const trees = () => page.evaluate(() => window.__everwild.scenery());
    const refresh = (n = 2) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__everwild.advance(0); }, n);
    const capture = async (name, artifact = false) => {
      if (!artifact && !smoke) await page.evaluate(() => { const n = (15 - window.__everwild.snapshot().frames % 15) % 15; for (let i = 0; i < n; i++) window.__everwild.advance(0); });
      const file = path.join(root, smoke || artifact ? `artifacts/scenery-${smoke ? 'smoke-' : ''}${name}.${artifact ? 'png' : 'jpg'}` : `public/review/scenery-${name}.jpg`);
      await page.screenshot({ path: file, ...(artifact ? {} : { type: 'jpeg', quality: 94 }), timeout: 120000 });
      const state = await snapshot(); result.captures.push({ name, file, state, raster: inspectRaster(file) });
      console.log(JSON.stringify({ capture: name, file, chunks: state.chunks, vegetation: state.scenery?.vegetation, errors: result.errors.length }));
      return state;
    };

    result.initial = await snapshot();
    assert.equal(result.initial.scenery.loadedChunks, 81, 'the initial scene must already have its complete reserve');
    assert.equal(result.initial.scenery.pendingChunks, 0, 'first visible frame must not wait for terrain generation');
    assert(result.initial.scenery.vegetation.ready, 'trees must be ready before the game becomes visible');
    assert.equal(result.initial.scenery.wholeTreeBillboards, 0);
    assert.equal(result.initial.scenery.vegetation.wholeTreeSprites, 0);
    assert(!result.assets.some(url => /impostor|scenic-oak-[ab]\.glb/.test(url)), 'the old whole-tree cutouts and oversized trees must not load');
    assert(result.assets.some(url => /living-oak-a\.glb/.test(url)) && result.assets.some(url => /living-oak-b\.glb/.test(url)));
    result.checks.push('complete initial terrain and 3D tree assets before the first visible scene');

    await page.locator('#view').tap(); await refresh();
    assert.equal((await snapshot()).camera.mode, 'third-person');
    await page.evaluate(climate => { window.__everwild.relocate(180); window.__everwild.climate(climate); }, summer);
    await refresh(); result.green = await capture('green');
    const initialTrees = await trees();
    const initialAssets = new Set(result.assets);

    await page.evaluate(() => { window.__everwild.relocate(263); window.__everwild.look(.34, -.04); });
    await refresh(); result.detail = await capture('detail');
    if (smoke) {
      assert.equal(result.errors.length, 0, 'first integrated scenes must compile without errors');
      result.passed = true;
      return;
    }

    await page.evaluate(() => { window.__everwild.relocate(180); window.__everwild.look(.24, -.08); });
    await refresh();
    if (!materialOnly) {
    const beforeLook = await trees(), revision = (await snapshot()).scenery.generationRevision;
    for (const yaw of [-1.1, 1.1, .24]) await page.evaluate(yaw => window.__everwild.look(yaw, -.08), yaw);
    assert.deepEqual(await trees(), beforeLook, 'looking away and back must not replace trees');
    assert.equal((await snapshot()).scenery.generationRevision, revision, 'looking around must not generate chunks');
    result.checks.push('look-away/return keeps all tree identities and transforms');

    result.crossing = await page.evaluate(() => window.__everwild.advance(5, ['gas']));
    assert(result.crossing.position[2] < 160, 'driving must cross a streaming cell boundary');
    assert(result.crossing.scenery.loadedChunks <= 121);
    const sharedDuringCrossing = sharedTrees(beforeLook, await trees(), 'cell crossing');
    const drain = [];
    for (let i = 0; i < 12 && (await snapshot()).scenery.pendingChunks > 0; i++) {
      await refresh(1); const state = await snapshot();
      assert(state.scenery.loadedChunks <= 121); drain.push(state.scenery);
    }
    const drained = await snapshot(); assert.equal(drained.scenery.pendingChunks, 0); assert.equal(drained.scenery.loadedChunks, 81);
    result.streaming.push({ kind: 'driven boundary', sharedTrees: sharedDuringCrossing, drain, final: drained.scenery });
    result.checks.push('forward driving retains visible tree transforms while the reserve is rebuilt');

    await page.evaluate(climate => { window.__everwild.relocate(180); window.__everwild.look(.70, -.02); window.__everwild.climate(climate); window.__everwild.effects(false); }, summer);
    await refresh();
    assert(await page.evaluate(() => typeof window.__everwild.windFrame === 'function'), 'a wind-only rendering hook must isolate motion from sky and film grain');
    result.windA = await page.evaluate(t => window.__everwild.windFrame(t), summer.elapsed);
    await capture('wind-a', true);
    result.windB = await page.evaluate(t => window.__everwild.windFrame(t), summer.elapsed + 2);
    await capture('wind-b', true);
    const windState = await snapshot();
    assert(windState.scenery.vegetation.wind > .6);
    assert.equal(windState.scenery.vegetation.time, summer.elapsed + 2);
    assert(result.windA.scenery.vegetation.sample.some((tree, i) => Math.hypot(...tree.crownBend.map((v, axis) => v - result.windB.scenery.vegetation.sample[i].crownBend[axis])) > .01), 'wind must deform crowns by a visible world-space amount');
    assert.deepEqual(await trees(), initialTrees, 'wind animation must not change placement');
    result.checks.push('wind-only frames keep placement, weather, camera and grain fixed while tree shader time changes');
    await page.evaluate(() => { window.__everwild.effects(true); window.__everwild.look(.24, -.08); });
    }

    for (const [name, climate] of [['autumn', autumn], ['winter', winter]]) {
      await page.evaluate(climate => window.__everwild.climate(climate), climate); await refresh();
      const state = await capture(name); result[name] = state;
      assert.equal(state.weather.season, name === 'autumn' ? 'Autumn' : 'Winter');
      assert.deepEqual(await trees(), initialTrees, 'season changes must preserve trees and terrain layout');
    }
    assert(result.winter.scenery.vegetation.leafRetention < result.green.scenery.vegetation.leafRetention, 'winter must thin the canopy');
    result.checks.push('same-location autumn and winter material/canopy changes preserve world identity');

    await page.evaluate(climate => { window.__everwild.relocate(-1337); window.__everwild.climate(climate); }, { ...autumn, elapsed: summer.elapsed });
    await refresh(); result.village = await capture('village');
    assert.equal(result.village.place.type, 'village'); assert(result.village.buildings.some(b => b.settlement));
    result.checks.push('village paving, structures and generated boundaries render with the new surfaces');

    if (!materialOnly) {
    for (const z of [-12800, 180]) {
      const state = await page.evaluate(z => window.__everwild.relocate(z), z);
      assert.equal(state.scenery.loadedChunks, 81); assert.equal(state.scenery.pendingChunks, 0);
      result.streaming.push({ z, memory: state.memory, scenery: state.scenery });
    }
    sharedTrees(initialTrees, await trees(), '12.8 km return');
    assert.deepEqual(await trees(), initialTrees, 'returning to the starting location must restore exactly the same trees');
    const returned = await snapshot();
    assert(returned.memory.geometries <= result.green.memory.geometries + 40 && returned.memory.textures <= result.green.memory.textures + 12, 'resources must remain bounded after travelling and returning');
    assert(result.assets.every(url => initialAssets.has(url)), 'turning or streaming must not fetch late replacement scenery assets');
    result.checks.push('12.8 km trip and return restores seeded scenery with bounded resources and no late asset fetches');
    }

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForFunction(() => document.querySelector('#game canvas').width === Math.round(1280 * window.__everwild.snapshot().post.pixelRatio));
    await page.evaluate(climate => { window.__everwild.relocate(180); window.__everwild.climate(climate); window.__everwild.view('cockpit'); }, summer); await refresh(12);
    await capture('cockpit-wide', true);
    result.wideViewport = (await snapshot()).viewport;
    assert.deepEqual(result.wideViewport, { width: 1280, height: 720 });
    await page.close();
    const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
    desktop.on('pageerror', e => result.errors.push('Desktop: ' + e.message));
    desktop.on('console', m => { if (m.type() === 'error') result.errors.push('Desktop: ' + m.text()); });
    await desktop.goto(process.env.GAME_URL || 'http://127.0.0.1:5193/?qa=1', { waitUntil: 'networkidle', timeout: 180000 });
    await desktop.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 2, undefined, { timeout: 240000 });
    await desktop.evaluate(climate => { window.__everwild.stop(); window.__everwild.view('third-person'); window.__everwild.climate(climate); window.__everwild.advance(0); }, summer);
    result.desktop = await desktop.evaluate(() => window.__everwild.snapshot());
    assert.equal(result.desktop.ao, false, 'desktop avoids the screen-space ambient occlusion pass');
    const desktopFile = path.join(root, 'artifacts/scenery-desktop.png');
    await desktop.screenshot({ path: desktopFile, timeout: 120000 });
    result.captures.push({ name: 'desktop', file: desktopFile, state: result.desktop, raster: inspectRaster(desktopFile) });
    result.checks.push('wide landscape layout and desktop ambient occlusion/shadow path compile');
    assert.equal(result.errors.length, 0, 'no shader, JavaScript or asset errors');
    result.passed = true;
  } catch (error) { result.failure = error.message; throw error; }
  finally {
    const report = path.join(root, `artifacts/scenery-${smoke ? 'smoke' : materialOnly ? 'material' : 'fidelity'}-results.json`);
    fs.writeFileSync(report, JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ passed: !!result.passed, report, checks: result.checks, errors: result.errors, failure: result.failure }));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
