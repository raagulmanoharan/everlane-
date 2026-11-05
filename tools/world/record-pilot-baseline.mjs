// Offline immutable checkpoint. Never writes into the active atlas or browser saves.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {COUNTY} from '../../src/county-config.js';
import {countyBuildingMassing} from '../../src/county-building-massing.js';

const output=process.argv[2];
if(!output)throw Error('Usage: node tools/world/record-pilot-baseline.mjs NEW_DIRECTORY');
const sourceCommit=process.env.PILOT_SOURCE_COMMIT||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(!/^[0-9a-f]{40}$/.test(sourceCommit))throw Error('Expected a complete source commit');
const root=path.resolve(output),active=path.resolve('public'+COUNTY.assetRoot);
if(root===active||root.startsWith(active+path.sep)||fs.existsSync(root))throw Error('Baseline needs a new directory outside the active atlas');
const digest=data=>createHash('sha256').update(data).digest('hex');
fs.mkdirSync(root,{recursive:true});
fs.cpSync(active,path.join(root,'atlas'),{recursive:true});
const files={};
for(const name of fs.readdirSync(active).sort())if(fs.statSync(path.join(active,name)).isFile())files[name]=digest(fs.readFileSync(path.join(active,name)));
const manifest=JSON.parse(gunzipSync(fs.readFileSync(path.join(active,'manifest.json.gz'))));
const sites=JSON.parse(fs.readFileSync(path.join(active,'sites.json')));
const lots=manifest.districtLots;
const appearance=lots.map(lot=>({id:lot.id,index:lot.index,district:lot.countyDistrict,road:lot.countyRoad,station:lot.station,side:lot.side,inputHash:digest(JSON.stringify(lot)),massingHash:digest(JSON.stringify(countyBuildingMassing(lot)))}));
fs.writeFileSync(path.join(root,'parcel-appearance.json'),JSON.stringify(appearance));
const inputs={};fs.mkdirSync(path.join(root,'inputs'));
for(const name of ['county-layout.json.gz','county-clues.json','plan-view.json','mere-county.xodr.gz']){
 const file=path.join('tools/world',name);if(!fs.existsSync(file))throw Error('Missing bake input: '+file);
 fs.copyFileSync(file,path.join(root,'inputs',name));inputs[name]=digest(fs.readFileSync(file));
}
const record={createdAt:new Date().toISOString(),sourceCommit,historicalAuditBaseline:'9c3e639d6a157f8b3a5051f06b19e5a581987283',county:COUNTY,files,inputs,parcels:lots.length,parcelAppearanceHash:digest(JSON.stringify(appearance)),sites:sites.map(p=>({id:p.id,x:p.x,y:p.y,z:p.z,angle:p.angle,completePlanHash:digest(JSON.stringify(p))})),saveKeys:{photos:'everwild-instant-photos',photoIndex:'everwild.instant-photos.v1',discoveries:'everwild-night-survey-v1'},persistenceValidated:false,gameplayValidated:false};
fs.writeFileSync(path.join(root,'baseline.json'),JSON.stringify(record,null,2)+'\n');
console.log(JSON.stringify({output:root,parcels:lots.length,sites:sites.length,files:Object.keys(files).length}));
