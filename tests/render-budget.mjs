import assert from 'node:assert/strict';
import {createRenderBudget} from '../src/render-budget.js';

const step=(budget,seconds,ms,cpuMs)=>{for(let elapsed=0;elapsed<seconds*1000;elapsed+=ms)budget.update(ms,{cpuMs});};
function fixture(base=1,options){const changes=[],budget=createRenderBudget(base,ratio=>changes.push(ratio),options);return {budget,changes};}

// A sustained 40 FPS render workload must respond; the old 27 ms trigger did not.
const slow=fixture();step(slow.budget,2.1,25,5);
assert.equal(slow.budget.state.ratio,.9);assert.equal(slow.budget.state.reflectionTier,'reduced');
step(slow.budget,20,25,5);assert.equal(slow.budget.state.ratio,.75);
assert(slow.changes.every((ratio,i)=>ratio>=(i?slow.changes[i-1]:1)-.100000001),'one resize cannot make a large quality jump');
assert.equal(slow.budget.state.minRatio,.75,'a DPR 1 display can reduce pixel cost');
const floor=fixture(.6);step(floor.budget,20,25,5);assert.equal(floor.budget.state.ratio,.6,'never raise or lower a base below the configured floor');

// Stable fast displays keep their full resolution, regardless of refresh rate.
for(const hz of [60,90,120]){const fast=fixture(1.5);step(fast.budget,30,1000/hz,4);assert.equal(fast.budget.state.ratio,1.5);assert.equal(fast.changes.length,0);}

// The same active duration, not the same number of callbacks, controls recovery.
const recovered=[];
for(const hz of [90,120]){
 const f=fixture();step(f.budget,2.1,25,5);step(f.budget,10,1000/hz,4);
 recovered.push(f.budget.state.ratio);assert.equal(f.budget.state.ratio,.95);
}
assert.deepEqual(recovered,[.95,.95]);

// Closed-loop synthetic pixel cost, quantized to a 60 Hz display. This checks
// policy convergence, not hardware FPS or the cost of the actual game scene.
for(const base of [1,1.5]){
 const f=fixture(base);let elapsed=0,lastInterval=0;
 while(elapsed<24000){
  const cost=5+20*(f.budget.state.ratio/base)**2;
  lastInterval=Math.ceil(cost/(1000/60))*(1000/60);
  f.budget.update(lastInterval,{cpuMs:5});elapsed+=lastInterval;
 }
 assert(1000/lastInterval>50,'a feasible pixel-bound workload converges above 50 Hz');
 assert(f.budget.state.ratio>=f.budget.state.minRatio);
}

// CPU-bound driving and isolated loading/scheduler stalls do not blur the scene.
const cpu=fixture();step(cpu.budget,30,25,22);assert.equal(cpu.changes.length,0);assert.equal(cpu.budget.state.limitedBy,'cpu');
const gpuWait=fixture(1.5);
for(let t=0;t<12000;t+=120)gpuWait.budget.update(120,{cpuMs:22,gpuBackpressure:true});
assert(gpuWait.budget.state.ratio<1,'confirmed GPU stalls must not be hidden by a modestly over-budget CPU callback');
const cpuWait=fixture();
for(let t=0;t<12000;t+=120)cpuWait.budget.update(120,{cpuMs:110,gpuBackpressure:true});
assert.equal(cpuWait.changes.length,0,'CPU-dominated stalls retain their pixels even when a GPU frame also waits');
const severe=fixture();
for(let t=0;t<12000;t+=500)severe.budget.update(500,{cpuMs:22,gpuBackpressure:true});
assert.equal(severe.budget.state.ratio,.75,'genuine single-digit GPU overload must adapt instead of resetting forever');
const mixed=fixture();step(mixed.budget,2.1,25,15);assert.equal(mixed.budget.state.ratio,.9,'a callback below the CPU budget must not hide excess GPU/display cost');
const fractional=fixture(1.3333);step(fractional.budget,15,25,5);assert(fractional.changes.every((ratio,i)=>ratio>=(i?fractional.changes[i-1]:1.3333)-.100000001),'fractional display DPRs retain the same maximum resize step');
const spikes=fixture();
for(let i=0;i<30;i++){step(spikes.budget,.8,1000/60,4);spikes.budget.update(180,{cpuMs:160});}
assert.equal(spikes.changes.length,0);
const hiccup=fixture();step(hiccup.budget,5,1000/60,4);hiccup.budget.update(200,{cpuMs:4});step(hiccup.budget,5,1000/60,4);assert.equal(hiccup.changes.length,0,'one non-CPU hiccup cannot poison the sustained window');

// A failed upscale probe rolls back once, then waits before another attempt.
const probe=fixture();step(probe.budget,2.1,25,5);step(probe.budget,10,1000/60,4);assert.equal(probe.budget.state.ratio,.95);
step(probe.budget,3,25,5);assert.equal(probe.budget.state.ratio,.9);assert.equal(probe.budget.state.reason,'failed-upscale');
step(probe.budget,15,1000/60,4);assert.equal(probe.budget.state.ratio,.9,'vsync headroom must not create a repeated upscale/downscale cycle');

// Pauses, photos and capture resets preserve the settled quality/tier, while
// clearing old slow samples. Long inactive gaps cannot trigger a resize.
const paused=fixture();step(paused.budget,2.1,25,5);const settled=paused.budget.state.ratio,count=paused.changes.length;
paused.budget.reset();paused.budget.update(10000);assert.equal(paused.changes.length,count);assert.equal(paused.budget.state.ratio,settled);assert.equal(paused.budget.state.reflectionTier,'reduced');
step(paused.budget,1,1000/60,4);assert.equal(paused.changes.length,count,'resume has a fresh warmup window');
for(const bad of [NaN,Infinity,-Infinity,-1,0])paused.budget.update(bad,{cpuMs:1});assert.equal(paused.changes.length,count);
assert.throws(()=>createRenderBudget(0,()=>{}),/Invalid render budget/);
console.log('Render budget: 18 ms target, active-time hysteresis, bounded DPR floor, CPU and hitch rejection, stable effect tiers, failed-probe recovery and pause resets passed.');
