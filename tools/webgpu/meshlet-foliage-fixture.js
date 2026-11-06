// Diagnostic grove of real game genomes/maps. Not a gameplay capture.
import * as THREE from 'three/webgpu';
import {MeshletDrawingPipeline} from 'three/addons/pipelines/MeshletDrawingPipeline.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {Vegetation} from '/src/vegetation.js';
import {botanicalGeometry} from '/src/botanical-runtime.js';
import {botanicalPlan} from '/src/botanical-plan.js';
import {meshletFoliageGeometry,meshletFoliageMaterial} from '/src/render/meshlet-foliage.js';

const renderer=await createGameRenderer({width:960,height:540});document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#46545c');
scene.add(new THREE.HemisphereLight(0xb5c8df,0x282b21,1.3));
const light=new THREE.DirectionalLight(0xdce6ed,2);light.position.set(-15,22,12);light.castShadow=true;
Object.assign(light.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:.5,far:100});light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.025;scene.add(light);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.MeshStandardNodeMaterial({color:0x474a40,roughness:.7}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const camera=new THREE.PerspectiveCamera(48,960/540,.12,1200);camera.position.set(20,6,34);camera.lookAt(0,6,-7);
const originalGroup=new THREE.Group();scene.add(originalGroup);
const owner=new Vegetation(originalGroup,{seed:123});await owner.ready;
const pairs=[],genomes=[],geometries=[],materials=[],cache=new Map();
const presets=['Oak Large','Ash Medium','Aspen Medium','Pine Large'];
for(let i=0;i<8;i++){
 const plan=botanicalPlan({id:'meshlet-faithful-'+i,preset:presets[i%4],wx:(i%4-1.5)*11,y:0,wz:-Math.floor(i/4)*14,scale:1,rotation:i*2.4,height:12+i*.6},123);
 const data=await owner.generator.generate(plan.options,'full');genomes.push({seed:plan.seed,preset:plan.preset});
 for(const leaves of [false,true]){
  const geometry=botanicalGeometry(leaves?data.foliage:data.bark),source=owner.material(data,leaves,null);
  const mesh=new THREE.Mesh(geometry,source);mesh.position.set((i%4-1.5)*11,0,-Math.floor(i/4)*14);mesh.rotation.y=i*2.4;mesh.scale.setScalar(plan.height/10);mesh.castShadow=true;mesh.receiveShadow=true;mesh.updateMatrixWorld();scene.add(mesh);mesh.visible=false;geometries.push(geometry);owner.batches.add(leaves?data.foliage:data.bark,source,mesh.matrixWorld,true,-1000000);
  const key=source.uuid;let material=cache.get(key);
  if(!material){material=meshletFoliageMaterial(source,owner.uniforms,{leaves,high:null,evergreen:data.leafType==='pine',species:data.leafType});cache.set(key,material);materials.push(material);}
  pairs.push({mesh,source,geometry,paired:meshletFoliageGeometry(geometry,{leaves}),material});
 }
}
function weather(time=12,wind=.8,snow=0){owner.update(new THREE.Vector3(),time,{elapsed:time,gloomy:true,snowBlend:snow,daylight:.55,wetness:.8,wind});}
weather();let pipeline=null;
function representation(paired){originalGroup.visible=!paired;for(const p of pairs){p.mesh.visible=paired;p.mesh.geometry=p.paired;p.mesh.material=p.material;}}
const evidence={genomes,treeInstances:8,uniqueGenomes:new Set(genomes.map(g=>g.seed)).size,hardwarePerformance:false,productionDefault:false,sourceTriangles:pairs.reduce((n,p)=>n+p.geometry.index.count/3,0),pairedTriangles:pairs.reduce((n,p)=>n+p.paired.index.count/3,0)};
function pipelineInfo(){return pipeline?{...pipeline.info,lastPassEnabled:pipeline._meshletsEnabled,records:pipeline._records.size,recordKeys:[...pipeline._records].map(r=>Object.keys(r.deref()||{})),unbounded:[...pipeline._records.values()].flatMap(r=>r.deref()?.entries||[]).map(e=>e.batch?.unbounded?.value??null)}:null;}
async function capture(name){renderer.render(scene,camera);const image=await renderer.userData.runtime.capture();return {image,renderer:rendererDiagnostics(renderer),state:{...evidence,name,pipeline:pipelineInfo(),wind:owner.uniforms.vegWind.value,time:owner.uniforms.vegTime.value,snow:owner.uniforms.vegSnow.value}};}
window.__materials={
 async regular(){renderer.render(scene,camera);await renderer.backend.device.queue.onSubmittedWorkDone();return capture('Production BatchedMesh botanical materials, double-sided ordinary WebGPU');},
 async single(){originalGroup.visible=false;for(const p of pairs){p.mesh.visible=true;p.mesh.geometry=p.geometry;p.mesh.material=p.source;}return capture('Ordinary standalone Mesh, original double-sided botanical graph');},
 async paired(){representation(true);return capture('Paired geometry, normal WebGPU, same wind/material/weather');},
 async meshlets(){
  representation(true);pipeline=new MeshletDrawingPipeline({lodThreshold:.001,occlusionCulling:false});renderer.drawingPipeline=pipeline;
  const start=performance.now();await pipeline.prepareAsync(scene,camera);evidence.preparationMs=performance.now()-start;await renderer.compileAsync(scene,camera);
  for(let i=0;i<3;i++){renderer.render(scene,camera);await renderer.backend.device.queue.onSubmittedWorkDone();}
  if(!pipeline._records.size)throw Error('No actual meshlet draws '+JSON.stringify({ready:pipeline._ready,supported:pipeline._meshletsSupported,lastPassEnabled:pipeline._meshletsEnabled,depth:pipeline._depth,clipping:renderer.localClippingEnabled,custom:!!renderer.getRenderObjectFunction(),materialSupport:materials.map(m=>pipeline._isSupportedMaterial(m)),info:pipeline.info}));return capture('Full-detail moving foliage meshlets, alpha-tested shadows');
 },
 async gust(){weather(15,.8);return capture('Same meshlet grove three seconds later in gust');},
 async reverse(){camera.position.set(-20,6,-40);camera.lookAt(0,6,-7);return capture('Reverse side of paired leaf surfaces');},
 async winter(){weather(15,.8,.8);return capture('Snow response on paired surfaces');},
 dispose(){for(const p of pairs)p.paired.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();ground.geometry.dispose();ground.material.dispose();owner.dispose();renderer.dispose();}
};window.__ready=true;
