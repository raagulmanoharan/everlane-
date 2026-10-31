const { chromium } = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const report = { errors: [], scenes: [] };
  try {
    const page = await browser.newPage({ ignoreHTTPSErrors: true });
    page.on('pageerror', e => report.errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) report.errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(`${process.env.WEATHER_BASE || 'http://127.0.0.1:5400'}/review/weather.html`);
    for (const scene of ['valley', 'trees', 'rain', 'cabin', 'thunder']) {
      await page.locator(`[data-scene="${scene}"]`).click();
      await page.waitForFunction(() => /playing|rolling arrival/.test(document.querySelector('#status').textContent));
      assert.equal(await page.locator(`[data-scene="${scene}"]`).getAttribute('aria-pressed'), 'true');
      report.scenes.push(await page.locator('#status').textContent());
    }
    await page.locator('#stop').click();
    assert.equal(await page.locator('#status').textContent(), 'Stopped');
    // Exercise cancel during startup and a subsequent fresh audio session.
    await page.evaluate(() => {
      document.querySelector('[data-scene="rain"]').click();
      document.querySelector('#stop').click();
      document.querySelector('[data-scene="valley"]').click();
    });
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'Empty valley · playing');
    assert(await page.locator('img').evaluateAll(images => images.every(i => i.complete && i.naturalWidth > 0)));
    await page.locator('#stop').click();
    assert.deepEqual(report.errors, []);
    report.passed = true;
    console.log(JSON.stringify(report, null, 2));
  } finally {
    fs.writeFileSync('artifacts/weather-preview.json', JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
