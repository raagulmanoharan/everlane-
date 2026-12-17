import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {COUNTY} from '../../src/county-config.js';
import {candidatePaths} from './candidate-paths.mjs';
import {readAtlas} from './read-atlas.mjs';
import {gunzipSync} from 'node:zlib';
import {migrateParcels,applyParcelEdits} from './parcel-registry.mjs';
import {rebuildFrozenSites} from './rebuild-frozen-sites.mjs';
import {validateDiscoveryMigration} from './discovery-migration.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
export function fileHashes(root){
 const result={};
 for(const name of fs.readdirSync(root).sort()){
  const file=path.join(root,name);if(fs.lstatSync(file).isSymbolicLink())throw Error('Candidate files must not be symlinks');
  if(fs.statSync(file).isFile())result[name]=hash(fs.readFileSync(file));
 }
 return result;
}
const json=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function validationSourceHash(){
 const files={};
 function walk(root){for(const name of fs.readdirSync(root).sort()){const file=path.join(root,name);if(fs.statSync(file).isDirectory())walk(file);else if(/\.(?:[cm]?js|py|json)$/.test(name)&&file!=='src/county-release.js')files[file]=hash(fs.readFileSync(file));}}
 for(const root of ['src','tools/world','tests'])walk(root);
 files['package-lock.json']=hash(fs.readFileSync('package-lock.json'));return hash(JSON.stringify(files));
}
const run=(cmd,args,env=process.env)=>new Promise((resolve,reject)=>{
 const p=spawn(cmd,args,{stdio:'inherit',env});p.on('error',reject);p.on('close',code=>code===0?resolve():reject(Error(`${cmd} failed (${code})`)));
});
// Reproduce a layered bake without changing the selected release first.
export function initialiseCandidate(workspace,revision){
 if(revision!==undefined&&!/^[a-f0-9]{64}$/.test(revision))throw Error('Expected a release SHA-256 after --from');
 const assetRoot=revision===undefined?COUNTY.assetRoot:'/world/releases/'+revision;
 if(revision!==undefined&&hash(JSON.stringify(fileHashes('public'+assetRoot)))!==revision)throw Error('Base release checksum mismatch');
 const p=candidatePaths(['--workspace',workspace]);
 if(fs.existsSync(p.root))throw Error('Candidate directory already exists');
 fs.mkdirSync(p.inputs,{recursive:true});fs.cpSync('public'+assetRoot,p.atlas,{recursive:true});
 for(const name of ['county-layout.json.gz','county-clues.json','mere-county.xodr.gz'])fs.copyFileSync('tools/world/'+name,path.join(p.inputs,name));
 // plan-view.json is a generated intermediate omitted in source checkouts.
 // A complete rebake regenerates it from the layout before bake-atlas runs.
 if(fs.existsSync('tools/world/plan-view.json'))fs.copyFileSync('tools/world/plan-view.json',path.join(p.inputs,'plan-view.json'));
 json(path.join(p.inputs,'parcel-registry.json'),migrateParcels(JSON.parse(gunzipSync(fs.readFileSync(path.join(p.atlas,'manifest.json.gz'))))));
 json(path.join(p.inputs,'parcel-edits.json'),{remove:[],replace:[],add:[]});
 json(path.join(p.root,'origin.json'),{assetRoot,files:fileHashes(p.atlas),createdAt:new Date().toISOString()});
 return p;
}
export function verifyCandidate(workspace){
 const p=candidatePaths(['--workspace',workspace]),receipt=JSON.parse(fs.readFileSync(path.join(p.root,'validated.json')));
 if(receipt.passed!==true||receipt.sourceHash!==validationSourceHash()||!same(receipt.files,fileHashes(p.atlas))||!same(receipt.inputs,fileHashes(p.inputs)))throw Error('Candidate is incomplete or changed since validation');
 if(!same(receipt.checks.map(c=>c.name),['county-atlas','county-districts','road-engineering','road-engineering-driving'])||receipt.checks.some(c=>!c.passed))throw Error('Missing candidate acceptance checks');
 return {p,receipt};
}
export async function validateCandidate(workspace){
 const p=candidatePaths(['--workspace',workspace]),file=path.join(p.root,'validated.json');
 fs.rmSync(file,{force:true}); // Invalidate a prior seal before attempting another check.
 const files=fileHashes(p.atlas),inputs=fileHashes(p.inputs),sourceHash=validationSourceHash(),atlas=readAtlas(p.atlas);
 if(hash(new Uint8Array(atlas.points.buffer))!==atlas.manifest.sha256)throw Error('Road checksum mismatch');
 if(!same(atlas.sites.map(s=>s.id),atlas.manifest.siteIds))throw Error('Site registry mismatch');
 const baseline=JSON.parse(fs.readFileSync('public'+COUNTY.assetRoot+'/sites.json'));
 const moved=baseline.some(old=>{const site=atlas.sites.find(s=>s.id===old.id);return !site||['x','y','z','angle'].some(k=>site[k]!==old[k]);});
 if(moved&&atlas.manifest.discoveryMigration){
  const receipt=JSON.parse(fs.readFileSync(path.join(p.inputs,'discovery-relocation.json')));
  validateDiscoveryMigration(baseline,atlas.sites,atlas.manifest.discoveryMigration,receipt);
 }else for(const old of baseline){const site=atlas.sites.find(s=>s.id===old.id);if(!site||['x','y','z','angle'].some(k=>site[k]!==old[k]))throw Error('Frozen destination address changed: '+old.id);}
 const registry=JSON.parse(fs.readFileSync(path.join(p.inputs,'parcel-registry.json'))),edits=JSON.parse(fs.readFileSync(path.join(p.inputs,'parcel-edits.json')));
 if(!same(atlas.manifest.districtLots,applyParcelEdits(registry,edits)))throw Error('Parcel manifest does not match the preserved registry and explicit edits');
 const checks=[];
 for(const name of ['county-atlas','county-districts','road-engineering','road-engineering-driving']){
  await run(process.execPath,['tests/'+name+'.mjs'],{...process.env,COUNTY_ATLAS_ROOT:p.atlas});checks.push({name,passed:true});
 }
 if(sourceHash!==validationSourceHash()||!same(files,fileHashes(p.atlas))||!same(inputs,fileHashes(p.inputs)))throw Error('Candidate changed during validation');
 const receipt={passed:true,createdAt:new Date().toISOString(),sourceHash,files,inputs,checks};json(file,receipt);return receipt;
}
// Publication is local source selection, never a deployment. Immutable asset URLs
// keep already-open clients on their old complete release. One small JS pointer
// changes only after the entire verified release has been copied and checked.
export function selectCandidate(workspace,{publicRoot='public',selection='src/county-release.js'}={}){
 const {p,receipt}=verifyCandidate(workspace),revision=hash(JSON.stringify(receipt.files)),assetRoot='/world/releases/'+revision;
 const directory=path.join(publicRoot,assetRoot),temporary=directory+'.partial';
 fs.mkdirSync(path.dirname(directory),{recursive:true});
 if(!fs.existsSync(directory)){
  if(fs.existsSync(temporary))throw Error('Incomplete publication exists; inspect it before retrying');
  fs.cpSync(p.atlas,temporary,{recursive:true});
  if(!same(receipt.files,fileHashes(temporary)))throw Error('Copy verification failed');
  fs.renameSync(temporary,directory);
 }else if(!same(receipt.files,fileHashes(directory)))throw Error('Immutable release was changed');
 const previous=fs.readFileSync(selection,'utf8');
 if(previous.includes(JSON.stringify(assetRoot)))return assetRoot;
 json(path.join(p.root,'selection-rollback.json'),{selection,previous,assetRoot});
 fs.writeFileSync(selection+'.next',`// Complete immutable county release.\nexport const COUNTY_ASSET_ROOT = ${JSON.stringify(assetRoot)};\n`);
 fs.renameSync(selection+'.next',selection);return assetRoot;
}
export function rollbackCandidate(workspace){
 const p=candidatePaths(['--workspace',workspace]),r=JSON.parse(fs.readFileSync(path.join(p.root,'selection-rollback.json')));
 if(!fs.readFileSync(r.selection,'utf8').includes(JSON.stringify(r.assetRoot)))throw Error('Selection changed after this candidate; rollback would overwrite newer work');
 fs.writeFileSync(r.selection+'.next',r.previous);fs.renameSync(r.selection+'.next',r.selection);
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const command=process.argv[2],p=candidatePaths();
 if(command==='init'){
  const i=process.argv.indexOf('--from');
  initialiseCandidate(p.root,i<0?undefined:(process.argv[i+1]||''));
 }
 else if(command==='validate')await validateCandidate(p.root);
 else if(command==='rebuild-sites'){const i=process.argv.indexOf('--sites');if(i<0||!process.argv[i+1])throw Error('Specify --sites ID[,ID]');console.log(rebuildFrozenSites(p.root,process.argv[i+1].split(',')));}
 else if(command==='select')console.log(selectCandidate(p.root));
 else if(command==='rollback')rollbackCandidate(p.root);
 else if(command==='bake'){
  fs.rmSync(path.join(p.root,'validated.json'),{force:true});
  await run(process.execPath,['tools/world/bake-base.mjs','--workspace',p.root,'--reuse-sites']);
  await run(process.env.COUNTY_PYTHON||'python3',['tools/world/generate-opendrive.py','--workspace',p.root]);
  await run(process.execPath,['--max-old-space-size=6144','tools/world/bake-atlas.mjs','--workspace',p.root]);
  await validateCandidate(p.root);
 }else throw Error('Usage: candidate-atlas.mjs init|rebuild-sites|bake|validate|select|rollback --workspace DIRECTORY');
}
