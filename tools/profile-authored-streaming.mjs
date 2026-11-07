import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL,fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {COUNTY} from '../src/county-config.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {World} from '../src/world.js';
import {readAtlas} from './world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {roadCells} from '../src/destination-road-network.js';

// Compare this performance-only refactor with the original factory preserved
// before editing. The fixture uses stored county plans and actual road/terrain
// queries, without starting workers or a GPU renderer.
const root=fileURLToPath(new URL('..',import.meta.url));
const folder=path.join(root,'artifacts/performance-sites');
fs.mkdirSync(folder,{recursive:true});
const baselineRef=process.env.PROFILE_BASELINE||'4f48ad3';
const sources=['authored-discovery-renderer.js','authored-discovery-scenes.js','authored-campus-details.js','campus-access-details.js','road-paving.js'];
const resolvedFiles=new Map(sources.map(name=>[name,pathToFileURL(path.join(folder,'baseline-resolved-'+name))]));
for(const name of sources){
 const snapshot=path.join(folder,`baseline-${encodeURIComponent(baselineRef)}-${name}`);
 const oldSnapshot=name==='authored-discovery-renderer.js'?path.join(folder,`baseline-${encodeURIComponent(baselineRef)}.js`):null;
 const source=fs.existsSync(snapshot)?fs.readFileSync(snapshot,'utf8'):
  oldSnapshot&&fs.existsSync(oldSnapshot)?fs.readFileSync(oldSnapshot,'utf8'):
  execFileSync('git',['show',`${baselineRef}:src/${name}`],{cwd:root,encoding:'utf8'});
 fs.writeFileSync(snapshot,source);
 const originalUrl=pathToFileURL(path.join(root,'src',name));
 const resolved=source.replace(/from\s+(['"])([^'"]+)\1/g,(_,quote,spec)=>{
  const local=spec.startsWith('.')?new URL(spec,originalUrl):null;
  return `from ${JSON.stringify(local?resolvedFiles.get(path.basename(local.pathname))?.href||local.href:import.meta.resolve(spec))}`;
 });
 fs.writeFileSync(resolvedFiles.get(name),resolved);
}
const {createAuthoredDiscoveryRenderer:baselineFactory}=await import(resolvedFiles.get('authored-discovery-renderer.js'));
const county=readAtlas();
let planCount=0;
const context=new Proxy({}, {get:(target,key)=>key in target?target[key]:(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const digest=value=>createHash('sha256').update(value??'undefined').digest('hex');
const bytes=array=>new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
function fingerprint(group){
 const hash=createHash('sha256');let meshes=0,triangles=0;
 group.traverse(o=>{
  if(!o.isMesh)return;meshes++;
  hash.update(JSON.stringify({name:o.name,matrix:o.matrix.toArray(),position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray(),count:o.isInstancedMesh?o.count:null}));
  const materials=Array.isArray(o.material)?o.material:[o.material];
  hash.update(JSON.stringify(materials.map(m=>({type:m.type,color:m.color?.getHex(),emissive:m.emissive?.getHex(),roughness:m.roughness,metalness:m.metalness,side:m.side,alphaTest:m.alphaTest,transparent:m.transparent,opacity:m.opacity,vertexColors:m.vertexColors}))));
  if(o.geometry.index)hash.update(bytes(o.geometry.index.array));
  for(const [key,a]of Object.entries(o.geometry.attributes).sort(([a],[b])=>a.localeCompare(b))){
   hash.update(JSON.stringify([key,a.itemSize,a.normalized]));hash.update(bytes(a.isInterleavedBufferAttribute?a.data.array:a.array));
  }
  if(o.isInstancedMesh){hash.update(bytes(o.instanceMatrix.array));if(o.instanceColor)hash.update(bytes(o.instanceColor.array));}
  triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
 });
 return{meshes,triangles,geometry:hash.digest('hex'),colliders:digest(JSON.stringify(group.userData.authoredColliders)),plants:digest(JSON.stringify(group.userData.authoredPlants)),lights:digest(JSON.stringify([group.userData.practicalLights,group.userData.lightSources]))};
}
function capture(factory,incremental){
 const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
 const world=Object.assign(Object.create(World.prototype),{seed:county.manifest.seedNumber,county,route:createCountyRoute(county),size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
 const plans=world.authored().all();planCount=plans.length;
 // Native startup warms every authored road before driving. Keep that separate
 // from destination mesh preparation instead of misattributing paving work.
 for(const plan of plans)roadCells(plan);
 const renderer=factory(world),result={sites:{},boards:{},steps:[],planning:[],siteSlices:[]};
 try{
  for(const plan of plans){
   if(!incremental){const t=performance.now();renderer.collidersFor(plan);result.planning.push({id:plan.id,mode:'cold synchronous baseline',ms:performance.now()-t});}
   let group;
   if(incremental){const task=renderer.buildSteps(plan);let step,maxMs=0,count=0;do{const t=performance.now();step=task.next();const ms=performance.now()-t;result.steps.push(ms);maxMs=Math.max(maxMs,ms);count++;}while(!step.done);result.siteSlices.push({id:plan.id,count,maxMs});group=step.value;}
   else group=renderer.build(plan);
   if(incremental){const t=performance.now();renderer.collidersFor(plan);result.planning.push({id:plan.id,mode:'cache lookup after incremental preparation',ms:performance.now()-t});}
   result.sites[plan.id]=fingerprint(group);
   const clue={siteId:plan.id,id:plan.id+':billboard',kind:plan.kind,x:-200,y:3,z:-1500,angle:0,footHeights:[-.65,.75]};
   result.boards[plan.id]=fingerprint(renderer.buildBillboard(clue));
  }
  result.resources=renderer.state;
 }finally{renderer.dispose();texture.dispose();}
 return result;
}
const before=capture(baselineFactory,false),after=capture(createAuthoredDiscoveryRenderer,true);
const same=JSON.stringify(before.sites)===JSON.stringify(after.sites)&&JSON.stringify(before.boards)===JSON.stringify(after.boards);
const samples=after.steps.toSorted((a,b)=>a-b);
const output={passed:same,scope:'Exact stored-plan geometry, instance matrices, material properties, colliders, plants and lights; Node CPU slice diagnostics, no GPU/FPS claim',before,after,
 incrementalSlices:{count:samples.length,medianMs:samples[Math.floor(samples.length*.5)],p95Ms:samples[Math.floor(samples.length*.95)],p99Ms:samples[Math.floor(samples.length*.99)],maxMs:samples.at(-1)}};
fs.writeFileSync(path.join(folder,'equivalence.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({passed:same,sites:planCount,boards:planCount,slices:output.incrementalSlices,candidatePlanning:after.planning,siteSlices:after.siteSlices,baselineResources:before.resources,candidateResources:after.resources},null,2));
if(!same){for(const kind of ['sites','boards'])for(const id of Object.keys(before[kind]))if(JSON.stringify(before[kind][id])!==JSON.stringify(after[kind][id]))console.error('Different',kind,id,before[kind][id],after[kind][id]);process.exitCode=1;}
