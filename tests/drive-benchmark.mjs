import assert from 'node:assert/strict';
import {evaluate} from "../tools/performance/report.mjs";
import {deviceClass,failures,compare,summarize} from '../tools/performance/gates.mjs';
import {compareBuffers,driveReport} from '../src/render/drive-probe.js';
const hardware={adapter:{vendor:'apple',architecture:'metal'}};
for(const name of ['ANGLE Mesa llvmpipe','Google SwiftShader','Microsoft Basic Render Driver','Intel software'])
  assert.equal(deviceClass({renderer:name}),'software');
assert.equal(deviceClass({}),'unknown');
assert.equal(deviceClass({adapter:{vendor:'intel',isFallbackAdapter:true}}),'software');
assert.equal(deviceClass(hardware),'hardware-reported');
const trace=Array.from({length:251},(_,i)=>[i*16,3,1,100,400,0]);
assert.throws(()=>summarize([]));
const metrics=summarize(trace);
assert.equal(metrics.fps,62.5);
const run={metrics,playingMs:5000,probe:true,profile:'desktop',renderProfile:'desktop',connected:true,adapter:hardware,build:'a',
  kind:'timing',moved:true,errors:[],links:[],physicalDevice:'test device',route:'opening'};
assert.deepEqual(failures(run),[]);
for(const patch of [{playingMs:15000},{probe:false},{connected:false},{adapter:{}},{physicalDevice:''},{safe:true},{links:[{}]},
  {lateGround:1},{failed:'lost'},{moved:false},{metrics:{...metrics,over100:1}},{metrics:{...metrics,fps:40}}])
  assert(failures({...run,...patch}).length);
assert.deepEqual(failures({...run,profile:'mobile',renderProfile:'mobile',metrics:{...metrics,fps:31}}),[]);
assert.throws(()=>compare([run],[{...run,route:'bridge'}]));
assert.throws(()=>compare([run],[{...run,viewport:[1,2]}]));
assert(compare([run],[{...run,metrics:{...metrics,p95:20}}]).regressed);
assert(!compare([run],[{...run,build:'b'}]).regressed);
assert(!compare([{...run,adapter:{renderer:'GPU'}}],[{...run,adapter:{renderer:'GPU',adapter:null}}]).regressed);
assert(compare([{...run,presentation:{scenePixels:[1920,1080]}}],[{...run,presentation:{scenePixels:[1280,720]}}]).regressed);
assert(!failures({...run,safe:true,profile:'mobile',renderProfile:'mobile'}).length);
const a=[1,2,3,0],b=[1,2,2,0];
assert.equal(compareBuffers(a,b,b,1,1).referenceDrift,1);
assert.equal(compareBuffers(a,a,b,1,1).changed,1);
assert.throws(()=>compareBuffers(a,a,[],1,1));
assert.throws(()=>compareBuffers(a,a,[0,0,0,1],1,1));
assert.throws(()=>compareBuffers(a,a,[NaN,2,3,0],1,1));
console.log('Benchmark adapter, pacing, comparison and HDR gates passed');
assert(!compare([{...run,weather:.820001}],[{...run,weather:.820013}]).regressed);
assert.throws(()=>compare([{...run,weather:.8}],[{...run,weather:.81}]));
const summary={repeat:1,errors:[],runs:[{...run,id:'opening-native-1-candidate'}],complete:true,expected:1};
assert.equal(evaluate(summary).exitCode,0);
assert.equal(evaluate({...summary,complete:false}).exitCode,1);
assert.equal(evaluate({...summary,expected:2}).exitCode,1);
assert.equal(evaluate({...summary,paired:true}).exitCode,1);
assert.equal(evaluate({...summary,runs:summary.runs.map(r=>({...r,connected:false}))}).exitCode,2);
assert.equal(driveReport({driveMetrics:()=>({samples:0})}),null);
const api={snapshot:()=>({seed:'private',position:[1,2,3],post:{presentation:{}}}),
  driveMetrics:()=>({samples:60,submittedFPS:55}),driveProbe:{adapter:()=>hardware}};
const result=driveReport(api,'/assets/main-test.js',[1,2,1]);
assert.equal(result.drive.submittedFPS,55);
assert(!('seed' in result||'position' in result));

assert(failures({...run,duration:20}).includes('insufficient coverage'));
assert.throws(()=>compare([run],[{...run,metrics:{...metrics,clock:'callback'}}]));
const few={...run,metrics:{...metrics,samples:10}};
assert(compare([few],[run]).insufficient);
assert.equal(evaluate({...summary,expected:2,paired:true,runs:[...summary.runs,
  {...few,id:'opening-native-1-reference'}]}).exitCode,2);
const checks=Array.from({length:3},()=>({changed:0,lit:100,counts:[15,15,10]}));
assert.deepEqual(failures({...run,kind:'parity',compares:checks}),[]);
checks[0].referenceDrift=1;
assert(failures({...run,kind:'parity',compares:checks}).includes('image parity'));

assert(compare([run],[{...run,metrics:{...metrics,p99:18}}]).regressed);
const faster={...run,metrics:{...metrics,fps:70}};
assert.deepEqual(compare([run,faster],[faster,run]).changes.fps,[66.25,66.25]);
import {renderReport} from '../tools/performance/html.mjs';
const html=renderReport({...summary,runs:[{...summary.runs[0],build:'<script>',connected:false}]},'.');
assert(html.includes('Targets missed')&&html.includes('&lt;script&gt;')&&!html.includes('<script>'));
