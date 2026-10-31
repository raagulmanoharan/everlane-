// Run from the project root: node tools/capture-reality-audit.cjs
// GAME_URL optionally selects a running QA-enabled build. This visual audit
// uses software WebGL and must not be interpreted as phone performance data.
const fs = require('node:fs');
const path = require('node:path');
let playwright;
try {
  playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
} catch (error) {
  if (process.env.PLAYWRIGHT_MODULE) throw error;
  playwright = require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
}

const root = process.cwd();
const output = path.join(root, 'public/review');
const artifacts = path.join(root, 'artifacts');
fs.mkdirSync(output, {recursive: true});
fs.mkdirSync(artifacts, {recursive: true});
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5380/');
url.searchParams.set('qa', '1');
url.searchParams.set('seed', 'evergreen');
const specs = [
  {name: 'village', z: -1420, yaw: -.55},
  {name: 'cliff', z: -2900, yaw: .3},
  {name: 'old-playground', z: -57480, yaw: -.9},
  {name: 'playground', z: -17800, yaw: .9},
  {name: 'diner', z: -82440, yaw: .9},
  {name: 'diner-dry', z: -82440, yaw: .9, dry: true},
];

(async () => {
  const browser = await playwright.chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const report = {url: url.href, capturedAt: new Date().toISOString(), errors: [], captures: []};
  try {
    const page = await browser.newPage({viewport: {width: 1200, height: 600}, deviceScaleFactor: 1, isMobile: true, hasTouch: true});
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => {if (message.type() === 'error') report.errors.push(message.text());});
    await page.goto(url.href, {timeout: 180000});
    await page.waitForFunction(() => window.__everwild?.snapshot().frames >= 2, undefined, {timeout: 240000});
    await page.evaluate(() => window.__everwild.stop());
    report.build = await page.locator('script[type=module]').getAttribute('src');
    for (const spec of specs) {
      const state = await page.evaluate(s => {
        const qa = window.__everwild;
        qa.relocate(s.z);
        qa.view('third-person');
        qa.look(s.yaw, -.08);
        qa.climate({elapsed: s.dry ? 6000 : 600, weatherAmount: s.dry ? 0 : .2,
          wetness: s.dry ? 0 : .3, mist: .15, cloudCover: .65});
        return qa.snapshot();
      }, spec);
      await page.screenshot({path: path.join(output, `audit-after-${spec.name}.jpg`), type: 'jpeg', quality: 90, timeout: 180000});
      report.captures.push({spec, state});
      console.log(`Captured ${spec.name}`);
    }
  } finally {
    fs.writeFileSync(path.join(artifacts, 'reality-audit-after.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
  console.log(JSON.stringify({errors: report.errors, build: report.build,
    captures: report.captures.map(({spec, state}) => ({name: spec.name, place: state.place, position: state.position, scenery: state.scenery.places}))}));
})().catch(error => {console.error(error); process.exitCode = 1;});
