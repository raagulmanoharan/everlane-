/** Feed Blender the exact joint transforms used by the live passenger solver.
 * node tools/narrative/characters/rehearse.mjs photographer [--save] [--render]
 * No second copy of the sedan or a baked motor performance ships with the game.
 */
import {readFileSync,statSync,writeFileSync,unlinkSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {Group,Matrix4,Vector3,Box3,MathUtils} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createPerformance} from '../../../src/passenger-performance.js';
import {bindCharacter} from '../../../src/narrative/character.js';
import {seatbelt,bucklePose,BUCKLE_TIME} from '../../../src/narrative/passenger-cabin.js';
import {applyWindowPose,driverLook,faceDriver,signalDriver,windowOffset} from '../../../src/narrative/passenger-encounter.js';
import {ENTRY_SECONDS} from '../../../src/homecoming.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
async function load(file){
  const b=readFileSync(file);
  const data=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  data.scene.updateMatrixWorld(true);
  return data;
}
const person=process.argv[2]||'photographer';
const file='public/assets/narrative/people/'+person+'.glb';
const source=await load(file);
const {scene:car}=await load('public/assets/uploaded-car.glb');
const character=bindCharacter(person,source),{man}=character;
const askSeconds=person==='photographer'?4.30:1.76;
let bend=0,eyeContact=0,lookDown=0,smile=0;
const perf=createPerformance(man,{warmHands:false,windowOffset,hailDuration:3.64,askUntil:askSeconds-.15,
  pose(p,ctx){
    bend=ctx.ask;
    applyWindowPose(p,bend);
    signalDriver(p,ctx.hail);
    character.pose(p,ctx);
    if(ctx.phase!=='riding')return;
    bucklePose(p,ctx.t,ctx.internal);
    faceDriver(p,eyeContact);
    p.pitch-=.305*lookDown;
    if(person==='photographer')p.right.drape+=.12*lookDown;
  }
});
const cabin=new Group(),belt=seatbelt(cabin),webbing=cabin.children[0];
const v=new Vector3(),matrix=new Matrix4();
function vertices(o){
  const rows=[];
  for(let i=0;i<o.geometry.attributes.position.count;i++){
    o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
    rows.push(v.toArray());
  }
  return rows;
}
const carParts=['Vehicle_Body','Weather_Glass'].map(name=>{
  const o=car.getObjectByName(name);
  return {vertices:vertices(o),index:Array.from(o.geometry.index.array)};
});
const bones=Object.values(perf.rig.bones).map(({node})=>[node,node.matrixWorld.clone().invert()]);
const origin={point:new Vector3(-2.75,.038,.16),heading:-2.63};
const walk=perf.plan(origin.point.clone(),origin.heading);
const fps=Number(process.env.FPS)||12;
if(!Number.isInteger(fps)||fps<4||fps>60)throw Error('Expected an integer FPS from 4 through 60.');
const props=['Reflex','Case'].map(name=>man.getObjectByName(name)).filter(Boolean);
const strip=man.getObjectByName('Strap');
const counts={};
for(const distance of [20,32,74]){
  character.update(0,{phase:'waiting',t:0,distance});
  let tris=0,draws=0;
  man.traverseVisible(o=>{if(o.isMesh){tris+=o.geometry.index.count/3;draws++;}});
  counts[distance]={tris,draws};
}
const report={person,bytes:statSync(file).size,counts,bones:bones.length,
  clips:source.animations.map(a=>a.name)};
const frames=[];
const addFrame=(phase,t,act)=>{
  const seated=phase==='riding';
  const down=act==='laugh';
  eyeContact=MathUtils.damp(eyeContact,act==='question'?1:0,7,1/fps);
  lookDown=MathUtils.damp(lookDown,down?1:0,3.6,1/fps);
  smile=MathUtils.damp(smile,down?.88:0,down?3.4:1.45,1/fps);
  const angle=perf.update(1/fps,phase,t,{origin,wave:act==='hail'?1:0,
    look:act==='question'?driverLook:down?-.031:seated?.35:0,
    voice:act==='question'||act==='ask'?.37:0});
  character.update(1/fps,{phase,t,ask:bend,distance:1,smile});
  belt.update(seated?t:0);
  man.updateMatrixWorld(true);
  const transforms=bones.map(([node,inverse])=>matrix.multiplyMatrices(node.matrixWorld,inverse).toArray().slice());
  const objects=Object.fromEntries(props.map(o=>[o.name,o.matrixWorld.toArray()]));
  frames.push({phase,t,act,angle,transforms,objects,ribbon:strip?vertices(strip):[],belt:webbing.visible?vertices(webbing):[]});
  if(act==='window'&&t>=3&&t<3+1/fps){
    const bounds={};
    for(const o of [...props,man.getObjectByName('Mesh_1'),man.getObjectByName('Details')]){
      const box=new Box3().makeEmpty();
      o.traverse(child=>{
        if(child.isMesh)for(const xyz of vertices(child))box.expandByPoint(v.fromArray(xyz));
      });
      bounds[o.name]=[box.min.toArray(),box.max.toArray()];
    }
    report.seated=bounds;
  }
};
const approach=walk+askSeconds;
if(!process.env.QUICK){
  for(let i=0;i<3.4*fps;i++)addFrame('waiting',i/fps,i<fps*.4?'wait':'hail');
  for(let i=0;i<approach*fps;i++)addFrame('approach',i/fps,i/fps<walk?'walk':'ask');
}
for(let i=0;i<ENTRY_SECONDS*fps;i++)addFrame('entry',i/fps,'entry');
for(let i=0;i<7*fps;i++)addFrame('riding',i/fps,i<fps*BUCKLE_TIME?'buckle':i<fps*3.6?'window':i<fps*5.1?'laugh':'question');
if(!process.env.QUICK){
  for(let i=Math.floor(BUCKLE_TIME*fps);i>=0;i--)addFrame('riding',i/fps,'unbuckle');
  for(let i=Math.floor(ENTRY_SECONDS*fps);i>=0;i--)addFrame('entry',i/fps,'exit');
}
const round=(_k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v;
console.log(JSON.stringify(report,round));
if(!process.argv.includes('--stats')){
  const data={file,fps,person,carParts,bones:bones.map(([n])=>n.name.replaceAll('_',' ')),frames,
    belt:Array.from(webbing.geometry.index.array),ribbon:strip?Array.from(strip.geometry.index.array):[]};
  const tmp='tools/narrative/characters/.stage-'+process.pid+'.json';
  writeFileSync(tmp,JSON.stringify(data,round));
  try{
    const result=spawnSync('blender',['-b','--factory-startup','-t','2','--python-exit-code','1','-P','tools/narrative/characters/rehearse.py','--',tmp,...process.argv.slice(3)],
      {stdio:'inherit'});
    if(result.status!==0)throw Error('Blender rehearsal failed');
  }finally{unlinkSync(tmp);}
}
belt.dispose();
character.dispose();
