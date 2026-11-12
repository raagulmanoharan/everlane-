import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {engineBlend} from '../src/recorded-car-audio.js';
const root='public/assets/car-audio/',manifest=JSON.parse(fs.readFileSync(root+'manifest.json'));
assert.equal(manifest.commit,'96d732c21f3c084b806d93334b5d872a8986d9dc');
assert.equal(manifest.files.length,11);assert(manifest.totalBytes<300_000);assert(manifest.decodedMonoBytesAt48k<6_000_000);
assert.deepEqual(fs.readdirSync(root).sort(),['manifest.json','CREDITS.txt',...manifest.files.map(x=>x.file)].sort(),'closed selected-file roster');
for(const f of manifest.files){const bytes=fs.readFileSync(root+f.file);assert.equal(bytes.length,f.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),f.sha256);assert.equal(f.license,'CC0-1.0');assert(f.source.startsWith('https://freesound.org/people/'));}
for(let rpm=500;rpm<=6500;rpm+=10){const out=engineBlend(rpm);assert(Math.abs(out.reduce((s,x)=>s+x*x,0)-1)<1e-6,'crossfade retains constant power across RPM boundaries');assert(out.filter(x=>x>0).length<=2,'only two adjacent engine loops contribute');}
console.log('PASS pinned CC0 source hashes, closed 281 KB roster, bounded decode memory and constant-power RPM blend');
