import assert from 'node:assert/strict';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {JOURNEY_STYLES,createJourney} from '../src/authored-journeys.js';
import {JOURNEY_LAYOUTS} from '../src/authored-journey-layouts.js';

const ids=AUTHORED_DISCOVERIES.map(site=>site.id).sort();
assert.deepEqual(Object.keys(JOURNEY_STYLES).sort(),ids,'each destination needs a journey style');
assert.deepEqual(Object.keys(JOURNEY_LAYOUTS).sort(),ids,'each destination needs a main route');
for(const id of ids){
  const layout=JOURNEY_LAYOUTS[id],input={E:-500,B:-100,R:400,C:{x:0,z:-65}};
  const first=layout.main(input),second=layout.main(input);
  assert(first.length>=2,`${id} needs at least two approach points`);
  assert(first.every(point=>point.length>=2&&point.every(Number.isFinite)),`${id} has invalid coordinates`);
  first[0][0]+=1;
  assert.notDeepEqual(first,second,`${id} must return fresh points for the journey builder`);
  if(layout.pocket)assert.equal(layout.pocket.length,5,`${id} has an invalid optional turnout`);
}
assert.throws(()=>createJourney({id:'missing'},{}),/No journey style or layout.*missing/);
console.log(`Journey registry passed: ${ids.length} destinations have valid styles and route layouts.`);
