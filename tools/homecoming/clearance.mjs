/** Sample the runtime skin against the original sedan, including the moving
 * door. No triangle data goes to the browser. Run from the repository root. */
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createPerformance} from '../../src/passenger-performance.js';
import {QUESTION_SECONDS} from '../../src/homecoming-script.js';
import {readAtlas} from '../world/read-atlas.mjs';
import {westReach,STOP} from '../../src/west-reach.js';
import {World} from '../../src/world.js';
import {createCountyRoute} from '../../src/county-route.js';
import {createPhysics} from '../../src/physics.js';
import {roadSedanConfig} from '../../src/vehicle-handling.js';
import {positionVehicleModel} from '../../src/vehicle-fit.js';
import {shoulderSurvey} from '../../src/homecoming-player.js';
import {spawnSync} from 'node:child_process';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
async function model(name){
  const b=fs.readFileSync('public/assets/'+name+'.glb');
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  scene.updateMatrixWorld(true);return scene;
}
const dir='artifacts/homecoming',fps=Number(process.env.FPS)||12;
fs.mkdirSync(dir,{recursive:true});
const man=await model('homecoming/west-reach'),car=await model('uploaded-car'),perf=createPerformance(man);
const v=new T.Vector3(),windows=car.getObjectByName('Weather_Glass'),body=car.getObjectByName('Vehicle_Body');
function sample(meshes,labels=false){
  const names=[],positions=[],triangles=[];
  for(const m of meshes){
    const g=m.geometry,offset=positions.length/3;
    for(let i=0;i<g.attributes.position.count;i++){
      m.getVertexPosition(i,v);m.localToWorld(v);positions.push(v.x,v.y,v.z);
      if(!labels)continue;
      names.push(m.isSkinnedMesh?m.skeleton.bones[g.attributes.skinIndex.getX(i)].name.replace('Bip01_','').replace(/Finger.*/,'Hand'):m.name);
    }
    if(labels)for(const index of g.index.array)triangles.push(index+offset);
  }
  return {names,positions,triangles};
}
const parts=[];man.traverse(o=>{if(o.isMesh)parts.push(o);});
const bind=sample(parts,true),carriage=sample([body,windows],true);
// Settle the actual sedan on the selected crossfall. Keep FROM available
// for the flat reference stage and isolated off-axis poses.
async function stopOnGravel(left,lead){
  const county=readAtlas(),route=westReach(county);
  const world=Object.assign(Object.create(World.prototype),{
    county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
  });
  const meta=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json'));
  const p=route.station(STOP,left,lead);
  const sim=await createPhysics(world,p.x,p.z,roadSedanConfig(meta.vehicleConfig),{deferRecovery:true});
  try{
    sim.body.setTranslation({x:p.x,y:p.y+1.2,z:p.z});
    sim.body.setRotation({x:0,y:Math.sin(p.yaw/2),z:0,w:Math.cos(p.yaw/2)});
    sim.body.setLinvel({x:0,y:0,z:0});sim.body.setAngvel({x:0,y:0,z:0});
    const brake=new Set(['brake']);
    for(let i=0;i<200;i++)sim.step(1/60,brake);
    if(sim.recovery.pending||!sim.vehicle.hasGroundContact())throw Error('Invalid parking position');
    const cabin=new T.Group(),{x,z}=route.man;
    cabin.quaternion.copy(sim.body.rotation());
    positionVehicleModel(cabin.position,sim.body.translation(),cabin.quaternion,meta.bodyToModelY);
    const path=cabin.worldToLocal(new T.Vector3(x,world.groundHeightAt(x,z)+.021,z));
    return {path,survey:shoulderSurvey(world,cabin)};
  }finally{sim.dispose();}
}
const {path,survey}=process.env.BAY_LEFT?
  await stopOnGravel(Number(process.env.BAY_LEFT),Number(process.env.LEAD)||0):
  {path:new T.Vector3(...(process.env.FROM||'-2.75,.038,.16').split(',').map(Number))};
const walk=perf.plan(path,-2.63,survey),until=Number(process.env.END)||12;
const file=fs.openSync(dir+'/poses.bin','w'),frames=[];
const begin=Number(process.env.BEGIN??-(walk+QUESTION_SECONDS+3));
for(let i=Math.ceil(begin*fps);i<=until*fps;i++){
  const t=i/fps,phase=t<-(walk+QUESTION_SECONDS)?'waiting':t<0?'approach':t<5.95?'entry':'riding';
  const age=phase==='waiting'?t+walk+QUESTION_SECONDS+3:t<0?t+walk+QUESTION_SECONDS:t<5.95?t:t-5.95;
  const angle=perf.update(1/fps,phase,age,{origin:{heading:-2.63,point:path},wave:phase==='waiting'?1:0,voice:Math.max(0,.32*Math.sin(t*17)),look:t>9&&t<13?-.48:.19*Math.sin(.245*(t-5.95)),steer:t>13?.64*Math.cos(t*1.1):0,braking:t>13?.48*Math.sin(t*1.33):0});
  man.updateMatrixWorld(true);
  const f=new Float32Array(sample(parts).positions);
  fs.writeSync(file,f);frames.push([t,angle]);
}
fs.closeSync(file);
fs.writeFileSync(dir+'/mesh.json',JSON.stringify({frames,bind,carriage}));
const run=spawnSync('blender',['-b','--factory-startup','-t','1','--python-exit-code','1','-P','tools/homecoming/intersections.py'],{stdio:'inherit'});
if(run.status!==0)throw Error('Mesh check failed');
