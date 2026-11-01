const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

// Exercise the real photography module and native dialog without starting the
// world or creating a WebGL renderer. Optical rendering has its own regression.
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const errors = [], toolingMessages = [], checks = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() !== 'error') return;
      const text = message.text();
      // The managed browser can block Vite's optional HMR socket. Record that
      // tooling failure separately; actual module and application errors fail.
      if (text.startsWith('[vite] failed to connect to websocket.') ||
          (text.startsWith('WebSocket connection to ') && text.includes('ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS'))) toolingMessages.push(text);
      else errors.push(text);
    });
    await page.route('**/__camera-interface', route => route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><head><link rel="stylesheet" href="/style.css"></head><body>
        <main id="app"><canvas id="camera-test-canvas" tabindex="0"></canvas><div id="game-hud">Driving controls</div></main>
        <script type="module">
          const source = await fetch('/src/photography.js').then(response => response.text());
          const path = source.match(/import\\s+\\*\\s+as\\s+THREE\\s+from\\s+["']([^"']+)["']/)?.[1];
          if (!path) throw Error('Unable to resolve the photography module Three.js import');
          const THREE = await import(path);
          const {createPhotography} = await import('/src/photography.js');
          window.calls = {enter: 0, exit: 0, optics: 0};
          window.allowed = true;
          const renderer = {
            getSize: target => target.set(1280, 800),
            domElement: document.querySelector('canvas'),
            render() { throw Error('The interface check must not render WebGL'); },
          };
          window.photo = createPhotography({
            renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(),
            cockpit: {cabin: new THREE.Group()}, seed: 'camera-interface',
            post: {setPhoto(value) { calls.optics++; window.opticalState = value; }},
            onEnter() { calls.enter++; }, onExit() { calls.exit++; }, canEnter: () => allowed,
          });
          window.addEventListener('keydown', event => photo.key(event));
          window.ready = true;
        </script></body></html>`,
    }));
    await page.goto((process.env.CAMERA_INTERFACE_URL || 'http://127.0.0.1:5404') + '/__camera-interface');
    await page.waitForFunction(() => window.ready);

    await page.evaluate(() => photo.enter());
    assert.equal(await page.evaluate(() => photo.active), true);
    assert.equal(await page.locator('#photography button:visible').count(), 3, 'Back, Photos and the shutter are the camera actions');
    assert.equal(await page.locator('.photo-put-down').evaluate(button => button.tagName), 'BUTTON');
    assert.equal(await page.locator('.photo-readouts,.photo-ready-state,.photo-gallery-count').count(),0);
    assert(await page.locator('.photo-shutter').isVisible());
    assert.equal(await page.locator('#game-hud').isVisible(), false, 'driving HUD must be hidden in camera mode');
    checks.push('camera has three essential actions and no technical readouts');

    await page.click('.photo-put-down');
    assert.equal(await page.evaluate(() => photo.active), false);
    assert.deepEqual(await page.evaluate(() => ({ enter: calls.enter, exit: calls.exit })), { enter: 1, exit: 1 });
    assert.equal(await page.evaluate(() => opticalState), null);
    assert.equal(await page.locator('#game-hud').isVisible(), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'camera-test-canvas');
    checks.push('clickable put-down exits, clears photo optics, restores HUD and canvas focus');

    await page.keyboard.press('p');
    assert.equal(await page.evaluate(() => photo.active), true);
    await page.click('.photo-gallery-button');
    await page.waitForSelector('.photo-gallery[open]');
    assert.equal(await page.locator('.album-close').isVisible(), true);
    await page.click('.album-close');
    assert.equal(await page.evaluate(() => photo.galleryOpen), false);
    assert.equal(await page.evaluate(() => photo.active), true);
    assert.equal(await page.evaluate(() => document.activeElement.className), 'photo-gallery-button');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => photo.active), false);
    checks.push('P enters, Field Notes opens, visible return control restores finder, Escape puts camera down');

    await page.keyboard.press('p');
    await page.click('.photo-gallery-button');
    await page.waitForSelector('.photo-gallery[open]');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => photo.galleryOpen), false);
    assert.equal(await page.evaluate(() => photo.active), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => photo.active), false);
    assert.deepEqual(await page.evaluate(() => ({ enter: calls.enter, exit: calls.exit })), { enter: 3, exit: 3 });
    checks.push('nested Escape navigation closes archive before leaving the camera');

    await page.evaluate(() => { window.allowed = false; });
    await page.keyboard.press('p');
    assert.equal(await page.evaluate(() => photo.active), false);
    assert.equal(await page.evaluate(() => calls.enter), 3);
    checks.push('camera entry respects the game-owned availability gate');

    assert.deepEqual(errors, []);
    fs.mkdirSync('artifacts', { recursive: true });
    fs.writeFileSync('artifacts/camera-interface-review.json', JSON.stringify({ passed: true, renderer: 'none', errors, toolingMessages, checks }, null, 2));
    console.log({ passed: true, renderer: 'none', checks });
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
