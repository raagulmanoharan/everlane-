import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {engineBlend,ORIGINAL_AUDIO_FILES,RECORDED_AUDIO_BUDGET} from '../src/recorded-car-audio.js';
const root='public/assets/car-audio/',manifest=JSON.parse(fs.readFileSync(root+'manifest.json'));
assert.equal(manifest.commit,'96d732c21f3c084b806d93334b5d872a8986d9dc');
assert.deepEqual(manifest.files.map(f=>f.file).sort(),[...ORIGINAL_AUDIO_FILES].sort(),'retain engines, three shifts, all four surfaces and the horn');
assert.equal(manifest.totalBytes,manifest.files.reduce((sum,f)=>sum+f.bytes,0));
assert(manifest.totalBytes<300_000);assert(manifest.decodedMonoBytesAt32k<6_000_000);
assert.equal(RECORDED_AUDIO_BUDGET.sampleRate,32000);assert.equal(manifest.decodeSampleRate,RECORDED_AUDIO_BUDGET.sampleRate);
assert(manifest.files.every(f=>f.channels===1&&f.sampleRate===32000));
assert.equal(manifest.decodedMonoBytesAt32k,manifest.files.reduce((sum,f)=>sum+Math.round(f.duration*32000)*4,0));
const matched=JSON.parse(fs.readFileSync(root+'matched-engine-manifest.json'));
assert.deepEqual(fs.readdirSync(root).sort(),['manifest.json','matched-engine-manifest.json','CREDITS.txt',...manifest.files.map(x=>x.file),...matched.files.map(x=>x.file)].sort(),'closed selected-file roster, including the existing opt-in matched bank');
for(const f of manifest.files){const bytes=fs.readFileSync(root+f.file);assert.equal(bytes.length,f.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),f.sha256);assert.equal(f.license,'CC0-1.0');assert(f.source.startsWith('https://freesound.org/people/'));}
for(const f of matched.files){const bytes=fs.readFileSync(root+f.file);assert.equal(bytes.length,f.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),f.sha256);assert.equal(f.license,'CC0-1.0');}
for(let rpm=500;rpm<=6500;rpm+=10){const out=engineBlend(rpm);assert(Math.abs(out.reduce((s,x)=>s+x*x,0)-1)<1e-6,'crossfade retains constant power across RPM boundaries');assert(out.filter(x=>x>0).length<=2,'only two adjacent engine loops contribute');}
console.log('PASS pinned CC0 derivation hashes, complete 13-clip roster, <300 KB transfer, <6 MB fixed-rate decode and constant-power RPM blend');
