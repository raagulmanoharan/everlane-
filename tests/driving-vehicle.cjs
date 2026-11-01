const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const result = { checks: [], errors: [], captures: [], streaming: [], assets: [], wheelEvidence: [] };
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.mkdirSync(path.join(root, 'public/review'), { recursive: true });
const close = (a, b, tolerance = .025) => Math.abs(a - b) < tolerance;
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

(async () => {
  const { World } = await import('../src/world.js');
  const { createRegions } = await import('../src/regions.js');
  let seed = 2166136261;
  for (const c of 'evergreen') seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed |= 0;
  const world = Object.assign(Object.create(World.prototype), { seed }), regions = createRegions(seed);
  const verifyRenderedWheels = (state, label) => {
    assert.deepEqual(state.cockpit.wheels.map(w => w.name), ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], 'all four uploaded wheel meshes must be independently rigged');
    const evidence = state.cockpit.wheels.map((mesh, index) => {
      const physical = state.wheels[index];
      assert.equal(mesh.index, index);
      for (const field of ['steering', 'rotation', 'suspensionLength', 'radius'])
        assert(close(mesh[field], physical[field], 1e-6), `${label}: actual ${mesh.name} ${field} must follow independent Rapier telemetry`);
      assert.equal(mesh.contact, physical.contact);
      assert([...mesh.centerLocal, ...mesh.centerWorld].every(Number.isFinite));
      const [x, y, z] = mesh.centerWorld, clearance = y - mesh.radius - world.heightAt(x, z);
      if (mesh.contact) assert(Math.abs(clearance) < .08, `${label}: ${mesh.name} tyre bottom must meet the terrain, clearance ${clearance}`);
      return { name: mesh.name, steering: mesh.steering, rotation: mesh.rotation, suspensionLength: mesh.suspensionLength, contact: mesh.contact, clearance };
    });
    result.wheelEvidence.push({ label, camera: state.camera.mode, wheels: evidence });
  };
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
    page.on('pageerror', e => result.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') result.errors.push(m.text()); });
    page.on('response', r => {
      if (r.status() >= 400) result.errors.push(`${r.status()} ${r.url()}`);
      if (/\.glb(?:\?|$)/.test(r.url())) result.assets.push(r.url());
    });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5192/?qa=1', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForFunction(() => window.__everwild?.snapshot?.().frames >= 13, undefined, { timeout: 180000 });
    result.buildAsset = await page.locator('script[type=module]').getAttribute('src');
    const snapshot = () => page.evaluate(() => window.__everwild.snapshot());
    const frames = async n => { const start = (await snapshot()).frames; await page.waitForFunction(target => window.__everwild.snapshot().frames >= target, start + n, { timeout: 180000 }); };
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const center = async (selector, id) => { const b = await page.locator(selector).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, id }; };
    result.initial = await snapshot();
    assert.equal(result.initial.cockpit.asset, 'User-provided weathered sedan / dirty-car.zip', 'the uploaded car must replace the previous Defender');
    assert(result.assets.some(url => url.endsWith('/uploaded-car.glb')), 'the actual uploaded car asset must load');
    assert.equal(result.initial.camera.mode, 'cockpit');
    assert.equal(result.initial.wheels.length, 4, 'all four suspension wheels must exist');
    assert(result.initial.wheels.every(w => w.contact), 'the settled vehicle must rest on all four tyres');
    verifyRenderedWheels(result.initial, 'initial cockpit');
    result.checks.push('uploaded car loads with four grounded physics wheels');

    await page.locator('#view').tap(); await page.waitForFunction(() => !window.__everwild.snapshot().camera.transitioning);
    result.touchThird = await snapshot();
    assert.equal(result.touchThird.camera.mode, 'third-person');
    assert.equal(result.touchThird.cockpit.viewMode, 'third-person', 'vehicle rendering mode must follow the camera switch');
    assert(distance(result.touchThird.camera.position, result.touchThird.position) > 4, 'third-person view must place the camera outside the car');
    assert.equal(await page.locator('#view').getAttribute('aria-pressed'), 'true');
    verifyRenderedWheels(result.touchThird, 'touch third-person');
    await page.keyboard.press('c'); await page.waitForFunction(() => !window.__everwild.snapshot().camera.transitioning);
    result.keyboardCockpit = await snapshot();
    assert.equal(result.keyboardCockpit.camera.mode, 'cockpit');
    assert.equal(result.keyboardCockpit.cockpit.viewMode, 'cockpit');
    assert(distance(result.keyboardCockpit.camera.position, result.keyboardCockpit.position) < 3, 'cockpit mode must return to the actual driver eye');
    result.checks.push('real touch and C-key camera switching with accessible state');

    const gas = await center('[data-control=gas]', 1), left = await center('[data-control=left]', 2);
    await touch('touchStart', [gas]); await frames(5);
    await touch('touchStart', [gas, left]); await frames(8);
    result.driving = await snapshot();
    assert(result.driving.speed > 5, 'real touch throttle must accelerate the car');
    assert(result.driving.wheels.every((w, i) => Math.abs(w.rotation - result.initial.wheels[i].rotation) > .2), 'each wheel must roll during driving');
    assert(result.driving.wheels.slice(0, 2).every(w => w.steering > .04), 'both front wheels must steer');
    assert(result.driving.wheels.slice(2).every(w => Math.abs(w.steering) < 1e-8), 'rear wheels must remain unsteered');
    assert(result.driving.cockpit.odometer > result.initial.cockpit.odometer && close(result.driving.cockpit.speed, result.driving.speed), 'dashboard speed and odometer must follow driving');
    assert(close(result.driving.cockpit.meshWheelAngle, result.driving.cockpit.wheelAngle, .001) && Math.abs(result.driving.cockpit.meshWheelAngle) > .1, 'authored steering wheel must turn with input');
    assert.notEqual(result.driving.cockpit.speedometerAngle, result.initial.cockpit.speedometerAngle, 'actual speedometer needle must move');
    verifyRenderedWheels(result.driving, 'touch driving');
    await touch('touchEnd', []);
    await touch('touchStart', [await center('[data-control=brake]', 3)]); await frames(24);
    result.braked = await snapshot(); assert(result.braked.speed < .5, 'brake must stop the car');
    await frames(5); result.heldBrake = await snapshot(); await touch('touchEnd', []);
    assert(result.heldBrake.wheels.every((w, i) => close(w.rotation, result.braked.wheels[i].rotation)), 'wheel rotation must stop with the braked car');
    assert(result.heldBrake.wheels.every(w => w.contact), 'the stopped car must remain planted');
    verifyRenderedWheels(result.heldBrake, 'held brake');
    assert(result.heldBrake.cockpit.wheels.every((w, i) => close(w.rotation, result.braked.cockpit.wheels[i].rotation)), 'actual rendered tyres must stop spinning when braked');
    result.checks.push('four rendered wheels match physics, front-only steering, grounded tyres, live gauges and braked wheel stop');

    const radioBefore = result.heldBrake.cockpit.radioOn;
    await page.locator('#radio').tap(); await frames(2);
    assert.notEqual((await snapshot()).cockpit.radioOn, radioBefore);
    const radioPoint = await page.evaluate(() => window.__everwild.targets().radio);
    assert(radioPoint.every(Number.isFinite) && Math.abs(radioPoint[0]) < 1 && Math.abs(radioPoint[1]) < 1, 'physical radio must be reachable in the new cockpit');
    const stationBefore = (await snapshot()).cockpit.station;
    await page.touchscreen.tap((radioPoint[0] + 1) * 422, (1 - radioPoint[1]) * 195); await frames(2);
    assert.notEqual((await snapshot()).cockpit.station, stationBefore, 'physical radio must tune');
    assert.equal((await snapshot()).cockpit.mirrors, 3, 'the cockpit must retain three live mirrors');
    result.checks.push('dashboard radio tuning and three cockpit mirrors');
    await page.evaluate(() => window.__everwild.stop());

    const refresh = () => page.evaluate(() => { const start = window.__everwild.snapshot().frames; let n = 15 - start % 15; if (n < 12) n += 15; for (let i = 0; i < n; i++) window.__everwild.advance(.01); });
    const capture = async (name, publicImage = true) => {
      const file = path.join(root, publicImage ? `public/review/driving-${name}.jpg` : `artifacts/driving-${name}.png`);
      await page.screenshot({ path: file, ...(publicImage ? { type: 'jpeg', quality: 94 } : {}), timeout: 90000 });
      const state = await snapshot(); result.captures.push({ name, file, state });
      verifyRenderedWheels(state, `capture ${name}`);
      console.log(JSON.stringify({ capture: name, camera: state.camera.mode, asset: state.cockpit.asset, memory: state.memory }));
      return state;
    };
    await page.evaluate(initial => { window.__everwild.relocate(180); window.__everwild.view('cockpit'); window.__everwild.climate(initial); }, result.initial.weather);
    await refresh(); result.cockpit = await capture('cockpit');
    await page.evaluate(() => window.__everwild.view('third-person'));
    await refresh(); result.thirdPerson = await capture('third-person');
    assert.equal(result.thirdPerson.chunks, 81);
    const startThirdPosition = result.thirdPerson.position;
    result.following = await page.evaluate(() => window.__everwild.advance(2, ['gas']));
    verifyRenderedWheels(result.following, 'paused third-person advance');
    assert(distance(result.following.position, startThirdPosition) > 1 && distance(result.following.camera.position, result.thirdPerson.camera.position) > 1, 'third-person camera must follow a moving car');
    assert(distance(result.following.camera.position, result.following.position) < 10, 'chase camera must remain near the car');
    result.checks.push('third-person chase follows the moving physical vehicle');

    await page.evaluate(() => { window.__everwild.view('cockpit'); window.__everwild.relocate(180); window.__everwild.climate({ weatherAmount: .9, wetness: .9 }); window.__everwild.advance(3); });
    await refresh(); result.rain = await snapshot();
    assert(result.rain.cockpit.glass.wipersActive && result.rain.cockpit.glass.wiperMeshAngles.length === 2);
    assert(result.rain.cockpit.glass.wiperMeshAngles.every(a => close(Math.abs(a), result.rain.cockpit.glass.wiperAngle, .001)), 'actual wiper meshes must sweep the new windshield');
    await capture('rain', false);
    await page.evaluate(initial => window.__everwild.climate(initial), result.initial.weather);
    for (const [name, z] of [['village', regions.anchor(-1).z + 108], ['mountain', regions.anchor(-2).z + 125]]) {
      await page.evaluate(z => { window.__everwild.relocate(z); window.__everwild.view('third-person'); window.__everwild.evolve(5); }, z);
      await refresh(); const state = await capture(name);
      assert.equal(state.place.type, name); assert.equal(state.chunks, 81);
      assert(state.camera.position[1] > world.heightAt(state.camera.position[0], state.camera.position[2]) + .5, 'chase camera must stay above regional terrain');
    }
    for (const z of [-12800, 180]) {
      const state = await page.evaluate(z => window.__everwild.relocate(z), z);
      assert.equal(state.chunks, 81); result.streaming.push({ z, chunks: state.chunks, memory: state.memory, asset: state.cockpit.asset });
    }
    const returned = await snapshot();
    assert(returned.memory.geometries <= result.thirdPerson.memory.geometries + 40 && returned.memory.textures <= result.thirdPerson.memory.textures + 32, 'new vehicle and landscape resources must remain bounded on return');
    result.checks.push('new car integrated with village/mountain terrain and bounded streaming');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.__everwild.view('cockpit'));
    result.portrait = await page.evaluate(() => { const a = document.getElementById('app'), b = a.getBoundingClientRect(); return { internal: [a.clientWidth, a.clientHeight], bounds: [b.width, b.height] }; });
    assert.deepEqual(result.portrait.internal, [844, 390]); assert.deepEqual(result.portrait.bounds, [390, 844]);
    await capture('portrait', false); result.checks.push('phone layout remains landscape when device is upright');
    assert.equal(result.errors.length, 0, 'no shader, JavaScript or asset errors'); result.passed = true;
  } catch (error) { result.failure = error.message; throw error; }
  finally {
    fs.writeFileSync(path.join(root, 'artifacts/driving-vehicle-results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ passed: result.passed || false, checks: result.checks, errors: result.errors, failure: result.failure }));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
