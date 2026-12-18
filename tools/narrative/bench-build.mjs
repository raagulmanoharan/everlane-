// node tools/narrative/bench-build.mjs LABEL [PROJECT_ROOT] [browser]
// Production game-mode output, no dist writes and no copy of the public tree.
import {mkdirSync, readFileSync, readdirSync, statSync, realpathSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const [label, project = '.', mode] = process.argv.slice(2);
assert(/^[\w-]+$/.test(label ?? '') && (!mode || mode === 'browser'));
const output = resolve('artifacts/narrative/bench', label);
mkdirSync(output, {recursive:true});
// vite.config.js resolves entrypoints relative to the current directory.
process.chdir(realpathSync(project));
function sourceDigest() {
  const hash=createHash('sha256');
  const paths=['vite.config.js','index.html','controller.html','package.json','style.css',
    ...readdirSync('src',{recursive:true}).sort().map(name=>'src/'+name)];
  for (const path of paths) if (statSync(path).isFile()) hash.update(path).update(readFileSync(path));
  return hash.digest('hex');
}
const sourceSha256=sourceDigest();
const {build, version} = await import(pathToFileURL(resolve('node_modules/vite/dist/node/index.js')));
const result = await build({mode:'game',logLevel:'error',build:{write:false,reportCompressedSize:false}});
assert.equal(sourceDigest(),sourceSha256,'Source changed during the build. Repeat on one revision.');
const files = new Map();
// Check source paths as well as emitted strings. Vite can rename files or
// inline a small asset. The old patrol's separate recording remains valid.
const excluded = /narrative\/lab\.js|docs\/elsewhere-narrative|Elsewhere-(?:Opening|Photographer)\.mp4|Elsewhere-Opening-and-Photographer\.pdf|Elsewhere-Main-Session\.txt|(?:Opening|Photographer)\.ass|board-0[1-5]\.jpg/i;
for (const asset of result.output) {
  const bytes = Buffer.from(asset.type === 'chunk' ? asset.code : asset.source);
  const inputs = asset.type === 'chunk' ? asset.moduleIds : asset.originalFileNames;
  for (const name of [asset.fileName,...(inputs ?? [])]) {
    assert(!excluded.test(name.replaceAll('\\','/')), 'Unexpected QA or reference input in game mode: '+name);
  }
  if (asset.type === 'chunk' || /\.(html|css|json|js)$/.test(asset.fileName)) {
    assert(!excluded.test(bytes.toString()), 'Unexpected QA or reference path in game mode: '+asset.fileName);
  }
  const gzip = gzipSync(bytes, {level: 6});
  const info = {file:asset.fileName, bytes:bytes.length, gzipBytes:gzip.length,
    sha256:createHash('sha256').update(bytes).digest('hex')};
  if (asset.type === 'chunk') Object.assign(info, {chunk:asset.name, imports:asset.imports, lazy:asset.dynamicImports});
  files.set(asset.fileName,{bytes, gzip, info});
}
const list = Array.from(files.values(), item => item.info).sort((a,b) => b.bytes - a.bytes);
function total(entries) {
  return {files:entries.length, bytes:entries.reduce((n,item)=>n+item.bytes,0),
    gzipBytes:entries.reduce((n,item)=>n+item.gzipBytes,0)};
}
// This closure covers the ordinary HTML, entry JS, desktop CSS, game and
// statically imported chunks. Workers, WASM, public assets and conditional
// dynamic imports are measured separately in the actual browser run.
const closure = new Set(['index.html', ...list.filter(item => ['game','main'].includes(item.chunk) ||
  /^assets\/(game|style|main)-.+\.css$/.test(item.file)).map(item => item.file)]);
assert(list.some(item => item.chunk === 'main') && list.some(item => item.chunk === 'game'));
for (const name of closure) for (const dependency of files.get(name).info.imports ?? []) closure.add(dependency);
const selected = list.filter(item => closure.has(item.file));
const report = {label,node:process.version,vite:version,mode:'game',sourceSha256,compression:'gzip-6 per file',
  checkedQaAndReferenceExclusions:true,
  emitted:total(list),js:total(list.filter(item => item.file.endsWith('.js'))),
  desktopCode:total(selected),desktopFiles:selected.map(item=>item.file),files:list};
writeFileSync(resolve(output,'build.json'), JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,files:undefined}));
if (mode === 'browser') {
  const {benchmark} = await import('./bench-browser.mjs');
  await benchmark({files,output,label});
}
