// node tools/narrative/bench-routes.mjs LABEL [PROJECT_ROOT] [REPETITIONS]
// Run the game's existing route assertions in fresh Node processes. Keep their
// scratch files out of the checkout and load the real driver's dependencies.
import {spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync, symlinkSync, realpathSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {cpus} from 'node:os';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const [label, project = '.', repeat = '3', fixture] = process.argv.slice(2);
assert(/^[\w-]+$/.test(label ?? '') && Number.isInteger(+repeat) && +repeat > 0);
const root = realpathSync(project);
const output = resolve('artifacts/narrative/bench', label);
const turnouts = process.env.BENCH_TURNOUTS === '1';
const fixtures = ['coastal-driving', 'county-driving', 'meridian-ascent'];
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
if (fixture) {
  assert(fixtures.includes(fixture));
  const test = pathToFileURL(resolve(root, 'tests', fixture + '.mjs')).href;
  const driver = pathToFileURL(resolve(root, 'tools/world/drive-vehicle.mjs')).href;
  const observer = new URL('./bench-route-observer.mjs', import.meta.url).href;
  // Only the test driver imports our measuring wrappers. Neither the route
  // scripts nor physics are edited. The wrappers call the actual functions.
  registerHooks({resolve(specifier, context, next) {
    if ((context.parentURL === test && specifier.endsWith('/drive-vehicle.mjs')) ||
        (context.parentURL === driver && specifier.endsWith('/physics.js'))) {
      return {url: observer, shortCircuit: true};
    }
    return next(specifier, context);
  }});
  const sandbox = resolve(output, 'scratch');
  mkdirSync(sandbox, {recursive: true});
  if (!existsSync(resolve(sandbox, 'public'))) symlinkSync(resolve(root, 'public'), resolve(sandbox, 'public'), 'dir');
  assert.equal(realpathSync(resolve(sandbox, 'public')), realpathSync(resolve(root, 'public')));
  process.chdir(sandbox);
  delete process.env.COUNTY_ATLAS_ROOT;
  await import(test);
  const {routes} = await import(observer);
  assert(routes.length > 0);
  writeFileSync('routes.json', JSON.stringify(routes));
} else {
  const sources = ['src/county-release.js','src/vehicle-handling.js','src/physics.js','src/vehicle-jolt.js',
    'src/authored-road-surfaces.js','src/authored-approaches.js','src/road-corridor.js',
    ...(turnouts ? ['src/narrative/turnouts.js'] : []),
    'tools/world/drive-vehicle.mjs','public/assets/uploaded-car-surfaces.json', ...fixtures.map(f => 'tests/' + f + '.mjs')];
  const hashes = () => Object.fromEntries(sources.map(name => [name, digest(resolve(root, name))]));
  const report = {label, kind:'Touring Jolt fixed steps, elapsed and optionally thread CPU time, no game loop or renderer',
    node: process.version, cpu: cpus()[0].model, hashes: hashes(), turnouts, repeat:+repeat, runs:[]};
  mkdirSync(output, {recursive:true});
  for (let i=0; i<+repeat; i++) {
    const run = [];
    for (const name of fixtures) {
      const result = spawnSync(process.execPath, [process.argv[1], label, root, repeat, name], {encoding:'utf8'});
      if (result.error) throw result.error;
      if (result.status !== 0) throw Error(result.stdout + result.stderr + '\n' + (result.signal ?? result.status));
      const routes = JSON.parse(readFileSync(resolve(output, 'scratch/routes.json')));
      run.push(...routes);
      console.log(i+1, name, routes.length, 'routes', Math.round(routes.reduce((n,r)=>n+r.length,0)), 'm');
    }
    assert.deepEqual(hashes(), report.hashes);
    report.runs.push(run);
    writeFileSync(resolve(output, 'routes.json'), JSON.stringify(report, null, 2) + '\n');
  }
}
