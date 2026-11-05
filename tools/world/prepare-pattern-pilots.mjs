import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {candidatePaths} from './candidate-paths.mjs';

// Reproducible candidate recipe. Never publishes, selects, merges or deploys.
const p=candidatePaths();
if(fs.existsSync(p.atlas)||fs.existsSync(p.inputs))throw Error('Use a new workspace; preserve any existing candidate edits');
function run(file,args=[]){const r=spawnSync(process.execPath,[file,...args,'--workspace',p.root],{stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)throw Error(`${file} failed (${r.status})`);}
run('tools/world/candidate-atlas.mjs',['init']);
fs.writeFileSync(path.join(p.inputs,'site-revisions.json'),JSON.stringify({north_observatory:'north-reception-v1'},null,2));
run('tools/world/rebuild-frozen-sites.mjs',['--sites','north_observatory']);
run('tools/world/build-civic-pilot.mjs');
console.log('Candidate prepared at '+p.atlas+'. Run validation and gameplay review before any selection.');
