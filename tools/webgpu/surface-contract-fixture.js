// GPU channel measurements on diagnostic panels, never a gameplay render.
import * as THREE from 'three/webgpu';
import {vec4,normalize} from 'three/tsl';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {MeshPhysicalNodeMaterial} from '/src/render/materials.js';
import {configureRoad} from '/src/surfaces.js';
import {createPavementMaterials} from '/src/pavement-materials.js';
const renderer=await createGameRenderer({width:512,height:512});document.body.append(renderer.domElement);renderer.toneMapping=THREE.NoToneMapping;
const scene=new THREE.Scene();scene.background=new THREE.Color(0);const camera=new THREE.OrthographicCamera(-6,6,6,-6,.1,100);camera.position.set(0,20,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);
const target=new THREE.RenderTarget(128,128,{type:THREE.FloatType});
const u={surfaceWetness:{value:0},surfaceSnow:{value:0},surfaceRain:{value:0},surfaceTime:{value:12}},loader=new THREE.TextureLoader();
const maps=await Promise.all(['color','normal','surface'].map(name=>loader.loadAsync('/assets/road-pbr/'+name+'.webp')));
for(const t of maps){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;}maps[0].colorSpace=THREE.SRGBColorSpace;
const shoulder=await loader.loadAsync('/assets/road-gravel.jpg');shoulder.colorSpace=THREE.SRGBColorSpace;shoulder.wrapS=shoulder.wrapT=THREE.RepeatWrapping;
const lookup=new THREE.DataTexture(new Float32Array([0,0,0,8.1]),1,1,THREE.RGBAFormat,THREE.FloatType);lookup.needsUpdate=true;
const pavements=createPavementMaterials(u,{asphaltMaps:{color:maps[0],normal:maps[1],surface:maps[2]}}),road=new MeshPhysicalNodeMaterial({color:0xbabcc0,roughness:.88,clearcoat:.55});
configureRoad({roadMaterial:road,roadPBR:{color:maps[0],normal:maps[1],surface:maps[2]},pavements,surfaceUniforms:u,gravelTexture:shoulder,roadLookup:lookup,roadRange:new THREE.Vector2(-1024,4)});
const g=new THREE.PlaneGeometry(12,12,8,8);g.rotateX(-Math.PI/2);const p=g.attributes.position,lanes=new Float32Array(p.count*2);for(let i=0;i<p.count;i++)lanes.set([p.getX(i),8.1],i*2);g.setAttribute('surfaceRoad',new THREE.BufferAttribute(lanes,2));
const mesh=new THREE.Mesh(g,road);scene.add(mesh);
const assert=(ok,message)=>{if(!ok)throw Error(message);};
async function measure(material,wet,snow,channel='finish'){
 u.surfaceWetness.value=wet;u.surfaceSnow.value=snow;
 material.outputNode=channel==='normal'?vec4(normalize(material.normalNode).mul(.5).add(.5),1):vec4(material.roughnessNode,material.clearcoatNode,material.clearcoatRoughnessNode,1);material.needsUpdate=true;mesh.material=material;
 renderer.setRenderTarget(target);renderer.render(scene,camera);
 const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,128,128),sum=[0,0,0],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<pixels.length;i+=4)for(let c=0;c<3;c++){const v=pixels[i+c];assert(Number.isFinite(v),'surface channel contains nonfinite pixels');sum[c]+=v;min[c]=Math.min(min[c],v);max[c]=Math.max(max[c],v);}
 return {mean:sum.map(v=>v/(pixels.length/4)),min,max};
}
window.__materials={async contracts(){
 const result={};
 for(const [name,m]of [['road',road],['concrete',pavements.concrete],['asphalt',pavements.asphalt]]){
  const dry=await measure(m,0,0),wet=await measure(m,1,0),snow=await measure(m,1,1),normal=await measure(m,.8,0,'normal');
  assert(wet.mean[0]<dry.mean[0],name+' must become smoother when wet');assert(dry.max[1]<1e-5,name+' cannot retain a wet clearcoat when dry');assert(wet.mean[1]>0,name+' wet clearcoat is missing');assert(snow.mean[1]<wet.mean[1]*.8,name+' snow must suppress the wet coat while retaining exposed damp patches');assert(snow.mean[0]>wet.mean[0],name+' snow must be rougher than wet surface');
  assert(wet.max[0]-wet.min[0]>.05,name+' roughness cannot be uniform');assert(normal.max[0]-normal.min[0]>.002||normal.max[1]-normal.min[1]>.002,name+' normal relief cannot be flat');
  result[name]={dry,wet,snow,normal};
 }
 renderer.setRenderTarget(null);renderer.render(scene,camera);
 return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),state:{kind:'Actual GPU evaluations of production finish and normal nodes on panels, not game fidelity',channels:'finish RGB = roughness, clearcoat, clearcoat roughness',results:result}};
},dispose(){g.dispose();road.dispose();pavements.dispose();for(const t of [...maps,shoulder,lookup])t.dispose();target.dispose();renderer.dispose();}};
window.__ready=true;
