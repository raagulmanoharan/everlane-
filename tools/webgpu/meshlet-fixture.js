// Bounded experimental eligibility test, never a replacement gameplay scene.
import * as THREE from 'three/webgpu';
import {MeshletDrawingPipeline} from 'three/addons/pipelines/MeshletDrawingPipeline.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {Vegetation} from '/src/vegetation.js';
import {botanicalGeometry} from '/src/botanical-runtime.js';
import {botanicalPlan} from '/src/botanical-plan.js';
const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
renderer.shadowMap.enabled=false;
const scene=new THREE.Scene();scene.background=new THREE.Color('#46545c');scene.add(new THREE.HemisphereLight(0xb5c8df,0x282b21,1.3));const light=new THREE.DirectionalLight(0xdce6ed,2);light.position.set(-8,15,8);scene.add(light);
const camera=new THREE.PerspectiveCamera(48,960/540,.12,1200);camera.position.set(20,6,34);camera.lookAt(0,6,-7);
const owner=new Vegetation(new THREE.Scene(),{seed:123});await owner.ready;
const plan=botanicalPlan({id:'meshlet-oak',preset:'Oak Large',wx:0,y:0,wz:0,scale:1,rotation:0,height:14},123),data=await owner.generator.generate(plan.options,'full');
const meshes=[],materials=[],geometries=[];
for(const leaves of [false,true]){
 const geometry=botanicalGeometry(leaves?data.foliage:data.bark),material=owner.material(data,leaves,null);
 // Baseline branch is the actual production graph, represented as instances
 // only for this experiment. Preserve maps, leaf alpha and custom attributes.
 const mesh=new THREE.InstancedMesh(geometry,material,12);for(let i=0;i<12;i++)mesh.setMatrixAt(i,new THREE.Matrix4().compose(new THREE.Vector3((i%4-1.5)*11,0,-Math.floor(i/4)*13),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),i*2.4),new THREE.Vector3(1,1,1)));
 mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;scene.add(mesh);meshes.push(mesh);materials.push(material);geometries.push(geometry);
}
owner.update(new THREE.Vector3(),12,{elapsed:12,gloomy:true,snowBlend:0,daylight:.55,wetness:.8,wind:.4});
let pipeline=null;const evidence={productionGraphEligible:false,reason:'Production uses BatchedMesh, DoubleSide leaves and a shadow mask; retained until an equivalent measured replacement passes.',genome:plan.seed,treeInstances:12,triangleCount:geometries.reduce((s,g)=>s+g.index.count/3*12,0),hardwarePerformance:false};
async function capture(state){renderer.render(scene,camera);return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),state:{...evidence,state,pipelineInfo:pipeline?{...pipeline.info,enabled:pipeline._meshletsEnabled,records:pipeline._records.size}:null}};}
window.__materials={
 regular:()=>capture('native production wind/material graph, ordinary WebGPU instances'),
 async meshletStatic(){
  // Eligibility experiment only. Freeze wind and remove coverage masks, retain
  // alpha-tested leaf textures. Duplicate reverse triangles so FrontSide does
  // not erase the back of leaves. These changes are NOT adopted by the game.
  for(let i=0;i<meshes.length;i++){
   const mesh=meshes[i],source=materials[i],m=new THREE.MeshStandardNodeMaterial({map:source.map,normalMap:source.normalMap,normalScale:source.normalScale,roughnessMap:source.roughnessMap,roughness:source.roughness,alphaTest:source.alphaTest,alphaToCoverage:false,side:THREE.FrontSide});
   if(i===1){const g=mesh.geometry.clone(),indices=Array.from(g.index.array),reverse=[];for(let n=0;n<indices.length;n+=3)reverse.push(indices[n+2],indices[n+1],indices[n]);g.setIndex([...indices,...reverse]);g.computeBoundingSphere();mesh.geometry=g;geometries.push(g);}
   mesh.material=m;materials.push(m);
  }
  pipeline=new MeshletDrawingPipeline({lodThreshold:.35,occlusionCulling:true});renderer.drawingPipeline=pipeline;
  const started=performance.now();await pipeline.prepareAsync(scene,camera);evidence.staticPreparationMs=performance.now()-started;
  await renderer.compileAsync(scene,camera);
  for(let i=0;i<32;i++){renderer.render(scene,camera);if(i%8===7)await new Promise(r=>setTimeout(r,0));}
  await renderer.backend.device.queue.onSubmittedWorkDone();
  if(!pipeline._records.size)throw Error('Meshlet gate: no actual GPU meshlet batches were admitted');
  return capture('experimental static meshlets; no wind parity claim');
 },
 dispose(){for(const g of geometries)g.dispose();for(const m of new Set(materials))m.dispose();owner.dispose();renderer.dispose();}
};window.__ready=true;
