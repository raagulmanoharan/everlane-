/* Browser acceptance for the packaged report; deliberately does not launch the game. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'); }

(async () => {
  const base = process.env.FIDELITY_REPORT_URL || 'http://127.0.0.1:5200';
  const output = process.env.FIDELITY_REPORT_RESULT || '/tmp/fidelity-report-browser.json';
  const portable = process.env.FIDELITY_REPORT_PORTABLE || 'fidelity-review.html';
  const newCriteria = Number(process.env.FIDELITY_REPORT_NEW_CRITERIA || 0);
  const browser = await playwright.chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const result = { startedAt: new Date().toISOString(), checks: [], errors: [], externalRequests: [] };
  try {
    for (const entry of ['report/index.html', portable]) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      const page = await context.newPage();
      page.on('pageerror', error => result.errors.push(error.message));
      page.on('request', request => {
        const url = request.url();
        if (/^https?:/.test(url) && new URL(url).origin !== new URL(base).origin) result.externalRequests.push(url);
      });
      await page.goto(`${base}/${entry}`, { waitUntil: 'networkidle', timeout: 120000 });
      const cards = page.locator('article[data-comparison]');
      assert.equal(await cards.count(), 10);
      assert.equal(await page.locator('[data-criterion]').count(), 40);
      assert.equal(await page.locator('[data-new-criterion]').count(), newCriteria);
      assert.equal(await page.locator('[data-gate-kind="system"]').count(), 7);
      const images = await page.locator('.comparison img').evaluateAll(async imgs => {
        imgs.forEach(img => { img.loading = 'eager'; });
        await Promise.all(imgs.map(img => img.decode()));
        return imgs.map(img => [img.naturalWidth, img.naturalHeight]);
      });
      assert.equal(images.length, 20);
      assert(images.every(([w, h]) => w === 1200 && h === 750));
      // The portable artifact must remain interactive after all network access is disabled.
      if (entry === portable) await context.setOffline(true);
      for (let i = 0; i < 10; i++) {
        const card = cards.nth(i), slider = card.locator('input[type=range]');
        await card.locator('button[data-value="0"]').click();
        assert.equal(await slider.inputValue(), '0');
        await slider.focus();
        await page.keyboard.press('ArrowRight');
        assert(Number(await slider.inputValue()) > 0);
        await card.locator('button[data-value="100"]').click();
        assert.equal(await slider.inputValue(), '100');
        assert.equal(await card.locator('.comparison').evaluate(el => el.style.getPropertyValue('--cut')), '100%');
        await slider.evaluate(el => { el.value = '50'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      }
      let portableEvidenceDownload = false;
      if (entry === portable) {
        const downloadLink = page.locator('a[data-portable-file]').first();
        const expectedHash = await downloadLink.evaluate(el => JSON.parse(document.getElementById('portable-asset-data').textContent)[el.dataset.portableFile].sha256);
        const [download] = await Promise.all([page.waitForEvent('download'), downloadLink.click()]);
        const downloadedPath = await download.path();
        assert.equal(crypto.createHash('sha256').update(fs.readFileSync(downloadedPath)).digest('hex'), expectedHash);
        portableEvidenceDownload = true;
      }
      await page.setViewportSize({ width: 390, height: 844 });
      const dimensions = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
      assert(dimensions.scroll <= dimensions.client + 1, JSON.stringify(dimensions));
      result.checks.push({ entry, sliders: 10, criteria: 40, newCriteria, systemGates: 7, decodedPrimaryImages: 20, mobileNoOverflow: true, offlineInteraction: entry === portable, portableEvidenceDownload });
      await context.close();
    }
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.externalRequests, []);
    result.passed = true;
  } finally {
    result.completedAt = new Date().toISOString();
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
    await browser.close();
  }
  console.log(JSON.stringify(result));
})().catch(error => { console.error(error); process.exitCode = 1; });
