import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {basename, join, relative, resolve} from 'node:path';
import {COUNTY_ASSET_ROOT} from '../src/county-release.js';

// Run after npm run build:game. Check output against source rather than a
// hardcoded asset list: new runtime assets and notices must also ship intact.
const source = resolve('public'), output = resolve('dist-game');
// The portable build carries exactly one county. Historical releases are
// deliberately kept out by copy-game-public-files in vite.config.js.
const releases = join('world','releases'), selected = basename(COUNTY_ASSET_ROOT);
assert.deepEqual(readdirSync(join(output,releases)),[selected]);
let compared = 0;
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex');
function checkTree(dir) {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const path = join(dir, entry.name), name = relative(source, path);
    if (name === 'review') continue;
    if (relative(source,dir)===releases && entry.name!==selected) continue;
    if (entry.isDirectory()) checkTree(path);
    else if (entry.isFile()) {
      assert.equal(digest(join(output, name)), digest(path), `public file changed: ${name}`);
      compared++;
    }
  }
}
checkTree(source);
assert(statSync(join(output, 'index.html')).isFile());
assert(statSync(join(output, 'controller.html')).isFile());
for (const page of ['credits.html', 'reference-study.html', 'liminal-notes.html']) {
  const html = readFileSync(join(output, page), 'utf8');
  for (const [, path] of html.matchAll(/\/review\/([^"'<>\s]+)/g)) {
    assert(statSync(join(output, 'review', path)).isFile(), `missing review linked by ${page}: ${path}`);
  }
}
for (const view of ['roadside', 'hillside', 'grass-level', 'meadow', 'forest-floor']) {
  for (const prefix of ['grass-before-', 'grass-']) {
    assert(statSync(join(output, 'review', `${prefix}${view}.jpg`)).isFile());
  }
}
for (const view of ['wind-a', 'wind-b', 'wet', 'snow']) {
  assert(statSync(join(output, 'review', `grass-${view}.jpg`)).isFile());
}
console.log(`Game build passed: ${compared} public files preserved and credits reviews available.`);
