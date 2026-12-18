// Node-only wrappers used by bench-routes. Preserve the actual route planner,
// vehicle, clock, stopping criteria, collision scheduling and test assertions.
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const load = file => import(pathToFileURL(resolve(process.argv[3], file)));
const physics = await load('src/physics.js');
export const routes = [];
let durations, cpu;
const measureCpu = process.env.BENCH_THREAD === '1';
function stats(times) {
  times.sort((a,b)=>a-b);
  const q = p => times[Math.ceil(times.length*p)-1];
  return {count:times.length, sum:times.reduce((a,b)=>a+b,0), p50:q(.50), p95:q(.95), p99:q(.99),
    max:q(1), over50:times.filter(ms=>ms>50).length};
}

export async function createPhysics(...args) {
  const car = await physics.createPhysics(...args);
  const step = car.step;
  car.step = function(dt, controls) {
    assert.equal(dt, 1/60);
    const before = measureCpu ? process.threadCpuUsage() : null;
    const start = performance.now();
    step.call(this, dt, controls);
    durations.push(performance.now()-start);
    if (before) {
      const elapsed = process.threadCpuUsage(before);
      cpu.push((elapsed.user + elapsed.system) / 1000);
    }
  };
  return car;
}

export function createCountyDriver(world, config) {
  let drive;
  return async (...args) => {
    if (!drive) {
      // Game registration happens before any physics patches are prepared.
      if (process.env.BENCH_TURNOUTS === '1') {
        const bays = (await load('src/narrative/turnouts.js')).createTurnouts(world, true);
        assert(bays.sites.size > 0 && world.narrativeBays);
      }
      drive = (await load('tools/world/drive-vehicle.mjs')).createCountyDriver(world, config);
    }
    durations = [];
    cpu = [];
    const {trace, ...result} = await drive(...args);
    assert.equal(durations.length, Math.round(result.seconds*60) + 120, 'unexpected settle or simulation step count');
    const times = durations.slice(120); // Exclude handbrake settling.
    const slow = [];
    times.forEach((ms, step) => {
      if (ms > 50) slow.push({step, ms, cpuMs:cpu[step+120], previousMetres: trace[Math.floor(step/60)].progress});
    });
    const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
    routes.push({...result, pathSha256:hash(args[1]), motion1HzSha256:hash(trace),
      wetness:world.surfaceUniforms?.surfaceWetness?.value ?? .8, snow:world.surfaceUniforms?.surfaceSnow?.value ?? 0,
      stepMs:{...stats(times),slow}, threadMs:measureCpu ? stats(cpu.slice(120)) : undefined});
    return result;
  };
}
