/** Sample the runtime skin against the original sedan, including the moving
 * door. No triangle data goes to the browser. Run from the repository root. */
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createPerformance} from '../../src/passenger-performance.js';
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
const path=new T.Vector3(...(process.env.FROM||'-2.75,.038,.16').split(',').map(Number));
const walk=perf.plan(path,-2.63),until=Number(process.env.END)||12;
const file=fs.openSync(dir+'/poses.bin','w'),frames=[];
for(let i=Math.ceil(-(walk+2.592+3)*fps);i<=until*fps;i++){
  const t=i/fps,phase=t<-(walk+2.592)?'waiting':t<0?'approach':t<5.95?'entry':'riding';
  const age=phase==='waiting'?t+walk+2.592+3:t<0?t+walk+2.592:t<5.95?t:t-5.95;
  const angle=perf.update(1/fps,phase,age,{origin:{heading:-2.63,point:path},wave:phase==='waiting'?1:0,voice:Math.max(0,.32*Math.sin(t*17)),look:t>9&&t<13?-.48:.19*Math.sin(.245*(t-5.95)),steer:t>13?.64*Math.cos(t*1.1):0,braking:t>13?.48*Math.sin(t*1.33):0});
  man.updateMatrixWorld(true);
  const f=new Float32Array(sample(parts).positions);
  fs.writeSync(file,f);frames.push([t,angle]);
}
fs.closeSync(file);
fs.writeFileSync(dir+'/mesh.json',JSON.stringify({frames,bind,carriage}));
const run=spawnSync('blender',['-b','--factory-startup','-t','1','--python-exit-code','1','-P','tools/homecoming/intersections.py'],{stdio:'inherit'});
if(run.status!==0)throw Error('Mesh check failed');
