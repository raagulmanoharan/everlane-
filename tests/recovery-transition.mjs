import assert from 'node:assert/strict';
import {createRecoveryTransition} from '../src/recovery-transition.js';

let terrain=false,trees=false,moves=0,finishes=0,opacity=0;
const transition=createRecoveryTransition({
  relocate(){assert.equal(opacity,1);moves++;},
  ready:()=>terrain,detailReady:()=>trees,
  onOpacity(value){assert(value>=0&&value<=1);opacity=value;},
  onFinish(){assert.equal(opacity,0);finishes++;}
});
const step=seconds=>{for(let i=0;i<Math.ceil(seconds*10);i++)transition.update(.1);};
transition.request('manual');step(6);
assert.equal(transition.state.phase,'hold');assert.equal(opacity,1);
assert.equal(moves,1,'relocation runs once, even during a prolonged hold');
terrain=true;step(1);
assert(!transition.active,'safe terrain must reveal even if trees never finish');
assert.equal(opacity,0);assert.equal(finishes,1);

// Cosmetic fallback is bounded for every new recovery, not just the first.
for(let i=0;i<4;i++){
  assert(transition.request('manual'));assert(!transition.request('manual'));
  step(1.5);assert.equal(transition.state.phase,'hold');
  step(2.5);assert(!transition.active);assert.equal(opacity,0);
}
assert.equal(moves,5);assert.equal(finishes,5);

// A fully resident safe position returns promptly without the detail timeout.
trees=true;transition.request('rollover');step(1.7);
assert(!transition.active);assert.equal(moves,6);assert.equal(finishes,6);
transition.update(NaN);transition.update(-1);assert.equal(opacity,0);
console.log({passed:true,checks:['terrain remains mandatory','stalled trees cannot trap reset','duplicate requests ignored','six resets relocate once and reveal','ready scenery reveals promptly']});
