import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const [beforeFile,afterFile,output]=process.argv.slice(2);
if(!beforeFile||!afterFile||process.argv.length>5)throw Error('Usage: node tools/webgpu/compare-optics-cleanup.mjs before/report.json after/report.json [comparison.json]');
const before=JSON.parse(fs.readFileSync(beforeFile)),after=JSON.parse(fs.readFileSync(afterFile));
assert(before.passed&&after.passed,'Both native runs must pass');
const a=before.shots.find(s=>s.state?.cases)?.state,b=after.shots.find(s=>s.state?.cases)?.state;
assert(a&&b);assert(a.controlsVisible&&b.controlsVisible);assert.equal(a.width,b.width);assert.equal(a.height,b.height);
assert.deepEqual(a.cases,b.cases,'Exact final images, raw HDR scene/optics pixels, draws and resource budgets must match');
const finderA=before.shots.find(s=>s.state?.kind==='Native finder hardware overlay'),finderB=after.shots.find(s=>s.state?.kind==='Native finder hardware overlay');
if(finderA||finderB){assert(finderA&&finderB,'Both runs must capture the hardware finder');assert.deepEqual(finderA.state,finderB.state,'Hardware finder pixels and draw budget must remain exact');}
const report={kind:'Exact native optical composition parity; primitives, not game FPS',baseline:before.sourceBaselineRef,
 baselineModules:before.sourceModules,candidateModules:after.sourceModules,width:a.width,height:a.height,
 cases:b.cases.map(c=>({name:c.name,finalPngExact:true,sceneHdrExact:true,opticsHdrExact:true,draws:c.draws,targets:c.targets,effects:c.effects})),hardwareFinderExact:!!finderA,controlsVisible:true,passed:true};
if(output){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify({passed:true,cases:report.cases.length,controlsVisible:true,exactImagesAndHdr:true,hardwareFpsMeasured:false}));
