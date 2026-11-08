import assert from 'node:assert/strict';
import * as THREE from 'three';
import {VolumetricFogPass} from '../src/volumetric-fog.js';
import {VOLUME_FOG_BUDGET} from '../src/volume-medium.js';
import {PracticalPointLight,PracticalSpotLight} from '../src/render/practical-lights.js';

// The original selection path re-read each chosen light's world position. Keep
// that independent reference, including stable ties and unused slot contents.
function originalSelection(lights,eye,previousDirections){
 const entries=lights.map(light=>({light,position:new THREE.Vector3(),score:0}));
 for(const entry of entries){
  const light=entry.light;
  if(!light.visible||light.intensity<=0||light.decay===0)continue;
  light.getWorldPosition(entry.position);entry.score=light.intensity/(25+entry.position.distanceToSquared(eye));
 }
 const selected=[],positions=[],directions=previousDirections.map(a=>[...a]),colors=[];
 for(let i=0;i<VOLUME_FOG_BUDGET.lights;i++){
  let chosen=null,best=0;
  for(const entry of entries){
   if(selected.includes(entry.light))continue;
   if(entry.score>best){best=entry.score;chosen=entry.light;}
  }
  if(!chosen){positions.push([0,0,0,0]);colors.push([0,0,0,0]);continue;}
  selected.push(chosen);const p=chosen.getWorldPosition(new THREE.Vector3());
  positions.push([...p.toArray(),chosen.distance||200]);
  if(chosen.isSpotLight){const d=chosen.target.getWorldPosition(new THREE.Vector3()).sub(p).normalize();directions[i]=[...d.toArray(),Math.cos(chosen.angle)];}
  else directions[i]=[0,0,0,-1];
  colors.push([chosen.color.r*chosen.intensity,chosen.color.g*chosen.intensity,chosen.color.b*chosen.intensity,chosen.isSpotLight?Math.cos(chosen.angle*(1-chosen.penumbra)):1]);
 }
 return {selected,positions,directions,colors};
}

const camera=new THREE.PerspectiveCamera(),scene=new THREE.Scene(),parent=new THREE.Group(),depth=new THREE.DepthTexture(1,1);
camera.position.set(6,4,-3);camera.updateMatrixWorld();scene.add(parent);
const lights=Array.from({length:14},(_,i)=>{
 const light=i%3===0?new PracticalSpotLight(0xffbc85,170+i*13,35,.7,.45,2):new PracticalPointLight(0xc8d8ff,170+i*13,28,2);
 light.name=String(i);light.position.set((i%4)*7,3+Math.floor(i/4),-i*3);
 parent.add(light);if(light.isSpotLight){light.target.position.set(i-3,0,-14);parent.add(light.target);}
 return light;
});
lights[1].position.copy(lights[0].position);lights[1].intensity=lights[0].intensity;
lights[2].decay=0;lights[12].intensity=0;lights[13].visible=false;
const queries=Array(lights.length).fill(0);
for(const [i,light]of lights.entries()){
 const get=light.getWorldPosition;
 light.getWorldPosition=function(target){queries[i]++;return get.call(this,target);};
}
const pass=new VolumetricFogPass(camera,{depthTexture:depth});pass.setLights(lights);
const draws=[];pass.quad.render=()=>draws.push(pass.quad.material.name);
const targets=[],renderer={setRenderTarget(target){targets.push(target);}};
let cases=0,totalBefore=0,totalAfter=0;
function check(){
 const u=pass.material.uniforms,eye=new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
 queries.fill(0);const expected=originalSelection(lights,eye,u.lampDirection.value.map(v=>v.toArray()));
 const before=queries.reduce((a,b)=>a+b,0);queries.fill(0);draws.length=targets.length=0;
 pass.render(renderer,null,{depthTexture:depth});
 assert.deepEqual(pass.selected,expected.selected,'brightness ranking and first-in-order ties stay exact');
 assert.deepEqual(u.lampPosition.value.map(v=>v.toArray()),expected.positions);
 assert.deepEqual(u.lampDirection.value.map(v=>v.toArray()),expected.directions);
 assert.deepEqual(u.lampColor.value.map(v=>v.toArray()),expected.colors);
 const eligible=lights.filter(l=>l.visible&&l.intensity>0&&l.decay!==0).length,after=queries.reduce((a,b)=>a+b,0);
 assert.equal(after,eligible,'each eligible source position is queried once');
 assert.equal(before-after,expected.selected.length,'only the redundant selected-source query is removed');
 assert.deepEqual(draws,['NativeVolumeLighting','DepthAwareVolumeDenoise']);assert.deepEqual(targets,[pass.targetBuffer,pass.filtered]);
 totalBefore+=before;totalAfter+=after;cases++;
}
try{
 check();
 parent.position.set(18,4,-27);parent.rotation.y=.43;lights[4].position.x+=11;check();
 lights[3].visible=false;lights[12].intensity=600;check();
 for(const l of lights)l.visible=false;check();
 assert.equal(pass.selected.length,0);assert.equal(pass.state.lightCapacity,VOLUME_FOG_BUDGET.lights);
 console.log(JSON.stringify({passed:true,cases,worldPositionQueriesBefore:totalBefore,worldPositionQueriesAfter:totalAfter,uniformsExact:true,drawsUnchanged:true,hardwareFpsMeasured:false}));
}finally{pass.dispose();depth.dispose();}
