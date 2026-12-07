import assert from 'node:assert/strict';
import {createJuneJourney} from '../src/june-journey.js';
import {JUNE_SPEECH,JUNE_THREADS} from '../src/june-lines.js';
const base={riding:true,grounded:true,calm:true,speed:14,weather:'rain',time:'night'};
const run=(d,seconds,over={})=>{for(let i=0;i<seconds*10;i++)d.update(.1,{...base,...over});};
let seed=12;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const events=[],saved=[],d=createJuneJourney({emit:e=>events.push({...e,at:d.state.clock}),random,persist:r=>saved.push(r)});
run(d,200,{riding:false});assert.equal(d.state.clock,0);
d.beat('pickup');d.beat('seat');run(d,200);assert.equal(events.length,2,'no competing chatter before crossing memory');
d.beat('memory');run(d,60);assert.equal(events.at(-1).beat,'father','father account volunteered, no driver question');
const at=d.state.clock;run(d,500,{enabled:false});assert.equal(d.state.clock,at);
run(d,500,{grounded:false});assert.equal(d.state.clock,at);
run(d,500,{calm:false});assert.equal(d.state.clock,at);
run(d,500,{nearCrossing:true});assert.equal(d.state.clock,at);
run(d,500,{speed:40});assert.equal(d.state.clock,at);
run(d,240,{busy:true});assert.equal(events.length,4,'speech/caption cannot overlap');
run(d,3600);
const journeys=events.filter(e=>e.kind==='journey');
assert(journeys.length>=12);assert.equal(new Set(journeys.map(e=>e.id)).size,journeys.length,'no repeated ambient line in a ride');
for(let i=0;i<journeys.length;i+=2){assert.equal(journeys[i].index,0);assert.equal(journeys[i+1].thread,journeys[i].thread);assert.equal(journeys[i+1].index,1);assert(journeys[i+1].at-journeys[i].at>=24);}
assert(journeys.every(e=>['rain','night','moving','any'].includes(e.when)));
assert(saved.every(s=>s.length<=32));assert(d.state.used<=Object.keys(JUNE_SPEECH).length);
// Remembered choices influence a later visit; unrelated save data is ignored.
const previous=events[0].id;const other=createJuneJourney({saved:[previous,'../../bad'],random:()=>0});assert.notEqual(other.beat('pickup').id,previous);
const interrupted=[],c=createJuneJourney({random:()=>0,emit:e=>interrupted.push(e)});c.beat('memory');c.beat('father');run(c,60);assert.equal(interrupted.at(-1).index,0);c.interrupt();const first=interrupted.at(-1).thread;run(c,25);assert(!interrupted.slice(-1).some(e=>e.thread===first&&e.index===1),'interruption abandons dangling follow-up');
const before=interrupted.length;run(c,1000,{quiet:true});assert.equal(interrupted.length,before);
for(const [weather,time,speed]of [['snow','day',12],['mist','day',12],['rain','day',0]]){
 const rows=[],q=createJuneJourney({random:()=>0,emit:e=>rows.push(e)});q.beat('memory');q.beat('father');run(q,180,{weather,time,speed});const chosen=rows.find(e=>e.kind==='journey');assert(chosen&&[weather,time,speed?'moving':'stopped','any'].includes(chosen.when));
}
assert.equal(JUNE_THREADS.length,14);assert.equal(Object.keys(JUNE_SPEECH).length,44);
console.log('PASS: 44 original lines, linked contextual threads, 60-minute no-repeat trace, silent driver, pause/hazard/bell gates, bounded recent memory and no dialogue backlog.');
