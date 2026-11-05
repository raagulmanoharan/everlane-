// AFTER-ONLY motion diagnostics. Does not alter the ten primary comparison poses.
// Select a straight, road-centred corridor crossing both 64 m detail ownership
// and 128 m proxy/forest reserve boundaries, then prove the exact keyboard
// forward/reverse/reentry sequence with production Jolt before browser use.
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as THREE from 'three';
import {readAtlas} from './world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPhysics} from '../src/physics.js';

const dir='artifacts/fidelity-execution-2026-11-04',sourceFile=dir+'/replay-inputs.json';
const source=JSON.parse(fs.readFileSync(sourceFile)),metadata=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json'));
const atlas=readAtlas(),world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64});
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const tile=(v,size)=>Math.floor((v+size/2)/size);
const rows=[];

function roadPoints(road){const p=[];for(let i=road.start;i<road.start+road.count;i++){const k=i*8;p.push({x:atlas.points[k],y:atlas.points[k+1],z:atlas.points[k+2],s:atlas.points[k+3],deck:!!(atlas.points[k+6]&4)});}return p;}
function atStation(points,s){
 let i=1;while(i<points.length-1&&points[i].s<s)i++;
 const a=points[i-1],b=points[i],t=clamp((s-a.s)/(b.s-a.s),0,1),l=Math.hypot(b.x-a.x,b.z-a.z);
 return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,tx:(b.x-a.x)/l,tz:(b.z-a.z)/l,s};
}
function candidates(original){
 const [ox,,oz]=original.vehicle.position,out=[];
 for(const road of atlas.manifest.roads){
  if(road.junction||road.length<135||road.width<6||road.urban!==(/^0[12]-/.test(original.id)))continue;
  const points=roadPoints(road);if(!points.some(p=>Math.hypot(p.x-ox,p.z-oz)<850))continue;
  for(let i=1;i<points.length;i++)for(const sign of [1,-1]){
   const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.z-a.z),tx=(b.x-a.x)/len*sign,tz=(b.z-a.z)/len*sign,axis=Math.abs(tx)>Math.abs(tz)?'x':'z',component=axis==='x'?tx:tz,coordinate=a[axis];
   if(original.id.startsWith('02')&&(a.deck||b.deck))continue;
   if(Math.abs(component)<.85)continue;
   // Positive travel: start 4 m before x/z=128n+32, then cross
   // the128n+64 reserve boundary. Negative travel mirrors this layout.
   const offset=component>0?32:96,base=Math.floor((coordinate-offset)/128);
   for(const n of [base,base+1]){
    const boundary=n*128+offset,startCoordinate=boundary-component*4;
    const f=(startCoordinate-a[axis])/(b[axis]-a[axis]);if(f<0||f>1)continue;
    const s=a.s+(b.s-a.s)*f;if(sign>0?(s<40||s>road.length-85):(s<85||s>road.length-40))continue;
    const p=atStation(points,s),heading={x:tx,z:tz};let maxOff=0,maxGrade=0;
    for(let d=-35;d<=85;d+=2){const v=atStation(points,s+d*sign),dx=v.x-p.x,dz=v.z-p.z;maxOff=Math.max(maxOff,Math.abs(dx*tz-dz*tx));maxGrade=Math.max(maxGrade,Math.abs(v.y-p.y)/Math.max(1,Math.abs(d)));}
    if(maxOff>road.width*.5-1.3||maxGrade>.075)continue;
    const distance=Math.hypot(p.x-ox,p.z-oz),score=distance+maxOff*80+maxGrade*1000;
    out.push({roadId:road.id,roadName:road.name,width:road.width,sign,station:s/road.length,s,p,heading,axis,detailBoundary:boundary,reserveBoundary:n*128+64,maxLineError:maxOff,maxGrade,distanceFromPrimary:distance,score});
   }
  }
 }
 return out.sort((a,b)=>a.score-b.score).filter((p,i,a)=>a.findIndex(q=>q.roadId===p.roadId&&Math.abs(q.s-p.s)<1&&q.sign===p.sign)===i).slice(0,8);
}

function structuralProbes(candidate){
 const {p,heading}=candidate,camera=new THREE.PerspectiveCamera(58,source.width/source.height,.045,48000);
 camera.position.set(p.x-heading.x*6.6,p.y+3.12,p.z-heading.z*6.6);camera.lookAt(p.x+heading.x*1.5,p.y+1,p.z+heading.z*1.5);camera.updateMatrixWorld(true);
 const startCell=[tile(p.x,64),tile(p.z,64)],finishCell=[tile(p.x+heading.x*60,64),tile(p.z+heading.z*60,64)];
 const inside=(owner,cell)=>Math.abs(owner[0]-cell[0])<=4&&Math.abs(owner[1]-cell[1])<=4;
 const probes=[];
 const admit=probe=>{
  if(inside(probe.owner,startCell)||!inside(probe.owner,finishCell))return;
  const projected=new THREE.Vector3(...probe.center).project(camera),distance=camera.position.distanceTo(new THREE.Vector3(...probe.center));
  if(projected.z<0||projected.z>1||Math.abs(projected.x)>.9||Math.abs(projected.y)>.9)return;
  probes.push({...probe,initiallyDetailed:false,expectedDetailedAfterForward:true,projectedStart:projected.toArray(),initialCameraDistance:distance,
   meaning:'Exact production structural object whose64m owner is outside initial detail window and inside forward window; geometric frustum test only, not an occlusion/fog visibility claim'});
 };
 for(const cell of atlas.cellsNear(p.x,p.z,420,false,{decksOnly:true,profiled:false})){
  const owner=[tile(cell.center.x,64),tile(cell.center.z,64)];
  const center=cell.points.reduce((a,p)=>a.map((v,k)=>v+p[k]/cell.points.length),[0,0,0]);
  admit({id:cell.edge+':'+cell.index,edge:cell.edge,owner,center,points:cell.points,structure:'deck',deckThickness:cell.deckThickness});
 }
 for(const pier of atlas.supportsNear(p.x,p.z,420,(x,z)=>world.groundHeightAt(x,z))){
  const owner=[tile(pier.x,64),tile(pier.z,64)];
  for(const [index,item] of [pier,...(pier.cap?[pier.cap]:[])].entries()){
   const co=Math.cos(item.rotationY||0),si=Math.sin(item.rotationY||0),points=[];
   for(const x of [-item.halfExtents[0],item.halfExtents[0]])for(const y of [-item.halfExtents[1],item.halfExtents[1]])for(const z of [-item.halfExtents[2],item.halfExtents[2]])points.push([item.x+co*x+si*z,item.y+y,item.z-si*x+co*z]);
   admit({id:`support:${pier.x}:${pier.z}:${index}`,owner,center:[item.x,item.y,item.z],points,structure:index?'cap':'pier',halfExtents:item.halfExtents});
  }
 }
 const byDistance=(a,b)=>a.initialCameraDistance-b.initialCameraDistance;
 return [...probes.filter(p=>p.structure==='deck').sort(byDistance).slice(0,12),...probes.filter(p=>p.structure!=='deck').sort(byDistance).slice(0,6)];
}

async function validate(candidate){
 const {p,heading}=candidate,y=world.driveSurfaceAt(p.x,p.z,p.y+2).surfaceY,yaw=Math.atan2(-heading.x,-heading.z),q={x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
 const car=await createPhysics(world,p.x,p.z,metadata.vehicleConfig,{deferRecovery:true});
 const report={candidate,phases:[],passed:false};
 try{
  car.body.setTranslation({x:p.x,y:y+1.2,z:p.z});car.body.setRotation(q);car.body.setLinvel({x:0,y:0,z:0});car.body.setAngvel({x:0,y:0,z:0});
  for(let i=0;i<180;i++)car.step(1/60,new Set());
  // Replay preparation clears velocity/drivetrain too. Match that contract
  // after settling on the sloped forest road, rather than retaining its roll.
  car.body.setLinvel({x:0,y:0,z:0});car.body.setAngvel({x:0,y:0,z:0});car.resetDrivetrain();
  report.start={body:{...car.body.translation()},quaternion:{...car.body.rotation()},linearVelocity:{...car.body.linvel()},wheels:structuredClone(car.wheelState().wheels)};
  const origin=car.body.translation();
  for(const spec of [{name:'forward',target:42,controls:['gas']},{name:'reverse',target:-8,controls:['reverse']},{name:'reentry',target:42,controls:['gas']}]){
   let hold=false,stopped=0,maxError=0,frames=0,progress=0;const direction=spec.name==='reverse'?-1:1,trace=[];
   for(;frames<1800;frames++){
    const bp=car.body.translation();progress=(bp.x-origin.x)*heading.x+(bp.z-origin.z)*heading.z;
    const surface=world.driveSurfaceAt(bp.x,bp.z,bp.y),error=surface?.distance??Infinity;maxError=Math.max(maxError,error);
    if(!surface||error>surface.width*.5-1||car.recovery.count||car.recovery.pending)throw Error(`${spec.name} unsafe at${progress.toFixed(2)}m: error${error}`);
    if(direction*(progress-spec.target)>=0)hold=true;
    if(frames%30===0)trace.push({frame:frames,progress,position:{...bp},speed:car.speed(),error,holdingBrake:hold,detailCell:[tile(bp.x,64),tile(bp.z,64)],reserveCell:[tile(bp.x,128),tile(bp.z,128)]});
    if(hold&&Math.abs(car.speed())<.12){if(++stopped>=30)break;}else stopped=0;
    car.step(1/60,new Set(hold?['brake']:spec.controls));
   }
   if(frames>=1800)throw Error(`${spec.name} did not reach and stop at target`);
   report.phases.push({...spec,frames,progress,maxError,end:{...car.body.translation()},trace});
  }
  report.passed=true;report.collision={...car.collisionStreaming};return report;
 }catch(error){report.error=error.message;return report;}finally{car.dispose();}
}

for(const id of ['01-city-night','02-flyover-under','07-forest-arrival']){
 const original=source.inputs.find(s=>s.id===id);let options=candidates(original);
 if(id.startsWith('02'))options=options.map(c=>({...c,structuralProbes:structuralProbes(c)})).filter(c=>c.structuralProbes.length);
 if(!options.length)throw Error('No safe straight candidate with required structure coverage for '+id);
 let validation;const attempts=[];
 for(const candidate of options){const trial=await validate(candidate);attempts.push(trial);console.log(id,candidate.roadId,trial.passed?'PASS':trial.error);if(trial.passed){validation=trial;break;}}
 if(!validation)throw Error('No production Jolt validation passed for '+id);
 const c=validation.candidate,start=validation.start,q=new THREE.Quaternion(start.quaternion.x,start.quaternion.y,start.quaternion.z,start.quaternion.w),body=new THREE.Vector3(start.body.x,start.body.y,start.body.z),model=new THREE.Vector3(0,metadata.bodyToModelY,0).applyQuaternion(q).add(body);
 const eye=model.clone().add(new THREE.Vector3(-c.heading.x*6.6,3.12,-c.heading.z*6.6)),target=model.clone().add(new THREE.Vector3(c.heading.x*1.5,1,c.heading.z*1.5)),camera=new THREE.PerspectiveCamera(58,source.width/source.height,.045,48000);camera.position.copy(eye);camera.lookAt(target);camera.updateProjectionMatrix();
 const surface=world.driveSurfaceAt(model.x,model.z,model.y+2),input={...original,id:id+'-motion',address:{type:'county',roadId:c.roadId},elevationMode:'absolute',baselineSurfaceY:surface.surfaceY,baselineSurfaceDerivation:undefined,vehicle:{...original.vehicle,position:model.toArray(),quaternion:q.toArray(),wheels:start.wheels,speed:0,look:[0,-.08]},camera:{...original.camera,position:eye.toArray(),quaternion:camera.quaternion.toArray(),projection:camera.projectionMatrix.toArray(),fov:58},weatherMode:'native',settle:false,comparisonKind:'AFTER-ONLY road-centred motion probe; independently selected and Jolt-settled start, not the immutable primary replay pose',limitations:'This diagnostic changes both position and heading to a validated straight road corridor; it cannot replace the matched before/after screenshot.'};
 rows.push({id,originalInputId:original.id,candidate:c,input,validation,attempts,targets:[{name:'forward',along:42,controls:['gas']},{name:'reverse',along:-8,controls:['reverse']},{name:'reentry',along:42,controls:['gas']}]});
}
const result={kind:'AFTER-ONLY actual production motion inputs; primary comparison inputs untouched',createdAt:new Date().toISOString(),baselineCommit:source.baselineCommit,baselineRoadHash:source.baselineRoadHash,primaryInputsSha256:digest(sourceFile),atlasHash:atlas.manifest.sha256,terrainHash:digest('public/world/mere-v2/terrain.bin'),sources:{physics:digest('src/physics.js'),streaming:digest('src/world-streaming.js'),forest:digest('src/forest-impostors.js'),proxies:digest('src/county-silhouettes.js')},width:source.width,height:source.height,scenes:rows};
fs.writeFileSync(dir+'/motion-inputs.json',JSON.stringify(result,null,2));console.log('WROTE',dir+'/motion-inputs.json',rows.map(s=>({id:s.id,road:s.candidate.roadId,distanceFromPrimary:s.candidate.distanceFromPrimary,phases:s.validation.phases.map(p=>({name:p.name,frames:p.frames,progress:p.progress,maxError:p.maxError}))})));
