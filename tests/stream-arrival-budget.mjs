import assert from 'node:assert/strict';
import {createStreamWorkBudget,STREAM_WORK} from '../src/stream-work-budget.js';
import {PHONE_FRAME_MS} from '../src/performance-policy.js';
let time=0;const work=createStreamWorkBudget({now:()=>time});
const phone=createStreamWorkBudget({now:()=>time,targetFrameMs:PHONE_FRAME_MS});
for(let i=0;i<60;i++)phone.observeFrame({cpuMs:11,frameMs:PHONE_FRAME_MS});
assert.equal(phone.begin({maintenance:true}),time+3,'a healthy phone uses less CPU when there is no backlog');
assert.equal(phone.begin(),time+5,'spare headroom stays available for approaching tiles');
assert.equal(phone.state.budgetMs,5,'the phone target is healthy');
for(let i=0;i<5;i++)phone.observeFrame({cpuMs:10,frameMs:59});
assert.equal(phone.state.budgetMs,3,'mobile GPU stalls still reduce preparation');
phone.reset();phone.observeFrame({cpuMs:34,frameMs:PHONE_FRAME_MS});
assert.equal(phone.state.budgetMs,3,'expensive simulation still wins over scenery');
const frame=(outside,interval)=>{work.begin();const spent=work.state.budgetMs;time+=spent;work.finish();work.observeFrame({cpuMs:spent+outside,frameMs:interval});return spent;};
for(let i=0;i<120;i++)frame(6,1000/60);
assert.equal(work.state.budgetMs,STREAM_WORK.budgetMs,'healthy vsync idle time must not consume streaming headroom');
frame(40,60);assert.equal(work.state.budgetMs,3,'a first-draw CPU stall reduces generation next frame');
for(let i=0;i<6;i++)frame(6,60);
assert.equal(work.state.budgetMs,3,'GPU backpressure cannot starve streaming below its progress floor');
let frames=0;while(work.state.budgetMs<STREAM_WORK.budgetMs){frame(6,1000/60);assert(++frames<=20);}
assert.equal(frames,8,'budget recovers gently rather than alternating between load bursts');
frame(40,60);assert(work.state.pressureFrames>0);work.observeFrame({active:false});assert.equal(work.state.budgetMs,STREAM_WORK.budgetMs);
for(const invalid of [NaN,Infinity,-1])work.observeFrame({cpuMs:invalid,frameMs:16.7});assert.equal(work.state.budgetMs,STREAM_WORK.budgetMs);
work.begin({force:true});assert.equal(work.limit(.1),Infinity,'startup keeps its complete reserve');
work.begin({recovery:true});assert.equal(work.limit(16),time+16,'black-frame recovery still gets its own budget');
// Cell retirement and mandatory maintenance now consume the SAME window.
work.begin();time+=2;assert.equal(work.limit(8),time+STREAM_WORK.budgetMs-2);
for(let i=0;i<6;i++){const first=[];work.queues((q,end)=>{first.push(q);assert(Number.isFinite(end));});assert.equal(first[0],i);}
assert.equal(STREAM_WORK.reserveMs,1.25);
console.log('PASS: measured CPU/GPU pressure, minimum progress, gradual recovery, idle-time independence, forced preload and fair queues.');
