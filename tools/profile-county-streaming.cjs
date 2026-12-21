// Real release atlas, World, assets and tree workers; optional Jolt controls, no renderer.
// CPU streaming/publication proxy only. These numbers are not gameplay FPS.
// PROFILE_MOBILE=1 matches the conservative phone tier. PROFILE_SHARED_ATLAS=1
// keeps the common county delivery for matched generator-only comparisons.
// PROFILE_PACE_HZ=60 keeps the same path/update count on absolute 60 Hz deadlines.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {pathToFileURL:toURL}=require('node:url');
let playwright;
for(const location of [process.env.PLAYWRIGHT_MODULE,'playwright','/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'].filter(Boolean)){
  try{playwright=require(location);break;}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}
}
if(!playwright)throw Error('Playwright is required');
const project=path.resolve(process.env.PROFILE_PROJECT||process.cwd());
const label=process.argv[2]||'baseline';
const candidateAtlas=require('./profile-atlas.cjs')(process.env.PROFILE_ATLAS_ROOT);
if(!/^[a-z0-9-]+$/.test(label))throw Error('Use a simple profile label');
const output=path.resolve(process.env.PROFILE_OUTPUT||`artifacts/performance/county-streaming-${label}`);
const cpuTrace=process.env.PROFILE_CPU_TRACE==='1';
const startupTrace=process.env.PROFILE_STARTUP_TRACE==='1';
const scenario=process.env.PROFILE_SCENARIO||'cold-site';
if(!['cold-site','opening','town','village','drive-start'].includes(scenario))throw Error('PROFILE_SCENARIO must be cold-site, opening, village, town or drive-start');
const options={mobile:process.env.PROFILE_MOBILE==='1',sharedAtlas:process.env.PROFILE_SHARED_ATLAS==='1',physics:process.env.PROFILE_PHYSICS==='1',reverse:process.env.PROFILE_REVERSE==='1',targetSpeed:20,framePressureMs:Number(process.env.PROFILE_FRAME_PRESSURE_MS||0),scenario,siteId:process.env.PROFILE_SITE||'north_observatory',roadParent:process.env.PROFILE_ROAD_PARENT||null,step:Number(process.env.PROFILE_STEP||.5),distance:Number(process.env.PROFILE_DISTANCE||700),yieldEvery:Number(process.env.PROFILE_YIELD_EVERY||4),drainUpdates:Number(process.env.PROFILE_DRAIN_UPDATES||600),paceHz:Number(process.env.PROFILE_PACE_HZ||0),phaseTimings:process.env.PROFILE_PHASE_TIMINGS!=='0'};
if(!Number.isFinite(options.framePressureMs)||options.framePressureMs<0||options.framePressureMs>100||!Number.isFinite(options.step)||options.step<.25||options.step>2||!Number.isFinite(options.distance)||options.distance<100||options.distance>6000||!Number.isInteger(options.yieldEvery)||options.yieldEvery<1||options.yieldEvery>16||!Number.isInteger(options.drainUpdates)||options.drainUpdates<0||options.drainUpdates>8000||!Number.isFinite(options.paceHz)||options.paceHz<0||options.paceHz>240||options.paceHz>0&&options.paceHz<1)throw Error('Profile options outside bounded ranges');
options.sceneTier=process.env.PROFILE_SCENE_TIER===undefined?null:Number(process.env.PROFILE_SCENE_TIER);
if(options.sceneTier!==null&&(!Number.isInteger(options.sceneTier)||options.sceneTier<0||options.sceneTier>3))throw Error('Invalid test scene tier');
options.startId=process.env.PROFILE_START_ID||null;
options.startIndex=process.env.PROFILE_START_INDEX?Number(process.env.PROFILE_START_INDEX):null;
if(options.startIndex!==null&&(!Number.isInteger(options.startIndex)||options.startIndex<1))throw Error('Start index must be a positive integer');
fs.mkdirSync(output,{recursive:true});
function digest(){const hash=crypto.createHash('sha256');function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.isFile()){hash.update(path.relative(project,f));hash.update(fs.readFileSync(f));}}}walk(path.join(project,'src'));return hash.digest('hex');}
const report={label,project,candidateAtlas:candidateAtlas.provenance,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:project,encoding:'utf8'}).trim(),sourceSha256:digest(),harnessSha256:crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),scenario:options,cpuTraceRequested:cpuTrace,startupTraceRequested:startupTrace,startupStages:[],kind:'CPU-only fixed-position county streaming proxy; real World/assets/workers, no renderer, no physics, no GPU/FPS claim',instrumentation:'Inclusive method/generator-slice CPU timings; overlapping phases must not be added. Per-update telemetry sampling and pacing waits are outside measured update time. Cooperative budgets/worker scheduling may complete different work. Optional CPU tracing adds profiler overhead and is a separate diagnostic.',passedMeaning:'Measurement execution, stable source, no errors and resident cap; coverage and work completion are reported independently.',errors:[],assetErrors:[],passed:false};
if(!options.phaseTimings)report.instrumentation='Only the whole World.update is timed; no method/generator wrappers. Telemetry sampling and pacing waits remain outside measured update time. Cooperative work can differ; compare completed work and coverage. No GPU/FPS claim.';
const save=()=>fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');save();
if(options.physics)report.kind='Continuous Jolt controls with real World/assets/workers and native camera transforms; no scene rendering or hardware FPS claim';
if(options.framePressureMs)report.framePressure='Scripted RAF interval fed to the production adaptive budget; not a measured GPU interval.';
const fixture=String.raw`
import * as THREE from 'three';
import {World} from '/src/world.js';
import {SCENE_TIERS,PHONE_TIERS} from '/src/performance-policy.js';
import {createPhysics} from '/src/physics.js';
import {createDrivingCameras} from '/src/cameras.js';
import {createRouteDriver} from '/tools/world/route-driver.js';
import {loadCountyAtlas} from '/src/county-atlas.js';
import {COUNTY} from '/src/county-config.js';
import {avenueTrees,CT_LIMITS} from '/src/crosstown-street.js';
import {sampleJourney} from '/src/authored-journeys.js';
import {sitePoint,localPoint} from '/src/authored-sites.js';
import {warmAuthoredRoads} from '/src/authored-road-surfaces.js';
import {chunkWindow} from '/src/streaming.js';
const opt=OPTIONS;
const probe=window.__countyProfile={stage:'atlas',ready:false,error:null};
const setStage=stage=>{probe.stage=stage;const mark={stage,ms:performance.now()};(probe.stages||=[]).push(mark);console.log('COUNTY_PROFILE_STAGE_TIMING',JSON.stringify(mark));};
setStage('atlas');
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const stats=values=>{const a=values.slice().sort((x,y)=>x-y),at=q=>a.length?a[Math.min(a.length-1,Math.floor(a.length*q))]:null;return {count:a.length,totalMs:a.reduce((n,v)=>n+v,0),p50Ms:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:a.at(-1)??null,over16Ms:a.filter(v=>v>16.67).length,over50Ms:a.filter(v=>v>50).length};};
try{
 const mobile=opt.mobile;
 const started=performance.now(),county=await loadCountyAtlas(fetch,undefined,{mobile:mobile&&!opt.sharedAtlas});setStage('world-assets');
 const textureLoader=mobile?(await import('/src/render/phone-textures.js')).createPhoneTextureDelivery(undefined,true):undefined;
 const world=new World(new THREE.Scene(),COUNTY.seed,{county,mobile,textureLoader});probe.world=world;
 if(mobile)world.vegetation.setDetailRange(PHONE_TIERS[1].trees);
 else if(opt.sceneTier!==null)world.vegetation.setDetailRange(SCENE_TIERS[opt.sceneTier].trees);
 await world.ready;const readyTemplates=world.authoredRenderer.state;setStage('road-indices');await warmAuthoredRoads(world);setStage('path-selection');
 const weather={gloomy:true,elapsed:0,seasonIndex:0,seasonPhase:0,snowBlend:0,daylight:.35,wetness:.78,weatherAmount:.2,wind:.12,mist:.58,cloudCover:.9,mood:.72,warmth:0};world.updateWeather(weather);
 let plan=null,path=[],startDistance=null,town=null;
 const boundsDistance=(p,v)=>{const q=localPoint(p,v.x,v.z);return Math.hypot(Math.max(0,Math.abs(q.x)-p.width/2),Math.max(0,Math.abs(q.z)-p.depth/2));};
 if(opt.scenario==='town'||opt.scenario==='village'){
  const district=opt.scenario==='village'?'alder-village':'mere-city';
  const lots=county.manifest.districtLots.filter(l=>l.countyDistrict===district&&county.roads.get(l.countyRoad)?.urban),buckets=new Map();
  for(const lot of lots){const key=Math.floor(lot.x/180)+','+Math.floor(lot.z/180);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(lot);}
  let court=null,density=-1;
  for(const lot of lots){const cx=Math.floor(lot.x/180),cz=Math.floor(lot.z/180);let count=0;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(const q of buckets.get((cx+dx)+','+(cz+dz))||[])if(Math.hypot(q.x-lot.x,q.z-lot.z)<180)count++;
   if(count>density||count===density&&String(lot.id)<String(court.id)){court=lot;density=count;}}
  const receiving=court&&county.roads.get(court.countyRoad),parent=opt.roadParent||receiving?.parent;
  if(!parent)throw Error('Town scenario needs an actual released dense-city road parent');
  const roads=county.manifest.roads.filter(r=>r.urban&&r.parent===parent);
  if(!roads.length)throw Error('Released town road is missing: '+parent);
  const min=[Infinity,Infinity],max=[-Infinity,-Infinity];for(const r of roads)for(let i=r.start;i<r.start+r.count;i++)for(const [n,k]of [[0,0],[1,2]]){const value=county.points[i*8+k];min[n]=Math.min(min[n],value);max[n]=Math.max(max[n],value);}
  const axis=max[0]-min[0]>=max[1]-min[1]?'x':'z',offset=axis==='x'?0:2,raw=[];
  for(const r of roads.sort((a,b)=>Math.min(county.points[a.start*8+offset],county.points[(a.start+a.count-1)*8+offset])-Math.min(county.points[b.start*8+offset],county.points[(b.start+b.count-1)*8+offset]))){
   const part=[];for(let i=r.start;i<r.start+r.count;i++){const k=i*8;part.push({x:county.points[k],y:county.points[k+1],z:county.points[k+2],id:r.id});}
   if(part[0][axis]>part.at(-1)[axis])part.reverse();
   for(const p of part)if(!raw.length||Math.hypot(p.x-raw.at(-1).x,p.z-raw.at(-1).z)>.05)raw.push(p);
  }
  let station=0,center=0,best=Infinity;for(let i=0;i<raw.length;i++){if(i)station+=Math.hypot(raw[i].x-raw[i-1].x,raw[i].z-raw[i-1].z);raw[i].s=station;const d=Math.hypot(raw[i].x-court.x,raw[i].z-court.z);if(d<best){best=d;center=station;}}
  const margin=opt.physics?8:0,start=Math.max(margin,Math.min(station-margin-opt.distance,center-opt.distance/2)),end=Math.min(station-margin,start+opt.distance);
  if(end-start<100)throw Error('Released town street is too short');
  let i=1;for(let s=start;s<=end;s+=opt.step){while(i<raw.length-1&&raw[i].s<s)i++;const a=raw[i-1],b=raw[i],t=Math.max(0,Math.min(1,(s-a.s)/(b.s-a.s||1))),dx=b.x-a.x,dz=b.z-a.z,run=Math.hypot(dx,dz)||1;
   const p={x:a.x+dx*t+dz/run*1.8,y:a.y+(b.y-a.y)*t+1.2,z:a.z+dz*t-dx/run*1.8,s,id:a.id};
   const support=county.nearest(p.x,p.z,{radius:24});if(!support||support.distance>support.width/2+.1)throw Error('Town sweep leaves real released pavement at '+s);path.push(p);
  }
  town={district,targetSpeed:Math.min(opt.targetSpeed,...roads.map(r=>r.speed||opt.targetSpeed)),anchorParcel:court.id,roadParent:parent,roadIds:[...new Set(path.map(p=>p.id))],nearbyParcels:density,anchor:{x:court.x,z:court.z}};
 }else if(opt.scenario==='drive-start'&&opt.startId==='meridian'){
  plan=world.authored().plan('north_observatory');
  const edge=plan.journey.edges.find(e=>e.id==='main');
  const length=Math.min(2140,opt.distance),offset=edge.length-2140;
  // Match the lane and the exact starting station of the public scenic link.
  const count=Math.ceil(length/opt.step);
  for(let i=0;i<=count;i++){
   const s=length*i/count,q=sampleJourney(plan,'main',(offset+s)/edge.length);
   const w=sitePoint(plan,q.x+q.tz*1.52,q.z-q.tx*1.52);
   path.push({...w,y:q.y+1.2,s});
  }
  startDistance=boundsDistance(plan,path[0]);
 }else if(opt.scenario==='drive-start'&&opt.startId==='coastal-departure'){
  // Same road and direction as the shipping touch replay. Interpolate by
  // chainage so a half-metre step really is half a metre, even in a bend.
  const road=county.roads.get('coast-feeder-88'),p=county.points;
  let distance=0,station=0;
  for(let n=776;n>0&&station<=opt.distance;n--){
   const a=(road.start+n)*8,b=a-8,dx=p[b]-p[a],dz=p[b+2]-p[a+2],len=Math.hypot(dx,dz);
   if(!len)continue;
   for(;station<distance+len&&station<=opt.distance;station+=opt.step){
    const t=(station-distance)/len;
    path.push({x:p[a]+t*dx,y:p[a+1]+t*(p[b+1]-p[a+1])+1.2,z:p[a+2]+t*dz,s:station});
   }
   distance+=len;
  }
 }else if(opt.scenario==='drive-start'&&opt.startId==='crosstown'){
  const {avenueAt}=await import('/src/crosstown.js');
  const d=opt.reverse?-1:1;
  for(let s=0;s<=Math.min(1000,opt.distance);s+=opt.step){
   const a=avenueAt(county,s);
   path.push({x:a.x+a.tz*d*1.925,y:a.y+1.2,z:a.z-a.tx*d*1.925,s});
  }
  town={targetSpeed:60/3.6,district:'mere-city',roadParent:'mere-city:east:8'};
 }else if(opt.scenario==='drive-start'){
  const {DRIVE_STARTS,driveStartPose}=await import('/src/drive-starts.js');
  const selected=DRIVE_STARTS.find(s=>s.id===opt.startId),start=selected&&{...selected,...(opt.startIndex===null?{}:{index:opt.startIndex})},pose=start&&driveStartPose(county,start);
  if(!pose)throw Error('Unknown or unsafe drive start: '+opt.startId);
  const road=county.roads.get(start.road);let length=0,previous;
  for(let j=start.index;j<road.count-1&&length<=opt.distance;j++){
   const k=(road.start+j)*8,p=county.points,dx=p[k+8]-p[k],dz=p[k+10]-p[k+2],run=Math.hypot(dx,dz),lane=Math.min(1.8,road.width*.25);
   const q={x:p[k]+dz/run*lane,y:p[k+1]+1.2,z:p[k+2]-dx/run*lane};
   if(previous)length+=Math.hypot(q.x-previous.x,q.z-previous.z);q.s=length;path.push(q);previous=q;
  }
 }else if(opt.scenario==='cold-site'){
  plan=world.authored().plan(opt.siteId);if(!plan)throw Error('Unknown authored site');
  const edge=plan.journey.edges.find(e=>e.id==='main');let startS=0;
  for(const q of edge.points){const v=sitePoint(plan,q.x,q.z);if(boundsDistance(plan,v)>=550)startS=q.s;}
  for(let s=startS;s<edge.length;s+=opt.step){const q=sampleJourney(plan,'main',s/edge.length),v=sitePoint(plan,q.x,q.z);path.push({...v,y:q.y+1.2,s});}
  const q=sampleJourney(plan,'main',1);path.push({...sitePoint(plan,q.x,q.z),y:q.y+1.2,s:edge.length});
  startDistance=boundsDistance(plan,path[0]);if(startDistance<500)throw Error('Cold approach begins too close to target');
 }else{
  const branch=world.branchAt(180),z0=branch?branch.end+160:180;
  for(let distance=0;distance<=opt.distance;distance+=opt.step){const z=z0-distance;path.push({x:world.roadCenter(z)-1.8,y:world.roadHeight(z)+1.2,z,s:distance});}
 }
 if(opt.reverse)path.reverse();
 if(path.length<2||path.length>8000)throw Error('Path outside bounded update count');
 if(opt.paceHz&&(path.length-1)*1000/opt.paceHz>120000)throw Error('Paced route exceeds the bounded 120 second nominal duration');
 const position=new THREE.Vector3(path[0].x,path[0].y,path[0].z);setStage('initial-preload');world.preload(position,!opt.mobile&&opt.scenario==='drive-start'?{initialDistance:220}:undefined);setStage('initial-tree-workers');await world.vegetation.settled();await world.scannedProps.prepare(position);
 if(plan&&!opt.reverse&&world.authoredSiteInstances?.has(plan.id))throw Error('Target was already resident before cold sweep');
 let physics=null,driver=null,cameras=null,car=null,camera=null,initialCollision=null;
 if(opt.physics){
  setStage('vehicle');const config=await fetch('/assets/uploaded-car-surfaces.json').then(r=>r.json()).then(v=>v.vehicleConfig);
  physics=await createPhysics(world,path[0].x,path[0].z,config,{deferRecovery:true});
  const yaw=Math.atan2(-(path[1].x-path[0].x),-(path[1].z-path[0].z));
  physics.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
  for(let i=0;i<120;i++)physics.step(1/60,new Set());
  initialCollision={...physics.collisionStreaming};physics.collisionStreaming.maxSliceMs=0;
  driver=createRouteDriver(physics,config,path,town?.targetSpeed||opt.targetSpeed);
  camera=new THREE.PerspectiveCamera();car=new THREE.Group();cameras=createDrivingCameras(camera,world,{setViewMode(){}});
 }
 probe.startupMs=performance.now()-started;probe.ready=true;setStage('ready');
 const phases={},restores=[];let active=false,perFrame={};
 const record=(name,ms)=>{if(!active)return;(phases[name]||=[]).push(ms);perFrame[name]=(perFrame[name]||0)+ms;};
 const wrap=(object,method,name)=>{if(!opt.phaseTimings||!object||typeof object[method]!=='function')return;const original=object[method];object[method]=function(...args){const t=performance.now();try{return original.apply(this,args);}finally{record(name,performance.now()-t);}};restores.push(()=>object[method]=original);};
 const wrapGenerator=(method,object=world,name=method+'.next')=>{if(!opt.phaseTimings)return;const original=object?.[method];if(typeof original!=='function')return;object[method]=function(...args){const g=original.apply(this,args);return {[Symbol.iterator](){return this;},next(...a){const t=performance.now();try{return g.next(...a);}finally{record(name,performance.now()-t);}},return(...a){return g.return?.(...a)||{done:true};},throw(...a){return g.throw(...a);}};};restores.push(()=>object[method]=original);};
 for(const method of ['updateAuthoredSites','treesAt','buildingLotsNear','createLakeBridge','createBranchRoad','createLiminalRoadside','release'])wrap(world,method,'world.'+method);
 for(const [name,object,methods]of [
  ['vegetation',world.vegetation,['setTrees','update','flushUploads']],['treeBatches',world.vegetation.batches,['add','remove']],
  ['understory',world.undergrowth,['populate','populateGarden','update']],['surfaceDetails',world.surfaceDetails,['populate','update']],
  ['countySilhouettes',world.countySilhouettes,['update']],['forestImpostors',world.forestImpostors,['update']],['backdrop',world.backdrop,['update']],
  ['discoverySilhouettes',world.discoverySilhouettes,['update']],['scannedProps',world.scannedProps,['update']],['authoredRenderer',world.authoredRenderer,['build']],
  ['discoveryRenderer',world.discoveryRenderer,['populate']],
 ])for(const method of methods)wrap(object,method,name+'.'+method);
 for(const method of ['buildChunk','buildTerrainGeometry','buildRibbon','buildBuildings','buildDistant','buildRoad','buildHighwayProfile','buildTreePlacements'])wrapGenerator(method);
 wrapGenerator('build',world.buildingKit,'buildingKit.build.next');
 wrapGenerator('buildSteps',world.authoredRenderer,'authoredRenderer.buildSteps.next');
 wrapGenerator('buildGarden',world.undergrowth,'understory.buildGarden.next');
 wrapGenerator('build',world.undergrowth,'understory.build.next');
 wrapGenerator('build',world.surfaceDetails,'surfaceDetails.build.next');
 const preparation=()=>{const p=world.authoredSitePreparation;return p?{id:p.plan.id,ready:!!p.ready,hasInstance:!!p.instance,distanceToBoundsM:boundsDistance(p.plan,position)}:null;};
 const targetState=()=>plan?{id:plan.id,distanceToBoundsM:boundsDistance(plan,position),resident:!!world.authoredSiteInstances?.has(plan.id),preparation:preparation()}:null;
 const counters=()=>({resident:world.chunks.size,pendingChunks:world.pendingChunks.length-world.streamCursor+(world.chunkJob?1:0),revision:world.streamRevision,treeJobs:world.vegetation.pending.size,workerJobs:world.vegetation.generator.jobs.size,workerQueue:world.vegetation.generator.queue.length,uploadsQueued:world.vegetation.uploads.length,uploadsCompleted:world.vegetation.uploadStats.completed,uploadsDiscarded:world.vegetation.uploadStats.discarded,treeRecords:world.vegetation.records.size,poolVersion:world.vegetation.poolVersion,authoredSites:world.authoredSiteInstances?.size||0});
 // Compare independently planned roadside roots to the actual resident
 // meshes and backup atlas. Sample after timing, without issuing a draw.
 const street=[],forward=new THREE.Vector3(),seen=new Set(),native=new Set();
 const treeCoverage={samples:0,roots:0,missing:0,proxyOnly:0,lostNative:0,mediumRescues:0};
 if(camera&&opt.startId==='crosstown'){
  for(let x=Math.round(CT_LIMITS.west/64)*64;x<=CT_LIMITS.east;x+=64)
   for(let z=Math.round(CT_LIMITS.north/64)*64;z<=CT_LIMITS.south;z+=64)
    street.push(...avenueTrees(county,x,z));
 }
 if(opt.startId==='meridian'&&plan){
  const {headlandTrees}=await import('/src/headland-woods.js');
  // Enumerate planned trees independently of the renderer’s tile membership.
  const cx=Math.round(plan.x/64),cz=Math.round(plan.z/64);
  for(let z=cz-14;z<=cz+14;z++)for(let x=cx-13;x<=cx+13;x++){
   for(const stem of headlandTrees(world,x,z))if(stem)street.push(stem);
  }
 }
 const sampleTrees=(step)=>{
  const eye=camera?.position||position;
  if(camera)camera.getWorldDirection(forward);
  else{
   const next=path[Math.min(path.length-1,step+1)],prev=path[Math.max(0,step-1)];
   forward.set(next.x-prev.x,0,next.z-prev.z).normalize();
  }
  const v=world.vegetation;
  for(const t of street){
   const x=t.wx-eye.x,z=t.wz-eye.z,d=Math.hypot(x,z);
   if(d>110||x*forward.x+z*forward.z<d*.6){if(opt.startId==='meridian')native.delete(t.id);continue;}
   const r=v.records.get(t.id);
   treeCoverage.samples++;seen.add(t.id);
   const full=r?.full?.visible&&r.fullBark?.visible&&d<v.highEnd;
   const far=r?.far?.visible&&r.farBark?.visible&&d<v.fadeEnd&&(d>v.highStart||r.far.fullBorn===1e9);
   if(full||far){
    native.add(t.id);
    if(!full&&far&&d<=v.highStart)treeCoverage.mediumRescues++;
   }else{
    if(!world.forestImpostors.hasCoverage(t.id))treeCoverage.missing++;
    else treeCoverage.proxyOnly++;
    if(native.delete(t.id))treeCoverage.lostNative++;
   }
  }
  treeCoverage.roots=seen.size;
 };
 const cameraChecks=[],roadChecks=[];let roadMissingUpdates=0,carMissingUpdates=0;
 const initial=counters(),initialVegetation=world.vegetation.state,known=new Map(world.chunks),knownSites=new Set(world.authoredSiteInstances?.keys()),publications=[],sitePublications=[],coverage=[],frames=[],spikes=[],maxima={},preparationTransitions=[],readinessCheckpoints=[];
 let lastPreparationKey='',admissionCheckpoint=null,lateTargetUpdates=0,lateTargetDrainUpdates=0;
 const sampleCoverage=(step)=>{const missing=chunkWindow(position,{size:world.size,radius:world.radius}).wanted.filter(c=>Math.hypot(Math.max(0,Math.abs(c.x*64-position.x)-32),Math.max(0,Math.abs(c.z*64-position.z)-32))<128&&!world.chunks.has(c.key)).map(c=>c.key);coverage.push({step,position:position.toArray(),missing});readinessCheckpoints.push({step,preparation:preparation(),target:targetState()});};
 const sampleEvents=(step,draining=false)=>{
  for(const [key,chunk]of world.chunks){if(known.get(key)===chunk)continue;known.set(key,chunk);const d=chunk.group.userData,near=Math.hypot(Math.max(0,Math.abs(chunk.group.position.x-position.x)-32),Math.max(0,Math.abs(chunk.group.position.z-position.z)-32));publications.push({step,key,nearestDistanceM:near,trees:d.trees?.length||0,buildings:d.buildings?.length||0});}
  for(const key of known.keys())if(!world.chunks.has(key))known.delete(key);
  for(const [id,instance]of world.authoredSiteInstances||[]){if(knownSites.has(id))continue;knownSites.add(id);sitePublications.push({step,id,distanceToBoundsM:boundsDistance(instance.plan,position)});}
  const p=preparation(),target=targetState(),key=JSON.stringify([p?.id||null,p?.ready||false,target?.resident||false]);
  if(key!==lastPreparationKey){preparationTransitions.push({step,preparation:p,target});lastPreparationKey=key;}
  if(target&&target.distanceToBoundsM<=250){if(!admissionCheckpoint)admissionCheckpoint={step,...target};if(!target.resident){if(draining)lateTargetDrainUpdates++;else lateTargetUpdates++;}}
 };
 probe.run=async()=>{
  probe.stage='sweep';const wallStart=performance.now(),period=opt.paceHz?1000/opt.paceHz:0,lateness=[];let pacingWaits=0,pacingSleepCalls=0,workerYields=0;active=true;sampleCoverage(0);
  const updateLimit=opt.physics?Math.ceil(opt.distance/opt.targetSpeed*60*2+2400):path.length;
  for(let i=0;i<updateLimit;i++){
   const scheduledStartMs=period?i*period:null;
   if(period){let remaining=wallStart+scheduledStartMs-performance.now();if(remaining>0)pacingWaits++;while(remaining>0){pacingSleepCalls++;await delay(remaining);remaining=wallStart+scheduledStartMs-performance.now();}}
   const scheduleLatenessMs=period?Math.max(0,performance.now()-wallStart-scheduledStartMs):null;if(period)lateness.push(scheduleLatenessMs);
   let p;
   if(driver){
    driver.step();if(driver.state.completed)break;
    p={...physics.body.translation(),s:driver.state.progress};position.set(p.x,p.y,p.z);
    car.quaternion.copy(physics.body.rotation());
    if(i%600===0)cameras.setMode(cameras.mode==='cockpit'?'third-person':'cockpit');
    cameras.update(1/60,car,position,0,cameras.mode==='cockpit'?-.12:-.08);
    if(!camera.position.toArray().every(Number.isFinite))throw Error('Nonfinite driving camera');
    if(i%600===60)cameraChecks.push({step:i,...cameras.state});
   }else{p=path[i];position.set(p.x,p.y,p.z);}
   perFrame={};const t=performance.now();world.update(position,{viewer:camera?.position||position,orientation:car?.quaternion});const ms=performance.now()-t,c=counters();
   if(opt.framePressureMs)world.streamWorkBudget.observeFrame({cpuMs:ms,frameMs:opt.framePressureMs});
   const cx=Math.floor((position.x+32)/64),cz=Math.floor((position.z+32)/64);
   if(!world.chunks.has(cx+','+cz))carMissingUpdates++;
   if(i%60===0||!world.chunks.has(cx+','+cz)){
    const materials=new Set([world.roadMaterial,world.branchMaterial,...Object.values(world.pavements||{})]),meshes=[];
    for(const chunk of world.chunks.values())if(Math.hypot(chunk.group.position.x-position.x,chunk.group.position.z-position.z)<128){chunk.group.updateMatrixWorld(true);chunk.group.traverse(o=>{if(o.isMesh&&materials.has(o.material))meshes.push(o);});}
    const ray=new THREE.Raycaster(new THREE.Vector3(position.x,position.y+5,position.z),new THREE.Vector3(0,-1,0),0,12),detailed=ray.intersectObjects(meshes,false)[0],fallback=[];
    if(!detailed){world.scene.updateMatrixWorld(true);world.scene.traverse(o=>{if(o.isMesh&&o.material?.userData.countyRoadFallback)fallback.push(o);});}
    // CPU raycasting does not execute the TSL mask: apply the exact primitive
    // owner handoff before accepting a reserve road as visible.
    const backup=ray.intersectObjects(fallback,false).find(hit=>{const owner=hit.object.geometry.attributes.proxyOwner,i=hit.face.a;return owner&&!world.chunks.has(owner.getX(i)+','+owner.getY(i));});
    const hit=detailed||backup;
    let seam;
    // A shared edge is rounded in two different tile-local Float32 frames.
    // Keep the exact miss in the trace. Distinguish it from a hole only if
    // separate road meshes meet within 10 micrometres on BOTH sides.
    if(!hit&&opt.mobile&&world.chunks.has(cx+','+cz)){
     for(const axis of ['x','z']){
      ray.ray.origin[axis]=position[axis]-.00001;
      const a=ray.intersectObjects(meshes,false)[0];
      ray.ray.origin[axis]=position[axis]+.00001;
      const b=ray.intersectObjects(meshes,false)[0];
      ray.ray.origin[axis]=position[axis];
      if(a&&b&&a.object!==b.object&&Math.abs(a.point.y-b.point.y)<.001){
       seam={axis,offset:.00001,heights:[a.point.y,b.point.y]};break;
      }
     }
    }
    if(!hit&&!seam)roadMissingUpdates++;
    roadChecks.push({step:i,station:p.s,position:position.toArray(),visibleRoad:!!hit,representation:detailed?'detail':backup?'reserve':seam?'precision-seam':null,seam,roadY:hit?.point.y??null});
   }
   frames.push({step:i,s:p.s,position:position.toArray(),ms,streamBudget:world.streamWorkBudget.state,scheduledStartMs,scheduleLatenessMs,phases:perFrame,authoredPreparation:preparation(),...c});for(const [key,value]of Object.entries(c))maxima[key]=Math.max(maxima[key]??-Infinity,value);
   if(street.length&&i%6===0)sampleTrees(i);
   if(ms>16.67)spikes.push({step:i,s:p.s,ms,phases:{...perFrame},...c});sampleEvents(i);if(i%64===0)sampleCoverage(i);
   if(world.vegetation.error)throw world.vegetation.error;
   if(i%opt.yieldEvery===0&&(!period||performance.now()>=wallStart+(i+1)*period)){workerYields++;await tick();}if(i%256===0){probe.step=i;console.log('COUNTY_PROFILE_SWEEP',i,driver?Math.round(driver.state.progress)+' / '+Math.round(driver.state.length)+' m':path.length);}
  }
  if(driver&&!driver.state.completed)throw Error('Continuous drive exceeded step limit');
  active=false;sampleCoverage(frames.length-1);const sweepWallMs=performance.now()-wallStart,sweepEnd=counters();
  probe.stage='drain';const drain=[],drainStart=performance.now();
  // The stop condition and reported result must include the same queues. A
  // finished near window alone does not prove the far reserve has caught up.
  const drainState=()=>{
   const c=counters(),p=preparation(),target=targetState();
   const remaining={chunks:c.pendingChunks,treeJobs:c.treeJobs,uploads:c.uploadsQueued,
    authored:!!p&&!p.ready,target:!!target&&target.distanceToBoundsM<=250&&!target.resident,
    farTerrain:!!world.farJob||!!world.farRequest,silhouettes:!!world.countySilhouettes.state.pending,forest:!!world.forestImpostors.state.pending};
   return {remaining,completed:Object.values(remaining).every(v=>!v)};
  };
  for(let i=0;i<opt.drainUpdates;i++){
   if(drainState().completed)break;const t=performance.now();world.update(position,{viewer:position,orientation:car?.quaternion});drain.push(performance.now()-t);sampleEvents(frames.length+i,true);await tick();
  }
  sampleCoverage(frames.length+drain.length);const end=counters(),atlas={id:county.manifest.id,version:county.manifest.version,assetRoot:COUNTY.assetRoot,roadSha256:county.manifest.sha256,roads:county.manifest.roads.length,seedNumber:county.manifest.seedNumber};
  const result={readyTemplates,driving:driver?{...driver.state,simulationSeconds:driver.state.steps/60,cameraChecks,collision:{...physics.collisionStreaming},initialCollision}:null,treeCoverage,roadChecks,roadMissingUpdates,carMissingUpdates,atlas,startupMs:probe.startupMs,path:{kind:opt.scenario,siteId:plan?.id||null,town,start:path[0],end:path.at(-1),startDistanceToSiteBoundsM:startDistance,updates:frames.length,zSweepMetres:Math.abs(path.at(-1).z-path[0].z),distanceMetres:path.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-path[i].x,p.z-path[i].z),0),workerYieldEveryUpdates:opt.yieldEvery},pacing:{enabled:!!period,hz:opt.paceHz,periodMs:period||null,nominalDurationMs:period?(frames.length-1)*period:null,actualSweepWallMs:sweepWallMs,completionDriftMs:period?sweepWallMs-(frames.length-1)*period:null,startLatenessMs:stats(lateness),overdueStarts:lateness.filter(ms=>ms>period).length,pacingWaits,pacingSleepCalls,workerYields,scope:'Absolute scheduled starts for fixed CPU-only position updates, not displayed frames or FPS; nominal duration ends at the last scheduled start and excludes its update cost.'},initial,sweepEnd,end,initialVegetation,finalVegetation:world.vegetation.state,forest:world.forestImpostors.state,proxies:world.countySilhouettes.state,maxima,worldUpdateMs:stats(frames.map(f=>f.ms)),phaseMs:Object.fromEntries(Object.entries(phases).map(([name,values])=>[name,stats(values)])),sweepWallMs,drain:{updates:drain.length,wallMs:performance.now()-drainStart,updateMs:stats(drain),...drainState()},authoredPreparation:preparation(),preparationTransitions,readinessCheckpoints,targetReadiness:{admissionCheckpoint,readyAtAdmission:admissionCheckpoint?.resident??null,lateSweepUpdates:lateTargetUpdates,lateDrainUpdates:lateTargetDrainUpdates,final:targetState()},publications,latePublications:publications.filter(p=>p.nearestDistanceM<150),sitePublications,coverage,nearCoverageMissingSamples:coverage.filter(c=>c.missing.length).length,spikes,frames};
  for(const restore of restores.reverse())restore();probe.result=result;probe.stage='complete';return result;
 };
 probe.dispose=()=>{physics?.dispose();world.dispose();};
}catch(error){probe.error=error.stack;probe.stage='error';console.error(error);}
`.replace('OPTIONS',JSON.stringify(options));
(async()=>{
 const {createServer}=await import(toURL(path.join(project,'node_modules/vite/dist/node/index.js')).href);
 const virtual='\0virtual:county-stream-profile';
 const server=await createServer({root:project,cacheDir:path.join(output,'vite-cache'),server:{host:'127.0.0.1',port:Number(process.env.PROFILE_PORT||5472),strictPort:true,hmr:false,watch:null},plugins:[candidateAtlas.plugin,{name:'county-stream-profile',resolveId(id){if(id==='virtual:county-stream-profile')return virtual;},load(id){if(id===virtual)return fixture;},configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url!=='/__county-stream-profile')return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><link rel="icon" href="data:,"><script type="module" src="/@id/__x00__virtual:county-stream-profile"></script>');});}}]});
 let browser,page,cdp,tracing=false;
 const bounded=(promise,ms,label)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' exceeded '+ms+' ms')),ms);})]).finally(()=>clearTimeout(timer));};
 try{
  await server.listen();const address=server.httpServer.address();report.url=`http://127.0.0.1:${address.port}`;
  browser=await playwright.chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
  report.browserVersion=browser.version();page=await browser.newPage({viewport:{width:960,height:600}});
  page.on('pageerror',error=>{report.errors.push(error.message);console.log('PAGE_ERROR',error.message);save();});
  page.on('console',m=>{if(m.text().startsWith('COUNTY_PROFILE'))console.log(m.text());if(m.text().startsWith('COUNTY_PROFILE_STAGE_TIMING ')){try{const mark=JSON.parse(m.text().slice('COUNTY_PROFILE_STAGE_TIMING '.length));report.startupStages.push(mark);report.lastStage=mark;save();}catch{}}if(m.type()==='error')report.errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(report.url))report.assetErrors.push({url:r.url(),status:r.status()});});
  if(startupTrace){
   const shell=report.url+'/__profile-origin';await page.route(shell,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><title>Profiler origin only</title>'}));await page.goto(shell);await page.unroute(shell);
   cdp=await page.context().newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Performance.enable');await cdp.send('Profiler.start');tracing='startup';
  }
  await page.goto(report.url+'/__county-stream-profile',{waitUntil:'domcontentloaded'});
  const startup=Date.now();let lastStage;
  while(Date.now()-startup<300000){const state=await bounded(page.evaluate(()=>({stage:window.__countyProfile?.stage,ready:window.__countyProfile?.ready,error:window.__countyProfile?.error,jobs:window.__countyProfile?.world?.vegetation.pending.size})),Math.max(1000,300000-(Date.now()-startup)),'County initialization');if(state.stage!==lastStage){console.log('COUNTY_PROFILE_STAGE',JSON.stringify(state));lastStage=state.stage;}if(state.error)throw Error(state.error);if(state.ready)break;await page.waitForTimeout(1000);}
  if(!await page.evaluate(()=>window.__countyProfile?.ready))throw Error('County profile initialization exceeded 300 seconds');
  if(tracing==='startup'){const {profile}=await cdp.send('Profiler.stop');tracing=false;fs.writeFileSync(path.join(output,'startup-cpu-profile.json'),JSON.stringify(profile));const {metrics}=await cdp.send('Performance.getMetrics');report.startupCpuTrace={file:'startup-cpu-profile.json',scope:'Chrome main thread before world navigation through real atlas/assets, native World.ready, initial preload and workers settled; includes import/setup overhead and excludes worker execution',samplingIntervalMicroseconds:1000,navigationStartSeconds:metrics.find(m=>m.name==='NavigationStart')?.value??null,performanceMetrics:metrics,performanceComparison:false};save();}
  console.log('COUNTY_PROFILE_READY',report.sourceCommit,scenario);
  if(cpuTrace){if(!cdp){cdp=await page.context().newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});}await cdp.send('Profiler.start');tracing='sweep';}
  report.result=await bounded(page.evaluate(()=>window.__countyProfile.run()),360000,'County sweep and drain');
  if(tracing){const {profile}=await cdp.send('Profiler.stop');tracing=false;fs.writeFileSync(path.join(output,'cpu-profile.json'),JSON.stringify(profile));report.cpuTrace={file:'cpu-profile.json',scope:'Chrome main thread during sweep and drain; excludes tree-worker execution',performanceComparison:false};}
  report.sourceEndSha256=digest();report.sourceUnchanged=report.sourceSha256===report.sourceEndSha256;
  report.passed=report.sourceUnchanged&&report.errors.length===0&&report.assetErrors.length===0&&report.result.maxima.resident<=(options.mobile?49:121);
  report.measurementCompleted=true;report.coverageCheckPassed=report.result.nearCoverageMissingSamples===0;report.drainCompleted=report.result.drain.completed;report.roadCoveragePassed=report.result.roadMissingUpdates===0;report.detailedGroundCoveragePassed=report.result.carMissingUpdates===0;
  // A complete CPU trace can still show missing road. Fail the mobile
  // regression when ground under the vehicle is late, even with a fallback.
  if(options.mobile)report.passed&&=report.roadCoveragePassed&&report.detailedGroundCoveragePassed;
  report.precisionSeams=report.result.roadChecks.filter(r=>r.seam).length;
  report.continuousDrivePassed=options.physics?report.result.driving?.completed&&report.result.driving.recoveries===0&&report.roadCoveragePassed:null;
  save();console.log('COUNTY_PROFILE_RESULT',JSON.stringify({passed:report.passed,sourceUnchanged:report.sourceUnchanged,worldUpdateMs:report.result.worldUpdateMs,phaseMs:report.result.phaseMs,maxima:report.result.maxima,drain:report.result.drain,nearCoverageMissingSamples:report.result.nearCoverageMissingSamples,latePublications:report.result.latePublications.length,sitePublications:report.result.sitePublications}));
 }catch(error){report.failure=error.stack;save();console.error(error);process.exitCode=1;}
  finally{if(tracing){try{const {profile}=await cdp.send('Profiler.stop');const file=tracing==='startup'?'startup-cpu-profile-partial.json':'cpu-profile-partial.json';fs.writeFileSync(path.join(output,file),JSON.stringify(profile));report.partialCpuTrace={file,phase:tracing};}catch{}}if(page)await bounded(page.evaluate(()=>window.__countyProfile?.dispose?.()),5000,'World disposal').catch(()=>{});if(browser)await browser.close();await server.close();save();}
 if(!report.passed)process.exitCode=1;
})();
