import assert from 'node:assert/strict';
import {createSceneBudget,renderPixelLimits,presentationPixelRatio,SCENE_TIERS,PHONE_TIERS} from '../src/performance-policy.js';
import {createRenderBudget} from '../src/render-budget.js';
// Continuous mobile card/geometry handover at 90 km/h. Keep coverage
// complementary at every step of a promotion or demotion.
for(let i=0;i<=14;i++){
 const [a,b]=PHONE_TIERS.map(t=>t.trees);
 const [,meshEnd,start,end]=a.map((x,k)=>x+(b[k]-x)*i/14);
 assert(meshEnd<start&&end<=78);
 assert((end-start)*30/25>=11.99,'leave time to blend at speed');
 assert(end-start<=12,'avoid a persistent band of dotted silhouettes');
}
const step=(b,seconds,ms,options={})=>{for(let t=0;t<seconds*1000;t+=ms)b.update(ms,options);};
for(const [w,h] of [[480,270],[1366,768],[1920,1080],[2560,1440],[3840,2160],[7680,4320]])for(const dpr of [1,1.25,2,3]){
 const {baseRatio,minRatio}=renderPixelLimits(w,h,dpr);
 const output=presentationPixelRatio(w,h,dpr);assert(output>=baseRatio&&output<=dpr);assert(w*h*output**2<=2560*1440+1);
 assert(baseRatio<=dpr&&baseRatio<=1.5&&minRatio>0&&minRatio<=baseRatio);
 assert(w*h*baseRatio**2<=1920*1080+1);assert(w*h*minRatio**2>=Math.min(w*h*baseRatio**2,960*540)-1);
 assert(minRatio>=baseRatio*.75);
 const b=createRenderBudget(baseRatio,()=>{},{minRatio});step(b,40,47.6,{cpuMs:4});assert.equal(b.state.ratio,minRatio);
 const small=renderPixelLimits(480,270,1);b.setViewportLimits(small.baseRatio,small.minRatio);
 assert(b.state.ratio>=small.minRatio&&b.state.ratio<=small.baseRatio);
}
// CPU, GPU and mixed persistent cost all have a scene-work fallback. No device whitelist.
for(const options of [{cpuMs:42},{cpuMs:5},{cpuMs:22,gpuBackpressure:true}]){
 const b=createSceneBudget();step(b,3.1,1000/21,options);assert.equal(b.state.tier,2);
 step(b,6,1000/21,options);assert.equal(b.state.tier,3);assert(b.state.atFloor);
 step(b,30,1000/21,options);assert.equal(b.state.changes,2,'the floor cannot churn');
 b.reset();step(b,1,1000/60,{cpuMs:4});assert.equal(b.state.tier,3);
}
const hitches=createSceneBudget();
for(let i=0;i<30;i++){step(hitches,.8,1000/60,{cpuMs:4});hitches.update(180,{cpuMs:160});}
assert(hitches.state.tier<=1,'isolated asset/scheduler stalls cannot repeatedly drop detail');
const gap=createSceneBudget();gap.update(120000);assert.equal(gap.state.tier,1);
for(const hz of [60,90,120]){const b=createSceneBudget();step(b,20,1000/hz,{cpuMs:4});assert.equal(b.state.tier,0);step(b,15,1000/hz,{cpuMs:4});assert.equal(b.state.changes,1);}
const reduced=createSceneBudget({initialTier:3});step(reduced,60,1000/60,{cpuMs:4,ratio:.75,baseRatio:1});assert.equal(reduced.state.tier,3,'restore pixels before probing extra geometry');
const probe=createSceneBudget();step(probe,20,1000/60,{cpuMs:4});assert.equal(probe.state.tier,0);
step(probe,5,1000/21,{cpuMs:30});assert.equal(probe.state.tier,1);assert.equal(probe.state.reason,'failed-detail-probe');
step(probe,40,1000/60,{cpuMs:4});assert.equal(probe.state.tier,1,'failed probes have a long cooldown');
for(const v of [NaN,Infinity,0,-1])probe.update(v);assert.equal(probe.state.tier,1);
for(const t of SCENE_TIERS){assert(t.aoScale>0);assert(t.volumeScale>0);assert(t.trees[1]+55<t.trees[3]+45);}
console.log('PASS adaptive scene/pixel budgets: resolutions through 8K/3x DPR, persistent CPU/GPU/mixed load, isolated hitches, pause, recovery and failed probes. Synthetic policy checks, not hardware FPS.');

// Both controllers share an explicit order: scene first, pixels last. A single
// scene change cannot simultaneously blur the image or probe extra detail.
const scene=createSceneBudget(),pixels=createRenderBudget(1,()=>{},{minRatio:5/6});
let previousTier=scene.state.tier,firstPixelChange=null,minimumSettled=0;
for(let elapsed=0;elapsed<30000;elapsed+=40){
 scene.update(40,{cpuMs:5,ratio:pixels.state.ratio,baseRatio:1});
 if(scene.state.tier===3&&previousTier!==3)minimumSettled=elapsed;
 pixels.update(40,{cpuMs:5,allowReduction:scene.pixelReductionReady});
 if(pixels.state.changes&&firstPixelChange===null)firstPixelChange=elapsed;
 if(scene.state.tier!==previousTier)assert.equal(pixels.state.ratio,1);
 previousTier=scene.state.tier;
}
assert(firstPixelChange>=minimumSettled+3000,'scene reductions must settle before pixels');
assert.equal(pixels.state.ratio,5/6);
// Small native viewports must never become coarse thumbnails under pressure.
assert.equal(renderPixelLimits(640,360,1).minRatio,1);
for(const [w,h] of [[1280,720],[1366,768],[1920,1080]])assert.equal(renderPixelLimits(w,h,1).minRatio,.75);

// Simulate heavy GPU backpressure and ensure the remedy is felt before
// the first corner, without reacting to a single tab switch or shader upload.
const blocked=createSceneBudget(),pressure={gpuBackpressure:true,cpuMs:11};
step(blocked,.8,60,pressure);assert.equal(blocked.state.tier,1);
step(blocked,1.3,60,pressure);assert.equal(blocked.state.tier,2);
step(blocked,2.9,60,pressure);assert.equal(blocked.state.tier,3);
assert(blocked.pixelReductionReady,'sustained sub-20 Hz load must unlock pixel scaling inside five seconds');

// A missed refresh at 60 Hz puts a saturated device near 30 fps.
// A 30 Hz cap alone or a busy JS callback must not trigger the fast path.
const gpu30=createSceneBudget(),capped30=createSceneBudget(),busy30=createSceneBudget();
for(const budget of [gpu30,capped30,busy30]){
 step(budget,2,1000/30,{gpuBackpressure:budget!==capped30,cpuMs:budget===busy30?29:8});
 assert.equal(budget.state.tier,budget===gpu30?2:1);
}
step(gpu30,3,1000/30,{gpuBackpressure:true,cpuMs:8});
assert(gpu30.pixelReductionReady);
gpu30.reset();
assert(!gpu30.pixelReductionReady);
