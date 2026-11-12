// Production road shader on a diagnostic strip; these are not gameplay captures.
import * as THREE from 'three/webgpu';
import {vec4,positionWorld} from 'three/tsl';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {configureRoad,updateSurfaceWeather} from '/src/surfaces.js';
import {pooledWater,live} from '/src/render/surface-nodes.js';

const renderer=await createGameRenderer({width:640,height:360});document.body.append(renderer.domElement);
const loader=new THREE.TextureLoader();
const maps=await Promise.all(['color','normal','surface'].map(n=>loader.loadAsync('/assets/road-pbr/'+n+'.webp')));
const gravel=await loader.loadAsync('/assets/road-gravel.jpg');
for(const t of [...maps,gravel]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;}
maps[0].colorSpace=gravel.colorSpace=THREE.SRGBColorSpace;
const hdr=await new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr');
const pmrem=new THREE.PMREMGenerator(renderer),probe=pmrem.fromEquirectangular(hdr);
const scene=new THREE.Scene();scene.background=new THREE.Color('#303943');scene.environment=probe.texture;scene.environmentIntensity=.22;
const camera=new THREE.PerspectiveCamera(58,640/360,.045,500);camera.position.set(1.8,1.65,8);camera.lookAt(1.8,0,-24);
const sky=new THREE.HemisphereLight(0xb5c8df,0x282b21,.7),key=new THREE.DirectionalLight(0xbcc8da,.4);key.position.set(-20,40,-30);scene.add(sky,key);
const material=new THREE.MeshPhysicalNodeMaterial({color:0xbabcc0,roughness:.88,clearcoat:.55});
const lookup=new THREE.DataTexture(new Float32Array([0,0,0,8.1]),1,1,THREE.RGBAFormat,THREE.FloatType);lookup.needsUpdate=true;
const world={roadPBR:{color:maps[0],normal:maps[1],surface:maps[2]},roadRange:new THREE.Vector2(-1024,4),roadLookup:lookup,roadMaterial:material,gravelTexture:gravel};
configureRoad(world);updateSurfaceWeather(world,{wetness:.9,snowBlend:0,gloomy:true,rainIntensity:.2,elapsed:123});
const geometry=new THREE.PlaneGeometry(16.2,120,1,1);geometry.rotateX(-Math.PI/2);geometry.translate(0,0,-50);
const road=new Float32Array(geometry.attributes.position.count*2);
for(let i=0;i<geometry.attributes.position.count;i++){road[i*2]=geometry.attributes.position.getX(i);road[i*2+1]=8.1;}
geometry.setAttribute('surfaceRoad',new THREE.BufferAttribute(road,2));const mesh=new THREE.Mesh(geometry,material);scene.add(mesh);
const coat=material.clearcoatNode,specular=material.specularIntensityNode;
const albedo=new THREE.MeshBasicNodeMaterial({color:material.color});albedo.normalScale=material.normalScale;albedo.colorNode=vec4(material.colorNode.rgb,1);
const mask=new THREE.MeshBasicNodeMaterial();mask.colorNode=vec4(pooledWater(positionWorld.xz,live(world.surfaceUniforms.surfaceWetness),live(world.surfaceUniforms.surfaceSnow)).toVec3(),1);mask.toneMapped=false;
const lamp=new THREE.SpotLight(0xffe5bc,1750,155,.60,.94,2);lamp.position.set(1.8,.65,7);lamp.target.position.set(1.8,0,-28);scene.add(lamp,lamp.target);lamp.visible=false;
async function shot(){renderer.render(scene,camera);return renderer.userData.runtime.capture();}
window.__materials={async diagnostic(){
 const debug={};debug.full=await shot();scene.environmentIntensity=0;debug.noEnvironment=await shot();scene.environmentIntensity=.22;
 material.clearcoatNode=null;material.clearcoat=0;material.needsUpdate=true;debug.noCoat=await shot();material.clearcoatNode=coat;material.clearcoat=.55;material.needsUpdate=true;
 material.specularIntensityNode=null;material.specularIntensity=0;material.needsUpdate=true;debug.noBaseSpecular=await shot();material.specularIntensityNode=specular;material.specularIntensity=1;material.needsUpdate=true;
 mesh.material=albedo;debug.albedo=await shot();mesh.material=mask;debug.pooledWater=await shot();mesh.material=material;
 updateSurfaceWeather(world,{wetness:0,snowBlend:0,gloomy:true});debug.dry=await shot();
 updateSurfaceWeather(world,{wetness:.9,snowBlend:1,gloomy:true});debug.snow=await shot();
 updateSurfaceWeather(world,{wetness:.9,snowBlend:0,gloomy:true,rainIntensity:.2,elapsed:123});
 sky.intensity=.08;key.intensity=.03;scene.environmentIntensity=.012;debug.nightUnlit=await shot();lamp.visible=true;debug.night=await shot();
 return {image:debug.full,debug,renderer:rendererDiagnostics(renderer),state:{kind:'Production wet road material isolation, not gameplay',wetness:.9,snow:0}};
},dispose(){geometry.dispose();for(const m of [material,albedo,mask])m.dispose();for(const t of [...maps,gravel,lookup,hdr])t.dispose();probe.dispose();pmrem.dispose();renderer.dispose();}};
window.__ready=true;
