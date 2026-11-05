// Differential engineering gate against the frozen pre-final6 terrain source.
// Deliberately separate from visual acceptance and browser/GPU performance.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {gunzipSync} from 'node:zlib';import crypto from 'node:crypto';import assert from 'node:assert/strict';import * as THREE from 'three';
import {createCountyAtlas} from '../src/county-atlas.js';import {World} from '../src/world.js';import {createCountyRoute} from '../src/county-route.js';import {COUNTY} from '../src/county-config.js';import {COUNTY_DISTRICTS,districtWeight} from '../src/county-districts.js';import {COUNTY_ROAD_SUPPORT_MARGIN} from '../src/county-terrain-detail.js';import {COUNTY_BADLANDS} from '../src/county-badlands.js';
const dir='artifacts/fidelity-execution-2026-11-04',baseline=JSON.parse(fs.readFileSync(`${dir}/terrain-badland-before.json`)),previous=(await import(pathToFileURL(path.resolve(baseline.snapshot)))).createCountyAtlas,root=path.resolve('public'+COUNTY.assetRoot);
const bytes=name=>{const b=fs.readFileSync(path.join(root,name));return name.endsWith('.gz')?gunzipSync(b):b;},json=name=>JSON.parse(bytes(name)),floats=name=>{const b=bytes(name);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));},manifest=json('manifest.json.gz');
const parts=names=>{const rows=names.map(floats),out=new Float32Array(rows.reduce((n,p)=>n+p.length,0));let i=0;for(const p of rows){out.set(p,i);i+=p.length;}return out;},data={manifest,points:parts(manifest.buffers.roads),pavement:parts(manifest.buffers.pavement),trunk:floats('trunk.bin'),terrain:floats('terrain.bin'),sites:json('sites.json'),regions:json('regions.json')};
const before=previous({...data,manifest:structuredClone(manifest)}),after=createCountyAtlas({...data,manifest:structuredClone(manifest)}),makeWorld=county=>Object.assign(Object.create(World.prototype),{county,seed:manifest.seedNumber,route:createCountyRoute(county),size:64}),wb=makeWorld(before),wa=makeWorld(after),d=COUNTY_DISTRICTS.find(d=>d.id==='ash-basin');
const report={passed:false,kind:'Differential shared-height and actual surface checks against frozen pre-final6 source; no visual or GPU/FPS pass claimed.',baseline,roadHash:crypto.createHash('sha256').update(data.points).digest('hex'),sources:Object.fromEntries(['src/county-atlas.js','src/county-badlands.js'].map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')])),failures:[]};
const save=()=>fs.writeFileSync(`${dir}/terrain-badland-gates.json`,JSON.stringify(report,null,2)),check=(ok,kind,detail)=>{if(!ok&&report.failures.length<100)report.failures.push({kind,...detail});};
assert.equal(report.roadHash,manifest.sha256,'road buffers unchanged');
const active=(x,z)=>Math.abs(x-d.x)<=d.rx*1.1&&Math.abs(z-d.z)<=d.rz*1.1&&districtWeight(d,x,z)>0;
const scalar={samples:0,changed:0,min:Infinity,max:-Infinity};
for(let z=Math.ceil((d.z-d.rz*1.1)/64)*64;z<=d.z+d.rz*1.1;z+=64)for(let x=Math.ceil((d.x-d.rx*1.1)/64)*64;x<=d.x+d.rx*1.1;x+=64){if(!active(x,z))continue;const a=before.terrainAt(x,z),b=after.terrainAt(x,z),delta=b-a;scalar.samples++;if(delta!==0)scalar.changed++;scalar.min=Math.min(scalar.min,delta);scalar.max=Math.max(scalar.max,delta);check(delta>=-3-1e-8&&delta<=10+1e-8,'field-range',{x,z,delta});}
report.field=scalar;save();console.log('field',JSON.stringify(scalar));
const road={roads:0,stations:0,bedSamples:0,maxDelta:0,laneSamples:0,maxPenetration:0,apronCells:0,apronSamples:0};
for(const r of manifest.roads){let affected=false;for(let i=r.start;i<r.start+r.count;i++){
 const k=i*8,x=data.points[k],z=data.points[k+2];if(!active(x,z))continue;affected=true;road.stations++;
 for(const offset of [-r.width*.5-COUNTY_ROAD_SUPPORT_MARGIN,-r.width*.5,-r.width*.25,0,r.width*.25,r.width*.5,r.width*.5+COUNTY_ROAD_SUPPORT_MARGIN]){
  const px=x+data.points[k+5]*offset,pz=z-data.points[k+4]*offset,delta=after.terrainAt(px,pz)-before.terrainAt(px,pz);road.bedSamples++;road.maxDelta=Math.max(road.maxDelta,Math.abs(delta));check(delta===0,'support-bed-changed',{id:r.id,i,x:px,z:pz,delta});
 }
 if(i%32===0&&i<r.start+r.count-1&&!(data.points[k+6]&4))for(const fraction of [-.8,0,.8]){
  const px=x+data.points[k+5]*r.width*.5*fraction,pz=z-data.points[k+4]*r.width*.5*fraction,q=after.candidates(px,pz).find(p=>p.edge===r.id),a=wb.groundHeightAt(px,pz),b=wa.groundHeightAt(px,pz);road.laneSamples++;check(a===b,'lane-ground-changed',{id:r.id,x:px,z:pz,delta:b-a});if(q){const intrusion=b-q.surfaceY;road.maxPenetration=Math.max(road.maxPenetration,intrusion);check(intrusion<.04,'ground-through-lane',{id:r.id,x:px,z:pz,intrusion});}
 }
 if((data.points[k+6]&32)&&i<r.start+r.count-1){for(const c of after.cellsNear(x,z,1,false,{profiled:false})){if(c.id!==`county:${i}`)continue;road.apronCells++;for(const p of c.points){const delta=after.terrainAt(p[0],p[2])-before.terrainAt(p[0],p[2]);road.apronSamples++;check(delta===0,'apron-changed',{id:c.id,point:p,delta});}}}
 }if(affected)road.roads++;}
report.roads=road;save();console.log('roads',JSON.stringify(road));
const lots={count:0,points:0,maxHeightDelta:0,contactTolerance:.05};
for(const l of manifest.districtLots){if(!active(l.x,l.z))continue;lots.count++;const c=Math.cos(l.angle),s=Math.sin(l.angle);for(const u of [-l.width*.5,0,l.width*.5])for(const v of [-l.depth*.5,0,l.depth*.5]){const x=l.x+c*u+s*v,z=l.z-s*u+c*v,a=wb.groundHeightAt(x,z),b=wa.groundHeightAt(x,z),delta=b-a;lots.points++;lots.maxHeightDelta=Math.max(lots.maxHeightDelta,Math.abs(delta));check(Math.abs(delta)<=lots.contactTolerance,'parcel-contact-tolerance',{id:l.id,x,z,delta});}}
report.parcels=lots;save();console.log('parcels',JSON.stringify(lots));

// Compare real terrain lattice locations from all other camera domains. All
// vertices that could touch Ash Basin are checked; the rest are sampled on
// every fourth row/column. Frustum and existing inner cutouts are respected.
const views=[],seen=new Set(),captureDir=`${dir}/captures/final5-matched`;
for(const file of fs.readdirSync(captureDir).filter(f=>/^capture-.*\.json$/.test(f)))for(const shot of JSON.parse(fs.readFileSync(`${captureDir}/${file}`)).shots){
 if(seen.has(shot.id)||shot.id.startsWith('08-'))continue;seen.add(shot.id);const pose=shot.replay.camera,cam=new THREE.PerspectiveCamera();cam.position.fromArray(pose.position);cam.quaternion.fromArray(pose.quaternion);cam.projectionMatrix.fromArray(pose.projection);cam.updateMatrixWorld(true);const [vx,,vz]=shot.replay.vehicle.position,cx=Math.round(vx/64),cz=Math.round(vz/64),fx=Math.floor(cx/4)*256,fz=Math.floor(cz/4)*256;
 const levels=[{name:'near',size:576,segments:144,ox:cx*64,oz:cz*64,drop:0},{name:'local far',size:2048,segments:128,ox:fx,oz:fz,drop:.04},{name:'foothills',size:8192,segments:256,snap:1024,drop:2},{name:'middle',size:24576,segments:192,snap:4096,drop:6},{name:'far',size:65536,segments:256,snap:4096,drop:12}].map(l=>({...l,ox:l.ox??Math.round(vx/l.snap)*l.snap,oz:l.oz??Math.round(vz/l.snap)*l.snap}));
 const result={id:shot.id,checkedVertices:0,visibleVertices:0,changedVertices:0,visibleChanged:0,maxDelta:0,examples:[]};
 for(let li=0;li<levels.length;li++){const l=levels[li],inner=levels[li-1];for(let row=0;row<=l.segments;row++)for(let col=0;col<=l.segments;col++){
  const x=l.ox-l.size/2+col*l.size/l.segments,z=l.oz-l.size/2+row*l.size/l.segments;if(inner&&Math.abs(x-inner.ox)<inner.size/2-16&&Math.abs(z-inner.oz)<inner.size/2-16)continue;
  if(!active(x,z)&&(row%4!==0||col%4!==0))continue;
  const a=wb.heightAt(x,z),b=wa.heightAt(x,z),delta=b-a;result.checkedVertices++;const p=new THREE.Vector3(x,a-l.drop,z).project(cam),q=new THREE.Vector3(x,b-l.drop,z).project(cam),visible=[p,q].some(p=>Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&p.z>=-1&&p.z<=1);if(visible)result.visibleVertices++;
  if(delta!==0){result.changedVertices++;result.maxDelta=Math.max(result.maxDelta,Math.abs(delta));if(visible){result.visibleChanged++;if(result.examples.length<8)result.examples.push({level:l.name,x,z,a,b,projection:p.toArray()});}}
 }}
 check(result.visibleChanged===0,'other-view-visible-terrain-changed',result);views.push(result);console.log('view',JSON.stringify(result));
}
report.otherViews=views;save();
// The previous read-only ray hits supply fixed shelf coordinates, not locations
// chosen after seeing the new field.
const rays=JSON.parse(fs.readFileSync(`${dir}/terrain-badland-readonly-rays.json`));report.shelf=rays.views.map(v=>({name:v.name,points:v.hits.filter(h=>h.position&&h.pixel[1]<=255).map(h=>{const [x,,z]=h.position;return {pixel:h.pixel,x,z,before:wb.heightAt(x,z),after:wa.heightAt(x,z),delta:wa.heightAt(x,z)-wb.heightAt(x,z)};})}));
// Actual world query work, in the same16-vertex cooperative batch as terrain.
const positions=Array.from({length:4096},(_,i)=>[20160+i%64*16,-61248+Math.floor(i/64)*16]),quantile=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
report.cost=[];for(const [name,w] of [['before',wb],['after',wa]]){for(const p of positions.slice(0,256))w.heightAt(...p);const slices=[],cpuSlices=[],start=performance.now(),cpu=process.threadCpuUsage();for(let i=0;i<positions.length;i+=16){const s=performance.now(),c=process.threadCpuUsage();for(let j=0;j<16;j++)w.heightAt(...positions[i+j]);const delta=process.threadCpuUsage(c);cpuSlices.push((delta.user+delta.system)/1000);slices.push(performance.now()-s);}const c=process.threadCpuUsage(cpu);report.cost.push({name,queries:positions.length,batch:16,cpuMs:(c.user+c.system)/1000,wallMs:performance.now()-start,sliceCpuMs:{median:quantile(cpuSlices,.5),p95:quantile(cpuSlices,.95),max:Math.max(...cpuSlices)},sliceWallMs:{median:quantile(slices,.5),p95:quantile(slices,.95),max:Math.max(...slices)}});}
report.passed=!report.failures.length;save();console.log(JSON.stringify({passed:report.passed,failures:report.failures,cost:report.cost},null,2));assert(report.passed,'bounded badland correction preserves accepted road/scope gates');
