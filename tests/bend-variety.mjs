import assert from 'node:assert/strict';
import {createRoute} from '../src/route.js';
const route=createRoute('scenic-route-regression'),stats={};
for(let z=-100000;z<0;z+=10){const c=route.characterAt(z),u=((z%1980)+1980)%1980;if(u<250||u>1730)continue;const s=stats[c.kind]??={samples:0,curvature:0};s.samples++;s.curvature+=route.curvature(z);}
for(const s of Object.values(stats))s.meanCurvature=s.curvature/s.samples;
assert.equal(Object.keys(stats).length,3);assert(stats.sweeping.meanCurvature>stats.straight.meanCurvature*3);assert(stats.winding.meanCurvature>stats.sweeping.meanCurvature*3);
const copy=createRoute('scenic-route-regression');for(const z of [-700,-7000,-42000])assert.deepEqual(route.sample(z),copy.sample(z));
console.log(JSON.stringify({passed:true,stats}));
