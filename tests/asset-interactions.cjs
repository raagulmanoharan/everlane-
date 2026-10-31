const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts');
fs.mkdirSync(output, { recursive: true });
const result = { checks: [], errors: [] };

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    page.on('pageerror', e => result.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') result.errors.push(m.text()); });
    // Observe actual text written to dashboard texture canvases without changing game code.
    await page.addInitScript(() => {
      window.__dashboardCanvasProbe = [];
      const records = new WeakMap();
      const record = context => {
        const canvas = context.canvas;
        if (!records.has(canvas)) {
          const item = { canvas, texts: [] };
          records.set(canvas, item); window.__dashboardCanvasProbe.push(item);
        }
        return records.get(canvas);
      };
      const fill = CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
        if (x === 0 && y === 0 && w === this.canvas.width && h === this.canvas.height) record(this).texts = [];
        return fill.apply(this, arguments);
      };
      const text = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (value) {
        record(this).texts.push(String(value)); return text.apply(this, arguments);
      };
    });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5174/?qa=1', { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 4, undefined, { timeout: 90000 });
    const cdp = await page.context().newCDPSession(page);
    const snapshot = () => page.evaluate(() => window.__everwild.snapshot());
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const frames = async n => {
      const start = (await snapshot()).frames;
      await page.waitForFunction(target => window.__everwild.snapshot().frames >= target, start + n, { timeout: 90000 });
    };
    const center = async (selector, id) => {
      const b = await page.locator(selector).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
    };
    const capture = async name => { const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false }); fs.writeFileSync(path.join(output, `asset-${name}.png`), Buffer.from(shot.data, 'base64')); };
    const canvases = () => page.evaluate(() => window.__dashboardCanvasProbe.filter(x => x.canvas.width === 512 && x.canvas.height === 384).map(x => x.texts));
    const target = async name => {
      const ndc = await page.evaluate(n => window.__everwild.targets()[n], name);
      assert(Math.abs(ndc[0]) < 1 && Math.abs(ndc[1]) < 1, `${name} dashboard control must be on screen`);
      const layout = await page.evaluate(() => ({ w: Math.max(innerWidth, innerHeight), h: Math.min(innerWidth, innerHeight), portrait: innerWidth < innerHeight }));
      const x = (ndc[0] + 1) * layout.w / 2, y = (1 - ndc[1]) * layout.h / 2;
      return layout.portrait ? { x: layout.h - y, y: x } : { x, y };
    };

    result.initial = await snapshot(); result.initialTargets = await page.evaluate(() => window.__everwild.targets());
    assert(result.initial.cockpit.asset.includes('Jeep'));
    assert.equal(result.initial.speed, 0);
    await capture('landscape-initial'); result.checks.push('licensed GLB loaded in landscape');

    const gas = await center('[data-control=gas]', 1), left = await center('[data-control=left]', 2);
    await touch('touchStart', [gas]); await frames(5);
    await touch('touchStart', [gas, left]); await frames(7);
    result.steering = await snapshot(); result.drivingCanvasText = await canvases();
    assert(result.steering.speed > 5, 'real throttle must accelerate chassis');
    assert(result.steering.cockpit.wheelAngle > .5, 'steering control must turn the wheel');
    assert(result.steering.cockpit.odometer > result.initial.cockpit.odometer, 'odometer must advance');
    assert.equal(result.steering.speed, result.steering.cockpit.speed, 'dashboard speed must follow chassis speed');
    assert(result.drivingCanvasText.some(texts => texts.includes('ODOMETER') && texts.includes('km/h')), 'actual gauge canvas must contain speed and odometer');
    if (result.steering.cockpit.meshWheelAngle !== undefined) assert(Math.abs(Math.abs(result.steering.cockpit.meshWheelAngle) - result.steering.cockpit.wheelAngle) < .01);
    await capture('steering-and-speed'); result.checks.push('multitouch throttle and steering', 'dynamic speed and odometer textures');

    await touch('touchEnd', []); await frames(7);
    result.released = await snapshot(); assert(Math.abs(result.released.cockpit.wheelAngle) < .15);
    await touch('touchStart', [await center('[data-control=brake]', 3)]); await frames(28); await touch('touchEnd', []); await frames(3);
    result.braked = await snapshot(); assert(result.braked.speed < .5, 'brake must stop the car');
    result.checks.push('wheel recenters', 'brake stops without reversing');

    const beforeLook = await snapshot();
    await touch('touchStart', [{ x: 610, y: 130, id: 4 }]);
    for (let i = 1; i <= 12; i++) await touch('touchMove', [{ x: 610 - i * 25, y: 130, id: 4 }]);
    await touch('touchEnd', []); await frames(3);
    result.lookAround = await snapshot();
    assert(result.lookAround.look[0] > .7);
    assert(Math.hypot(...result.lookAround.position.map((v, i) => v - beforeLook.position[i])) < .3);
    await capture('look-left'); result.checks.push('stationary look-around');
    await page.locator('#view').tap(); await frames(3);

    const powerBefore = (await snapshot()).cockpit.radioOn;
    await page.locator('#radio').tap(); await frames(2);
    assert.notEqual((await snapshot()).cockpit.radioOn, powerBefore);
    const frequencyBefore = (await snapshot()).cockpit.station, tune = await target('radio');
    await page.touchscreen.tap(tune.x, tune.y); await frames(3);
    result.radio = (await snapshot()).cockpit; result.radioCanvasText = await canvases();
    assert.notEqual(result.radio.station, frequencyBefore, 'touching model dashboard radio must tune');
    assert(result.radioCanvasText.some(texts => texts.includes(result.radio.station)), 'radio texture must show tuned frequency');
    const dashPower = await target('power');
    await page.touchscreen.tap(dashPower.x, dashPower.y); await frames(2);
    assert.equal((await snapshot()).cockpit.radioOn, powerBefore, 'dashboard power plane must toggle radio');
    await capture('radio-tuned'); result.checks.push('radio toolbar power', 'on-model radio tuning and power', 'radio texture updates');

    await page.setViewportSize({ width: 390, height: 844 }); await frames(3);
    result.portraitLayout = await page.evaluate(() => {
      const app = document.getElementById('app'), b = app.getBoundingClientRect();
      return { internal: [app.clientWidth, app.clientHeight], bounds: [b.width, b.height], transform: getComputedStyle(app).transform };
    });
    assert.deepEqual(result.portraitLayout.internal, [844, 390]); assert.deepEqual(result.portraitLayout.bounds, [390, 844]);
    await page.locator('#reset').tap(); await frames(4);
    const portraitBefore = await snapshot();
    await touch('touchStart', [await center('[data-control=gas]', 5)]); await frames(10); await touch('touchEnd', []);
    result.portraitDriving = await snapshot(); assert(result.portraitDriving.speed > 5); assert(Math.abs(result.portraitDriving.position[2] - portraitBefore.position[2]) > .5);
    await touch('touchStart', [await center('[data-control=brake]', 6)]); await frames(22); await touch('touchEnd', []);
    await touch('touchStart', [{ x: 250, y: 350, id: 7 }]); await touch('touchMove', [{ x: 250, y: 410, id: 7 }]); await touch('touchEnd', []); await frames(2);
    result.portraitLook = await snapshot(); assert(result.portraitLook.look[0] < -.1);
    await capture('portrait-landscape'); result.checks.push('portrait landscape rotation', 'rotated touch acceleration and look');
    assert.equal(result.errors.length, 0); result.passed = true;
  } catch (error) {
    result.failure = error.message; throw error;
  } finally {
    fs.writeFileSync(path.join(output, 'asset-interaction-results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ passed: result.passed || false, checks: result.checks, failure: result.failure, errors: result.errors }));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
