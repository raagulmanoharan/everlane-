// Diagnostic only: existing production textures on simple test geometry.
// These images are material-contract evidence, never gameplay screenshots.
import * as THREE from 'three/webgpu';
import {createPostProcessing} from '/src/postprocessing.js';
import {installHeightFog} from '/src/atmosphere.js';
import {createGameRenderer, rendererDiagnostics} from '/src/render/runtime.js';
import {applyStructuralSampling, applyAuthoredWeathering, applyRelief, applySnow} from '/src/render/surface-nodes.js';
import {inspectRenderResources} from '/src/render/resource-audit.js';
import {createScenicSky} from '/src/sky.js';
import {createWaterMaterial,createWaterUniforms,bindWaterSky,createBasinWaterGeometry,updateWaterWeather,disposeWaterUniforms} from '/src/water-material.js';
import {configureGround,configureRoad,configureAuxiliarySurfaces,updateSurfaceWeather} from '/src/surfaces.js';
import {createRockWeatheringTexture} from '/src/rock-weathering.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {Vegetation} from '/src/vegetation.js';
import {BotanicalMaterial} from '/src/render/vegetation-nodes.js';
import {configureGrassCover} from '/src/grass-cover.js';
import {createGroundcoverBlades} from '/src/groundcover-detail.js';
import {loadEZGrass} from '/src/ez-grass.js';

const renderer=await createGameRenderer({width:960,height:540});
document.body.append(renderer.domElement);
const shaderEvidence=[];
renderer.debug.onNodeBuilderCreated=(builder,object)=>{const build=builder.build.bind(builder);builder.build=(...args)=>{const result=build(...args);if(object.material?.isNodeMaterial)shaderEvidence.push({name:object.material.name,fragment:builder.fragmentShader,vertex:builder.vertexShader});return result;};};
const scene=new THREE.Scene();scene.background=new THREE.Color('#303a43');
const camera=new THREE.PerspectiveCamera(42,960/540,.1,120);
camera.position.set(9,7,12);camera.lookAt(0,.7,0);
scene.add(new THREE.HemisphereLight(0xb5c8df,0x282b21,2));
const key=new THREE.DirectionalLight(0xf0d7ac,3);key.position.set(-5,5,0);scene.add(key);
const loader=new THREE.TextureLoader(),wetness={value:0},snow={value:0};
const maps=await Promise.all(['color','normal','surface'].map(name=>loader.loadAsync('/assets/road-pbr/'+name+'.webp')));
for(const t of maps){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;}
maps[0].colorSpace=THREE.SRGBColorSpace;
const samples=[];
for(let i=0;i<5;i++){
  const material=new THREE.MeshPhysicalNodeMaterial({color:0x878a82,roughness:.8,metalness:i===3?.65:0,map:maps[0],normalMap:maps[1],roughnessMap:maps[2],normalScale:new THREE.Vector2(.7,.7),clearcoat:.12});
  applyStructuralSampling(material);
  applyAuthoredWeathering(material,['concrete','plaster','gravel','steel','paint'][i],wetness);
  applyRelief(material,['masonry','plaster','wood','metal','print'][i],wetness);
  applySnow(material,snow);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.6,2.4,1.6),material);mesh.position.set((i-2)*2.1,1.2,0);scene.add(mesh);samples.push(material);
}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(24,24),samples[0].clone());ground.rotation.x=-Math.PI/2;ground.position.y=-.02;scene.add(ground);

// Known alpha cutout checks composition keeps texture alpha instead of turning
// foliage cards into opaque rectangles. This diagnostic mask is not a game asset.
const bytes=new Uint8Array([255,255,255,0,255,255,255,255,255,255,255,255,255,255,255,0]);
const alpha=new THREE.DataTexture(bytes,2,2);alpha.needsUpdate=true;alpha.magFilter=THREE.NearestFilter;
const leaf=new THREE.MeshStandardNodeMaterial({color:0x254c2c,map:alpha,alphaTest:.5,side:THREE.DoubleSide});
applyRelief(leaf,'wood',wetness);
const card=new THREE.Mesh(new THREE.PlaneGeometry(2,2),leaf);card.position.set(0,2,-3);scene.add(card);

async function frame(state){
  wetness.value=state==='wet'?1:0;snow.value=state==='snow'?1:0;
  renderer.render(scene,camera);
  const image=await renderer.userData.runtime.capture();
  return {image,renderer:rendererDiagnostics(renderer),resources:inspectRenderResources(scene),state};
}
window.__materials={frame,dispose(){scene.traverse(o=>{o.geometry?.dispose();});for(const m of samples)m.dispose();ground.material.dispose();leaf.dispose();alpha.dispose();for(const t of maps)t.dispose();renderer.dispose();}};
window.__materials.clouds=async()=>{
  for(const child of scene.children)if(child.isMesh)child.visible=false;
  const sky=await createScenicSky(scene,{renderer,seed:'evergreen'});
  camera.far=4000;camera.updateProjectionMatrix();camera.position.set(0,1.7,0);camera.lookAt(0,90,-500);
  renderer.render(scene,camera);
  const image=await renderer.userData.runtime.capture();
  const result={image,renderer:rendererDiagnostics(renderer),state:sky.userData.clouds};
  window.__cloudSky=sky;return result;
};
window.__materials.water=async()=>{
  const uniforms=createWaterUniforms(),material=createWaterMaterial(uniforms);
  bindWaterSky(uniforms,window.__cloudSky.material.uniforms);
  updateWaterWeather(uniforms,{elapsed:123,wind:.4,rainIntensity:.2});
  const water=new THREE.Mesh(createBasinWaterGeometry(90,90),material);scene.add(water);
  camera.position.set(0,3,30);camera.lookAt(0,0,-60);
  renderer.render(scene,camera);const image=await renderer.userData.runtime.capture();
  const result={image,renderer:rendererDiagnostics(renderer),state:{kind:'Existing shared dielectric water material',waves:material.userData.water.waves}};
  scene.remove(water);water.geometry.dispose();material.dispose();disposeWaterUniforms(uniforms);window.__cloudSky.userData.disposeClouds();return result;
};
window.__materials.surfaces=async()=>{
  const asset=async name=>{const t=await loader.loadAsync('/assets/'+name);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;};
  const [grassTexture,rockTexture,gravelTexture,forestTexture]=await Promise.all(['meadow-turf.jpg','rock-face.jpg','road-gravel.jpg','forest-floor.jpg'].map(asset));
  const world={county:true,seed:123,grassTexture,rockTexture,gravelTexture,forestTexture,
    rockWeatheringTexture:createRockWeatheringTexture(123),roadPBR:{color:maps[0],normal:maps[1],surface:maps[2]},roadRange:new THREE.Vector2(-1024,4),
    roadLookup:new THREE.DataTexture(new Float32Array([0,0,0,8.1]),1,1,THREE.RGBAFormat,THREE.FloatType),
    terrainMaterial:new THREE.MeshStandardNodeMaterial({color:0xe1e3d8,roughness:.94}),
    roadMaterial:new THREE.MeshPhysicalNodeMaterial({color:0xbabcc0,roughness:.88,clearcoat:.55}),
    vergeMaterial:new THREE.MeshStandardNodeMaterial({color:0xa59c7e,roughness:1}),
    paintMaterial:new THREE.MeshStandardNodeMaterial({color:0xd3d0b8,roughness:.95})};
  world.roadLookup.needsUpdate=true;
  configureGround(world,world.terrainMaterial);configureRoad(world);configureAuxiliarySurfaces(world);
  updateSurfaceWeather(world,{wetness:.8,snowBlend:0,gloomy:true,rainIntensity:.2,elapsed:123});
  const meshes=[];
  for(const [i,m]of [world.terrainMaterial,world.roadMaterial,world.vergeMaterial,world.paintMaterial].entries()){
    const g=new THREE.PlaneGeometry(5,32,12,32);g.rotateX(-Math.PI/2);
    const p=g.attributes.position,road=new Float32Array(p.count*2),stripe=new Float32Array(p.count*2);
    for(let v=0;v<p.count;v++){road[v*2]=p.getX(v)+(i===0?22:i===2?9:0);road[v*2+1]=i===0?.4:8.1;stripe[v*2]=p.getX(v)+2.5;stripe[v*2+1]=5;}
    g.setAttribute('surfaceRoad',new THREE.BufferAttribute(road,2));g.setAttribute('stripeSpan',new THREE.BufferAttribute(stripe,2));
    const mesh=new THREE.Mesh(g,m);mesh.position.x=(i-1.5)*5.1;scene.add(mesh);meshes.push(mesh);
  }
  const hdr=await new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr'),pmrem=new THREE.PMREMGenerator(renderer),probe=pmrem.fromEquirectangular(hdr);scene.environment=probe.texture;scene.environmentIntensity=.22;
  camera.position.set(8,4.5,14);camera.lookAt(0,0,-3);
  renderer.render(scene,camera);const image=await renderer.userData.runtime.capture();
  const result={image,renderer:rendererDiagnostics(renderer),state:{kind:'Production terrain/road/verge/paint shaders on diagnostic panels'}};
  scene.environment=null;probe.dispose();pmrem.dispose();hdr.dispose();for(const mesh of meshes){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
  for(const t of [grassTexture,rockTexture,gravelTexture,forestTexture,world.rockWeatheringTexture,world.roadLookup])t.dispose();return result;
};
window.__materials.vegetation=async()=>{
  const vegetation=new Vegetation(scene,{seed:123});await vegetation.ready;
  vegetation.setTrees([
    {id:'gate-oak-a',preset:'Oak Large',wx:-6,y:0,wz:-4,scale:1,rotation:.3,height:11},
    {id:'gate-oak-b',preset:'Oak Large',wx:6,y:0,wz:-8,scale:1,rotation:2,height:13},
    {id:'gate-pine',preset:'Pine Large',wx:0,y:0,wz:-14,scale:1,rotation:.8,height:15},
  ]);await vegetation.settled();
  vegetation.update(new THREE.Vector3(),12,{elapsed:12,gloomy:true,snowBlend:0,daylight:.55,wetness:.8,wind:.4});
  const grassWorld={surfaceUniforms:{surfaceWetness:{value:.8},surfaceSnow:{value:0},surfaceSummer:{value:0},surfaceAutumn:{value:0}}},meshes=[];
  const atlas=await loadEZGrass();
  for(const detail of [false,true]){
    const material=new BotanicalMaterial({map:detail?null:atlas.map,alphaTest:detail?0:.38,side:THREE.DoubleSide,roughness:.88});
    material.userData.grassUniforms={time:{value:12},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.25}};
    configureGrassCover(grassWorld,{material,detail});
    const geometry=detail?createGroundcoverBlades():atlas.geometry.clone(),mesh=new THREE.InstancedMesh(geometry,material,500);
    for(let i=0;i<500;i++){
      const x=(i%25-12)*.72,z=(Math.floor(i/25)-10)*.75;
      mesh.setMatrixAt(i,new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),i*2.3999),new THREE.Vector3(2.2,.7,2.2)));
      mesh.setColorAt(i,new THREE.Color(.12,.15,.24));
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.frustumCulled=false;scene.add(mesh);meshes.push(mesh);
  }
  ground.visible=true;camera.position.set(14,4,24);camera.lookAt(0,5,-5);renderer.render(scene,camera);
  const image=await renderer.userData.runtime.capture();
  const result={image,renderer:rendererDiagnostics(renderer),state:vegetation.state,resources:inspectRenderResources(scene)};
  vegetation.dispose();for(const mesh of meshes){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}ground.visible=false;return result;
};
window.__materials.pipeline=async()=>{
  for(const child of scene.children)if(child.isMesh)child.visible=true;
  camera.position.set(9,7,12);camera.lookAt(0,.7,0);camera.far=120;camera.updateProjectionMatrix();
  scene.fog=new THREE.FogExp2('#53616c',.015);installHeightFog(scene);
  key.castShadow=true;key.shadow.mapSize.set(512,512);key.shadow.camera.far=80;
  for(const child of scene.children)if(child.isMesh)child.castShadow=child.receiveShadow=true;
  const post=createPostProcessing(renderer,scene,camera,{width:960,height:540,sun:key});post.setVolumeEnabled(true);
  post.update(0,{daylight:.5,weatherAmount:.8,wetness:.9,mist:.65,mood:.7,snowBlend:0,elapsed:123});post.render(0);
  const image=await renderer.userData.runtime.capture(),result={image,renderer:rendererDiagnostics(renderer),post:post.state,shaders:shaderEvidence,debug:await post.debugCaptures()};
  post.dispose();return result;
};
window.__ready=true;
