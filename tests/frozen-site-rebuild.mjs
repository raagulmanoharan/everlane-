import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialiseCandidate} from '../tools/world/candidate-atlas.mjs';
import {rebuildFrozenSites} from '../tools/world/rebuild-frozen-sites.mjs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
const output=fs.mkdtempSync('artifacts/pilot-rebuild-');fs.rmdirSync(output);
const p=initialiseCandidate(output),originalFiles=Object.fromEntries(fs.readdirSync(p.atlas).map(name=>[name,fs.readFileSync(p.atlas+'/'+name)])),before=JSON.parse(fs.readFileSync(p.atlas+'/sites.json'));
assert.throws(()=>rebuildFrozenSites(output,['unknown']),/Unknown/);
const receipt=rebuildFrozenSites(output,['north_observatory']);
const after=JSON.parse(fs.readFileSync(p.atlas+'/sites.json'));
for(let i=0;i<before.length;i++){
 if(before[i].id!=='north_observatory')assert.deepEqual(after[i],before[i]);
 else for(const key of receipt.addressFields)assert.equal(after[i][key],before[i][key]);
}
const county=readAtlas(p.atlas),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
const site=world.authored().plan('north_observatory');
for(const box of site.gradedFoundations){const q=sitePoint(site,box.x,box.z);assert(Math.abs(world.groundHeightAt(q.x,q.z)-site.y)<.2,'rebuilt foundations supported at frozen datum');}
assert(!fs.existsSync(output+'/validated.json'));
assert.equal(after.length,12);
for(const [name,bytes] of Object.entries(originalFiles))if(!['sites.json','manifest.json.gz'].includes(name))assert.deepEqual(fs.readFileSync(p.atlas+'/'+name),bytes,'unrelated county data remains byte-identical: '+name);
console.log(JSON.stringify({passed:true,output,selected:receipt.selected,untouchedSites:11,addressPreserved:true,requiresValidation:true,countyBuffersUnchanged:true}));
