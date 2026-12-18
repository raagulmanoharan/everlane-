// Run the existing targeted contracts against either checkout, keeping any
// per-test output inside the benchmark directory. One process at a time.
import {spawnSync} from 'node:child_process';
import {mkdirSync, writeFileSync, symlinkSync, realpathSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const [label, project = '.'] = process.argv.slice(2);
assert(/^[\w-]+$/.test(label ?? ''));
const root = realpathSync(project);
const output = resolve('artifacts/narrative/bench', label);
const cwd = resolve(output,'contracts');
mkdirSync(resolve(cwd,'artifacts'), {recursive:true});
if (!existsSync(resolve(cwd,'public'))) symlinkSync(resolve(root,'public'),resolve(cwd,'public'),'dir');
assert.equal(realpathSync(resolve(cwd,'public')), realpathSync(resolve(root,'public')));
const env={...process.env,HANDLING_ROOT:root};
delete env.COUNTY_ATLAS_ROOT;
delete env.VEHICLE_MODULE;
const tests = [
  'vehicle-handling','highway-steering','handbrake-clutch','vehicle-assists',
  'collision-heights','collision-staging','road-only','recovery-readiness','recovery-transition',
  'vehicle-foley','recorded-car-assets','engine-mounts','wipers',
  'driving-cameras','render-motion','mirrors','mirror-clearing',
  'entry-device','map-navigation','county-query-cache','ordered-bounds-index',
  'surface-index-parity','terrain-streaming-slices','world-lifecycle','vegetation-upload-ranges','county-grass-patches','startup-reserve',
  'botanical-cancellation','tree-upload-queue','driving-handoff','stream-diagnostics',
  'stream-work-budget','stream-arrival-budget','stream-publication-budget',
  'performance-policy','render-budget','gpu-frame-queue'
];
const results = [];
for (const test of tests) {
  const file=resolve(root,'tests',test+'.mjs');
  const run=spawnSync(process.execPath,[file],{cwd,env,encoding:'utf8'});
  if(run.error) throw run.error;
  results.push({test,passed:run.status===0,exit:run.status,signal:run.signal});
  writeFileSync(resolve(cwd,test+'.log'),run.stdout+run.stderr);
  if(run.status!==0) console.error(test,run.stderr.slice(-900));
}
const passed=results.filter(r=>r.passed).length;
writeFileSync(resolve(output,'regressions.json'),JSON.stringify({label,node:process.version,passed,results},null,2)+'\n');
console.log(passed+'/'+tests.length+' targeted checks passed');
if(passed!==tests.length) process.exitCode=1;
