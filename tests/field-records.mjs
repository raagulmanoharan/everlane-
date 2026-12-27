// No GPU or raw artefacts required. Validate every committed recording and
// exercise the review entry bundler in memory without building the county.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {build} from 'vite';
import config from '../vite.config.js';
import {decodeTrace,sites,keyFor,hz} from '../tools/site_design/field-records.js';

const folder='docs/art-direction/site-design/replay';
const keys=[];
let poses=0;
assert.equal(sites.length,19);
assert.equal(new Set(sites.map(s=>s.id)).size,19);
for(const site of sites)for(const clip of site.clips){
  const key=keyFor(site,clip);
  keys.push(key+'.json');
  const frames=decodeTrace(JSON.parse(readFileSync(folder+'/'+key+'.json')));
  poses+=frames.length;
  let held=0,longest=0,reverse=0,forwardAfter=0;
  for(const [i,f] of frames.entries()){
    if(i){
      const p=frames[i-1].position;
      assert(Math.hypot(...p.map((v,k)=>f.position[k]-v))<(clip==='street'?1:.6),key+' discontinuity');
    }
    held=Math.abs(f.speed)<.1?held+1:0;
    longest=Math.max(longest,held);
    if(f.speed<-.5)reverse++;
    if(reverse&&f.speed>.5)forwardAfter++;
  }
  if(clip==='approach')assert.equal(frames.at(-1).t,30,key);
  if(clip==='street')assert(frames.length>8*hz,key+' incomplete drive-by');
  if(clip==='drive')assert(longest>=2.8*hz,key+' missed court');
  if(clip==='parking'){
    assert(longest>=1.35*hz,key+' missed parking hold');
    assert(reverse>5*hz&&forwardAfter>4*hz,key+' incomplete departure');
  }
}
assert.equal(keys.length,31);
assert.deepEqual(readdirSync(folder).filter(f=>f.endsWith('.json')).sort(),keys.sort());
assert.throws(()=>decodeTrace([0,1,2]));

delete process.env.VITE_FIELD_REVIEW;
process.env.VERCEL_ENV='production';
const regular=config({command:'serve'});
assert.equal(regular.define.__FIELD_REVIEW__,false);
assert(!regular.build.rollupOptions.input.fieldDrives);
process.env.VERCEL_ENV='preview';
const review=config({command:'serve'});
assert.equal(review.define.__FIELD_REVIEW__,true);
// Bundle the actual game entry and its gallery code under both flags.
// Externalise unrelated imports to keep the atlas and engine out of this test.
const replayModule=/\/(?:field-playback|drive-pose|field-records)\.js$/;
const external=(id,from)=>!!from&&!id.startsWith('\0')&&!replayModule.test(id);
for(const enabled of [false,true]){
  const {output}=await build({configFile:false,publicDir:false,logLevel:'warn',
    define:{__FIELD_REVIEW__:enabled,__STORY_QA__:false},
    build:{write:false,rollupOptions:{input:'src/main.js',external}}});
  const chunks=output.filter(f=>f.type==='chunk');
  assert.equal(chunks.some(c=>Object.keys(c.modules).some(id=>replayModule.test(id))),enabled,'preview modules');
  assert.equal(chunks.some(c=>/fieldReview|field-playback|usePose|connectGallery/.test(c.code)),enabled,'preview hook');
}
const {output}=await build({configFile:false,logLevel:'warn',define:review.define,
  build:{write:false,copyPublicDir:false,rollupOptions:{input:review.build.rollupOptions.input.fieldDrives}}});
assert.equal(output.filter(f=>f.fileName.endsWith('.json')).length,keys.length);
assert(output.find(f=>f.fileName==='field-drives.html'));
console.log(sites.length,'places,',keys.length,'clips,',poses,'poses. Review entry bundled separately.');
