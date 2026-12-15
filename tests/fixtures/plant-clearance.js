import * as THREE from 'three/webgpu';
import {loadEZGrass} from '../../src/ez-grass.js';
import {configureGrassCover} from '../../src/grass-cover.js';
import {BotanicalMaterial,configureBotanicalMaterial} from '../../src/render/vegetation-nodes.js';
import {setVehicleRight} from '../../src/render/plant-clearance.js';

// Isolate actual production vertex programs. Render a side elevation of one
// tall tuft, leaving both the camera and plant fixed as the vehicle moves.
export async function checkClearance(){
 const renderer=new THREE.WebGPURenderer();
 await renderer.init();
 if(!renderer.backend.isWebGPUBackend)throw Error('WebGPU required');
 const target=new THREE.RenderTarget(192,192);
 renderer.setRenderTarget(target);
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.05,10);
 scene.add(new THREE.HemisphereLight(0xffffff,0xdddddd,3));
 const {geometry,map}=await loadEZGrass(),at=new THREE.Vector3(-8210,36,-21382);
 const u={vegVehicle:{value:at.clone()},vegRight:{value:new THREE.Vector2(1,0)},vegAnchor:{value:at.clone()},
   vegWind:{value:.5},vegTime:{value:2},vegLodRange:{value:new THREE.Vector2(44,66)},vegFadeRange:{value:new THREE.Vector2(114,152)},
   vegSnow:{value:0},vegWetness:{value:.8},vegAutumn:{value:.2}};
 const weather={surfaceSnow:u.vegSnow,surfaceWetness:u.vegWetness,surfaceAutumn:u.vegAutumn,surfaceSummer:{value:0}};
 const world={grassViewer:{value:at.clone()},vegetation:{uniforms:u},surfaceUniforms:weather};
 const samples={};
 // Measure only above the sill. The ground and flattened blades are outside
 // the test volume. The third case puts the rear over the plant, off-centre.
 camera.position.copy(at).add(new THREE.Vector3(0,1,4));camera.lookAt(at.clone().add(new THREE.Vector3(0,1,0)));
 for(const kind of ['groundcover','understory']){
   const material=new BotanicalMaterial({map,side:THREE.DoubleSide,alphaTest:.36});
   if(kind==='groundcover'){
     material.userData.grassUniforms={windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:u.vegWind,time:u.vegTime};
     configureGrassCover(world,{material});
   }else configureBotanicalMaterial(material,u,{plant:true,leaves:false,high:true});
   const mesh=new THREE.InstancedMesh(geometry,material,1);mesh.frustumCulled=false;
   mesh.setMatrixAt(0,new THREE.Matrix4().makeScale(1,3,1).setPosition(at));scene.add(mesh);
   const row=samples[kind]=[];
   for(const [yaw,x,z] of [[0,5,0],[0,0,0],[0,.8,1.9],[Math.PI/2,1.88,0],[Math.PI/4,1.24,1.24],[0,5,0]]){
     const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
     setVehicleRight(u.vegRight.value,rotation);
     u.vegVehicle.value.copy(at).add(new THREE.Vector3(x,0,z));
     renderer.render(scene,camera);
     const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,192,192);
     let green=0;
     for(let i=0;i<192*160*4;i+=4)if(pixels[i+1]>1)green++;
     row.push(green);
   }
   scene.remove(mesh);mesh.dispose();material.dispose();
 }
 geometry.dispose();map.dispose();target.dispose();renderer.dispose();
 return samples;
}
