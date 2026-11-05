// Exercise publication against a temporary public root and selection file only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {candidatePaths} from './world/candidate-paths.mjs';
import {selectCandidate,rollbackCandidate,verifyCandidate} from './world/candidate-atlas.mjs';

const workspace=process.argv[2];if(!workspace)throw Error('Supply an already validated candidate workspace');
const p=candidatePaths(['--workspace',workspace]);verifyCandidate(workspace);
assert.throws(()=>candidatePaths([]),/workspace/);
assert.throws(()=>candidatePaths(['--workspace','public/world/mere-v2']),/outside public/);
assert.throws(()=>candidatePaths(['--workspace','.']),/active atlas/);
const root=fs.mkdtempSync(path.resolve('artifacts/candidate-selection-'));
const publicRoot=path.join(root,'public'),selection=path.join(root,'release.js'),original=fs.readFileSync('src/county-release.js','utf8');fs.writeFileSync(selection,original);
const redirected=path.join(root,'redirected');fs.mkdirSync(redirected);fs.symlinkSync(path.resolve('public/world/mere-v2'),path.join(redirected,'atlas'),'dir');
assert.throws(()=>candidatePaths(['--workspace',redirected]),/escapes/);fs.unlinkSync(path.join(redirected,'atlas'));
const receipt=path.join(p.root,'validated.json'),savedReceipt=fs.readFileSync(receipt);
try{
 fs.rmSync(receipt);assert.throws(()=>selectCandidate(workspace,{publicRoot,selection}));assert.equal(fs.readFileSync(selection,'utf8'),original);
}finally{fs.writeFileSync(receipt,savedReceipt);}
const file=path.join(p.atlas,'terrain.bin'),bytes=fs.readFileSync(file);
try{
 const changed=Buffer.from(bytes);changed[0]^=1;fs.writeFileSync(file,changed);
 assert.throws(()=>selectCandidate(workspace,{publicRoot,selection}),/changed since validation/);assert.equal(fs.readFileSync(selection,'utf8'),original);
}finally{fs.writeFileSync(file,bytes);}
const release=selectCandidate(workspace,{publicRoot,selection});assert(fs.readFileSync(selection,'utf8').includes(release));
assert.equal(selectCandidate(workspace,{publicRoot,selection}),release,'repeat selection is idempotent');
rollbackCandidate(workspace);assert.equal(fs.readFileSync(selection,'utf8'),original);
assert(fs.existsSync(path.join(publicRoot,release,'manifest.json.gz')),'old immutable release is retained');
assert.equal(fs.readFileSync('src/county-release.js','utf8'),original,'real game selection is untouched');
const record={passed:true,workspace,temporaryPublicationRoot:root,release,checks:['reject live/ancestor paths','reject missing validation','reject altered atlas','publish complete immutable release','idempotent selection','rollback exact pointer','retain release assets','real game selection untouched']};
fs.writeFileSync(path.join(p.root,'selection-safety.json'),JSON.stringify(record,null,2));console.log(JSON.stringify(record));
