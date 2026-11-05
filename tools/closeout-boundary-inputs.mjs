// Tiny, after-only native boundary probes. Positions are production-Jolt settled.
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as THREE from 'three';
import {readAtlas} from './world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPhysics} from '../src/physics.js';

const dir='artifacts/fidelity-closeout-2026-11-05/reviewer';
const old=JSON.parse(fs.readFileSync('artifacts/fidelity-execution-2026-11-04/motion-inputs.json'));
const metadata=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json'));
const atlas=readAtlas(),world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64});
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const probes=[];
for(const [id,kind] of [['01-city-night','chunk'],['02-flyover-under','chunk'],['07-forest-arrival','forest']]){
 const oldProbe=old.scenes.find(s=>s.id===id),c=oldProbe.candidate,h=c.heading,axis=c.axis,index=axis==='x'?0:2;
 const boundary=kind==='chunk'?c.detailBoundary:c.reserveBoundary,component=h[axis];
 const coordinate=boundary-Math.sign(component)*.6;
 const along=(coordinate-c.p[axis])/component;
 const x=c.p.x+h.x*along,z=c.p.z+h.z*along,surface=world.driveSurfaceAt(x,z,c.p.y+5);
 if(!surface||surface.distance>surface.width*.5-1.1)throw Error('Unsafe boundary position '+id);
 const yaw=Math.atan2(-h.x,-h.z),q={x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
 const car=await createPhysics(world,x,z,metadata.vehicleConfig,{deferRecovery:true});
 try{
  car.body.setTranslation({x,y:surface.surfaceY+1.2,z});car.body.setRotation(q);
  for(let i=0;i<180;i++)car.step(1/60,new Set(['brake']));
  car.body.setLinvel({x:0,y:0,z:0});car.body.setAngvel({x:0,y:0,z:0});car.resetDrivetrain();
  const start={body:{...car.body.translation()},q:{...car.body.rotation()},wheels:structuredClone(car.wheelState().wheels)};
  const model=new THREE.Vector3(0,metadata.bodyToModelY,0).applyQuaternion(new THREE.Quaternion(start.q.x,start.q.y,start.q.z,start.q.w)).add(new THREE.Vector3(start.body.x,start.body.y,start.body.z));
  const eye=model.clone().add(new THREE.Vector3(-h.x*6.6,3.12,-h.z*6.6)),camera=new THREE.PerspectiveCamera(58,320/200,.045,48000);
  camera.position.copy(eye);camera.lookAt(model.clone().add(new THREE.Vector3(h.x*1.5,1,h.z*1.5)));camera.updateProjectionMatrix();
  const settledCoordinate=model.getComponent(index),validation={startClearance:surface.width*.5-surface.distance,phaseResults:[],recoveryCount:0,passed:false};
  if((boundary-settledCoordinate)*Math.sign(component)<=0||Math.abs(settledCoordinate-boundary)>1)throw Error('Settled start must remain 0–1 m before boundary: '+id);
  for(const [name,direction]of[['forward',1],['reverse',-1],['reentry',1]]){
   let crossed=false,stopped=0,frames=0,maxOff=0;
   for(;frames<1200;frames++){
    const p=car.body.translation(),d=(p[axis]-boundary)*Math.sign(component)*direction;
    if(d>.7)crossed=true;
    const s=world.driveSurfaceAt(p.x,p.z,p.y);maxOff=Math.max(maxOff,s?.distance??Infinity);
    if(!s||s.distance>s.width*.5-1||car.recovery.count||car.recovery.pending)throw Error('Unsafe boundary drive '+id+'/'+name);
    if(crossed&&Math.abs(car.speed())<.12){if(++stopped>=10)break;}else stopped=0;
    car.step(1/60,new Set(crossed?['brake']:[direction>0?'gas':'reverse']));
   }
   if(!crossed||frames>=1200)throw Error('Uncompleted boundary validation '+id+'/'+name);
   validation.phaseResults.push({name,frames,maxOff,end:{...car.body.translation()}});
  }
  validation.recoveryCount=car.recovery.count;validation.passed=true;
  probes.push({id:id+'-'+kind,kind,axis,boundary,direction:Math.sign(component),heading:h,roadId:c.roadId,width:c.width,startDistanceToBoundary:Math.abs(settledCoordinate-boundary),validation,
   input:{...oldProbe.input,id:id+'-'+kind+'-short',elevationMode:'absolute',baselineSurfaceY:surface.surfaceY,weatherMode:'native',settle:false,
    vehicle:{...oldProbe.input.vehicle,position:model.toArray(),quaternion:[start.q.x,start.q.y,start.q.z,start.q.w],wheels:start.wheels,speed:0},
    camera:{...oldProbe.input.camera,position:eye.toArray(),quaternion:camera.quaternion.toArray(),projection:camera.projectionMatrix.toArray(),fov:58},
    comparisonKind:'AFTER-ONLY short boundary diagnostic; not a primary comparison or full cold/warm streaming acceptance'}});
 }finally{car.dispose();}
}
fs.mkdirSync(dir,{recursive:true});
const out={createdAt:new Date().toISOString(),kind:'Three production-Jolt validated short native boundary sequences',width:320,height:200,atlasHash:atlas.manifest.sha256,terrainHash:hash('public/world/mere-v2/terrain.bin'),sources:Object.fromEntries(['src/world.js','src/physics.js','src/forest-impostors.js','src/world-streaming.js'].map(p=>[p,hash(p)])),probes};
fs.writeFileSync(dir+'/native-boundary-inputs.json',JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(probes.map(p=>({id:p.id,boundary:p.boundary,startDistance:p.startDistanceToBoundary,validation:p.validation}))));
