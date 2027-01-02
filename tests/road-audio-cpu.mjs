// Informational timing, independent of display, driver and audio hardware.
import assert from 'node:assert/strict';
import {RoadSynth} from '../src/road-synthesis.js';

const left=new Float32Array(128), right=left.slice();
const times=[];
for(let run=0;run<8;run++){
  const synth=new RoadSynth(48000,42);
  synth.set({speed:27,airflow:.6,wet:.7,flex:.1,inside:0});
  const start=performance.now();
  for(let i=0;i<3750;i++)synth.process(left,right);
  times.push(performance.now()-start);
  assert.equal(synth.frame,480000);
  assert(left.every(Number.isFinite)&&right.every(Number.isFinite));
  // An added control must also be interpolated in the worklet's hot path.
  const controls=Object.keys(synth.target);
  synth.set(Object.fromEntries(controls.map(name=>[name,.25])));
  for(let i=0;i<1500;i++)synth.process(left,right);
  for(const name of controls)assert(Math.abs(synth.mix[name]-.25)<1e-6,name);
}
times.sort((a,b)=>a-b);
console.log({tenSecondsMedianMs:(times[3]+times[4])/2});
