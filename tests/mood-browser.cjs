const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname, '..'), result = { checks: [], errors: [], captures: [] };
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.mkdirSync(path.join(root, 'public/review'), { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
    page.on('pageerror', e => result.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') result.errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) result.errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5180/?qa=1', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 13, undefined, { timeout: 180000 });
    const snapshot = () => page.evaluate(() => window.__everwild.snapshot());
    const frames = async n => { const first = (await snapshot()).frames; await page.waitForFunction(target => window.__everwild.snapshot().frames >= target, first + n, { timeout: 180000 }); };
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const center = async (selector, id) => { const b = await page.locator(selector).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, id }; };
    result.initial = await snapshot();
    assert(/Defender|Land Rover/i.test(result.initial.cockpit.asset), 'the classic enclosed vehicle must be loaded');
    assert.equal(result.initial.cockpit.mirrors, 3, 'the enclosed cabin must have three live mirrors');
    assert(result.initial.post.enabled && result.initial.post.order.includes('hdr-bloom') && result.initial.post.order.includes('film-grain'));
    assert(result.initial.post.bloomResolution[0] <= 900 && result.initial.post.bloomResolution[1] > 0, 'mobile bloom targets must remain bounded');
    result.checks.push('vintage cabin and mobile HDR/film pipeline load');

    const gas = await center('[data-control=gas]', 1), left = await center('[data-control=left]', 2);
    await touch('touchStart', [gas, left]); await frames(10);
    result.driving = await snapshot();
    assert(result.driving.speed > 5, 'touch throttle must accelerate');
    assert(result.driving.cockpit.wheelAngle > .4, 'touch steering must turn the wheel');
    assert(Math.abs(Math.abs(result.driving.cockpit.meshWheelAngle) - result.driving.cockpit.wheelAngle) < .01, 'rendered wheel must follow input');
    assert(result.driving.cockpit.odometer > result.initial.cockpit.odometer && result.driving.cockpit.speed === result.driving.speed, 'live instruments must follow the chassis');
    assert(result.driving.cockpit.speedometerAngle !== result.initial.cockpit.speedometerAngle && result.driving.cockpit.rpmAngle !== result.initial.cockpit.rpmAngle, 'analog speed and engine needles must respond to driving');
    await touch('touchEnd', []);
    await touch('touchStart', [await center('[data-control=brake]', 3)]); await frames(20); await touch('touchEnd', []);
    result.braked = await snapshot(); assert(result.braked.speed < .5, 'brake must stop the chassis');
    result.checks.push('touch drive/steer, actual wheel, live speed/odometer and braking');
    const radioBefore = result.braked.cockpit.radioOn;
    await page.locator('#radio').tap(); await frames(2);
    assert.notEqual((await snapshot()).cockpit.radioOn, radioBefore);
    const radioPoint = await page.evaluate(() => window.__everwild.targets().radio);
    assert(radioPoint.every(Number.isFinite) && Math.abs(radioPoint[0]) < 1 && Math.abs(radioPoint[1]) < 1, 'physical radio control must be visible');
    const stationBefore = (await snapshot()).cockpit.station;
    await page.touchscreen.tap((radioPoint[0] + 1) * 422, (1 - radioPoint[1]) * 195); await frames(2);
    assert.notEqual((await snapshot()).cockpit.station, stationBefore, 'physical radio control must tune');
    result.checks.push('toolbar power and physical dashboard radio tuning');
    await page.evaluate(() => window.__everwild.stop());

    const refresh = () => page.evaluate(() => { const start = window.__everwild.snapshot().frames; let n = 15 - start % 15; if (n < 12) n += 15; for (let i = 0; i < n; i++) window.__everwild.advance(.01); });
    const capture = async (name, publicImage = true) => {
      const file = path.join(root, publicImage ? `public/review/mood-${name}.jpg` : `artifacts/mood-${name}.png`);
      await page.screenshot({ path: file, ...(publicImage ? { type: 'jpeg', quality: 94 } : {}), timeout: 90000 });
      result.captures.push({ name, file, snapshot: await snapshot() }); return file;
    };
    await page.evaluate(initial => { window.__everwild.relocate(180); window.__everwild.look(0, -.08); window.__everwild.climate(initial); }, result.initial.weather);
    await refresh();
    await capture('mobile');
    const onFile = await capture('effects-on', false);
    await page.evaluate(() => window.__everwild.effects(false));
    const offFile = await capture('effects-off', false);
    await page.evaluate(() => window.__everwild.effects(true));
    result.effectImageDifference = JSON.parse(execFileSync('python3', ['-c', `import sys,json\nfrom PIL import Image,ImageChops,ImageStat\na=Image.open(sys.argv[1]).convert('RGB');b=Image.open(sys.argv[2]).convert('RGB');d=ImageChops.difference(a,b);s=ImageStat.Stat(d);print(json.dumps({'meanAbsoluteDifference':sum(s.mean)/3,'bbox':d.getbbox()}))`, onFile, offFile], { encoding: 'utf8' }));
    assert(result.effectImageDifference.meanAbsoluteDifference > .12 && result.effectImageDifference.bbox, 'post effects must visibly affect the rendered image');
    result.checks.push('HDR bloom, grade and film effects change real rendered pixels');

    result.naturalBefore = await snapshot();
    result.naturalMoved = await page.evaluate(() => window.__everwild.relocate(-6000));
    assert.notDeepEqual(result.naturalMoved.weather.climateTarget, result.naturalBefore.weather.climateTarget, 'regional climate must change with distance');
    for (const key of ['weatherAmount', 'cloudCover', 'mist', 'warmth', 'mood']) assert(Math.abs(result.naturalMoved.weather[key] - result.naturalBefore.weather[key]) < 1e-5, 'crossing a region must not snap weather');
    result.naturalStep = await page.evaluate(() => window.__everwild.evolve(.1));
    for (const key of ['weatherAmount', 'cloudCover', 'mist', 'warmth', 'mood']) assert(Math.abs(result.naturalStep.weather[key] - result.naturalMoved.weather[key]) < .01, 'weather fronts must damp gradually');
    result.naturalLater = await page.evaluate(() => window.__everwild.evolve(60));
    assert(['weatherAmount', 'cloudCover', 'mist', 'warmth', 'mood'].some(key => Math.abs(result.naturalLater.weather[key] - result.naturalMoved.weather[key]) > .02), 'natural climate must continue evolving');
    result.checks.push('distance-dependent climate transitions continuously without snapping');

    await page.evaluate(() => { window.__everwild.relocate(152); window.__everwild.look(.20, -.08); window.__everwild.climate({ weatherAmount: .90, wetness: .88, cloudCover: 1, mist: .58, mood: .95, warmth: .03 }); window.__everwild.evolve(7); window.__everwild.advance(3); });
    await refresh(); result.rain = await snapshot();
    assert(result.rain.cockpit.glass.rain > .5 && result.rain.cockpit.glass.wipersActive, 'rain must operate glass and wipers');
    assert.equal(result.rain.cockpit.glass.wiperMeshAngles.length, 2, 'both windscreen wipers must be represented');
    assert(result.rain.cockpit.glass.wiperMeshAngles.every(a => Math.abs(Math.abs(a) - result.rain.cockpit.glass.wiperAngle) < .001), 'actual wiper meshes must match their sweep');
    await capture('rain');
    await page.evaluate(() => { window.__everwild.relocate(180); window.__everwild.look(0, -.08); window.__everwild.climate({ elapsed: 1300, weatherAmount: .15, wetness: .4, cloudCover: .92, mist: .96, mood: .92, warmth: .03 }); window.__everwild.evolve(7); window.__everwild.advance(2); });
    await refresh(); result.mist = await snapshot();
    assert(result.mist.weather.fogDensity > result.initial.weather.fogDensity, 'mist must increase world fog');
    assert(result.mist.headlamps > result.initial.headlamps && result.mist.headlamps <= 1, 'dusk and mist must raise the automatic headlamps');
    assert(!result.mist.cockpit.glass.wipersActive && result.mist.cockpit.glass.wiperAngle === 0, 'wipers must park outside rain');
    await capture('mist');
    await page.evaluate(() => { window.__everwild.relocate(106); window.__everwild.look(1.05, -.015); });
    await refresh(); await capture('look');
    result.checks.push('rain and mist share coherent glass, wipers and atmosphere');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.__everwild.look(0, -.08));
    result.portrait = await page.evaluate(() => { const a = document.getElementById('app'), b = a.getBoundingClientRect(); return { internal: [a.clientWidth, a.clientHeight], bounds: [b.width, b.height], transform: getComputedStyle(a).transform }; });
    assert.deepEqual(result.portrait.internal, [844, 390]); assert.deepEqual(result.portrait.bounds, [390, 844]);
    await capture('portrait', false); result.checks.push('portrait device preserves landscape game and postprocessing');
    assert.equal(result.errors.length, 0, 'no browser, shader or asset errors'); result.passed = true;
  } catch (error) { result.failure = error.message; throw error; }
  finally { fs.writeFileSync(path.join(root, 'artifacts/mood-browser-results.json'), JSON.stringify(result, null, 2)); console.log(JSON.stringify({ passed: result.passed || false, checks: result.checks, errors: result.errors, failure: result.failure })); await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
