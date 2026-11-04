// Native EZ Tree views and physical snow masks. Bake to an isolated output
// directory first; only admit reviewed PNGs into the game asset directory.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const output=process.env.FOREST_BAKE_OUT||'public/assets',base=process.env.FOREST_BAKE_URL||'http://127.0.0.1:5173';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();page.setDefaultTimeout(600000);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e);});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());else if(m.text().startsWith('BAKED'))console.log(m.text());});
  await page.route('**/forest-bake',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><script type="module">
import * as THREE from '/node_modules/three/build/three.module.js';
import {generateBotanical} from '/src/botanical-geometry.js';
import {variation} from '/src/botanical-plan.js';
import {botanicalGeometry,loadBotanicalTextures} from '/src/botanical-runtime.js';
import {FOREST_ATLAS,forestAtlasEntries} from '/src/forest-atlas.js';
import {Environment} from '/src/environment.js';
import {Vegetation} from '/src/vegetation.js';
import {HDRLoader} from '/node_modules/three/examples/jsm/loaders/HDRLoader.js';
const spec=FOREST_ATLAS,tile=spec.tileSize,width=spec.columns*tile,height=spec.rows*tile;
const textures=await loadBotanicalTextures(),renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(tile,tile);renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
const canvas=()=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c;};
const color=canvas(),traits=canvas(),cc=color.getContext('2d'),tc=traits.getContext('2d');
// Bake the game's own overcast irradiance, normals and canopy occlusion. An
// unrelated studio hemisphere made the reserve much darker than native trees.
const scene=new THREE.Scene(),environment=new Environment(scene,'evergreen');
for(const child of [...scene.children])if(!child.isLight)scene.remove(child);
environment.setState({elapsed:13320,solarElapsed:13320,weatherAmount:.29,wetness:.86,mist:.78,cloudCover:.957,mood:.86,wind:.3,snowBlend:0});
scene.background=null;scene.fog=null;
const pmrem=new THREE.PMREMGenerator(renderer),hdr=await new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr'),environmentMap=pmrem.fromEquirectangular(hdr);hdr.dispose();pmrem.dispose();
scene.environment=environmentMap.texture;scene.environmentIntensity=.012+.28-.29*.06;scene.environmentRotation.y=3.8;
const uniforms={vegTime:{value:0},vegRevealTime:{value:1000000},vegWind:{value:0},vegDaylight:{value:1},vegWetness:{value:0},vegVehicle:{value:new THREE.Vector3(999,0,999)},vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(110,150)},vegFadeRange:{value:new THREE.Vector2(170,210)},vegSeason:{value:new THREE.Color(1,1,1)},vegRetention:{value:1},vegAutumn:{value:0},vegSnow:{value:0}};
const vegetation=Object.assign(Object.create(Vegetation.prototype),{uniforms,materials:new Map(),textures});
const camera=new THREE.OrthographicCamera(-6,6,6,-6,.1,100),entries=[];
function nativeMaterial(data,leaves){
 const m=vegetation.material(data,leaves,true).clone();
 vegetation.shader(m,{leaves,high:null,evergreen:data.leafType==='pine',species:data.leafType});return m;
}
function traitMaterial(data,leaves){
 const m=nativeMaterial(data,leaves),prior=m.onBeforeCompile;
 m.customProgramCacheKey=()=>['tree-trait-v2',leaves,data.leafType].join(':');
 m.onBeforeCompile=s=>{
  prior(s);
  s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>','diffuseColor.rgb=vec3(.83,.87,.87);foliageSnow=1.;\\n#include <lights_physical_fragment>');
  const mask=leaves?'smoothstep(.12,.70,normalize(vLeafSnowNormal).y*(gl_FrontFacing?1.:-1.))*mix(.18,1.,vCanopyExposure)':'smoothstep(.18,.82,normalize(vVegWorldNormal).y)';
  const amount=leaves?(data.leafType==='pine'?'.96':'.62'):'.80';
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','float snowMask='+mask+';snowMask*=.85+.15*sin(vVegLocal.x*7.1+sin(vVegLocal.z*5.3))*sin(vVegLocal.y*9.2);snowMask*='+amount+';gl_FragColor=vec4(snowMask,'+(leaves?'1.':'0.')+',dot(outgoingLight,vec3(.2126,.7152,.0722)),1.);').replace('#include <tonemapping_fragment>','').replace('#include <colorspace_fragment>','');
 };return m;
}
for(const entry of forestAtlasEntries()){
 const data=generateBotanical(variation(entry.preset,entry.seed)),group=new THREE.Group(),pine=data.leafType==='pine';
 const bark=new THREE.Mesh(botanicalGeometry(data.bark),nativeMaterial(data,false));
 const foliage=new THREE.Mesh(botanicalGeometry(data.foliage),nativeMaterial(data,true));
 const originals=[bark.material,foliage.material],masks=[traitMaterial(data,false),traitMaterial(data,true)];
 group.add(bark,foliage);scene.add(group);
 for(let view=0;view<spec.views;view++){
  const angle=view*Math.PI/2;camera.position.set(Math.sin(angle)*25,5,Math.cos(angle)*25);camera.lookAt(0,5,0);
  bark.material=originals[0];foliage.material=originals[1];renderer.clear();renderer.render(scene,camera);cc.drawImage(renderer.domElement,(entry.variant*4+view)*tile,entry.row*tile);
  bark.material=masks[0];foliage.material=masks[1];renderer.clear();renderer.render(scene,camera);tc.drawImage(renderer.domElement,(entry.variant*4+view)*tile,entry.row*tile);
 }
 entries.push({...entry,leafCount:data.leafCount,triangles:(data.bark.index.length+data.foliage.index.length)/3});
 scene.remove(group);bark.geometry.dispose();foliage.geometry.dispose();for(const m of [...originals,...masks])m.dispose();console.log('BAKED '+entry.preset+' '+entry.variant);
 await new Promise(r=>setTimeout(r,0));
}
const colorBytes=cc.getImageData(0,0,width,height).data,traitBytes=tc.getImageData(0,0,width,height).data;
let opaque=0,leafPixels=0,darkSnowMask=0,snowCovered=0,alphaMismatch=0;
for(let i=0;i<colorBytes.length;i+=4){if(Math.abs(colorBytes[i+3]-traitBytes[i+3])>2)alphaMismatch++;if(colorBytes[i+3]>200){opaque++;if(traitBytes[i+1]>127){leafPixels++;if(traitBytes[i]<8)darkSnowMask++;if(traitBytes[i]>50)snowCovered++;}}}
window.result={color:color.toDataURL('image/png').split(',')[1],traits:traits.toDataURL('image/png').split(',')[1],entries,spec,diagnostics:{opaque,leafPixels,darkSnowMask,snowCovered,alphaMismatch}};
renderer.dispose();environmentMap.dispose();for(const t of Object.values(textures))t.dispose();
</script>`}));
  await page.goto(base+'/forest-bake');await page.waitForFunction(()=>window.result);
  if(errors.length)throw Error(errors.join('\n'));
  const result=await page.evaluate(()=>window.result);fs.mkdirSync(output,{recursive:true});
  const hashes={};for(const [key,file] of [['color','forest-impostors.png'],['traits','forest-impostor-traits.png']]){const bytes=Buffer.from(result[key],'base64');fs.writeFileSync(path.join(output,file),bytes);hashes[file]=crypto.createHash('sha256').update(bytes).digest('hex');}
  const {spec}=result,width=spec.columns*spec.tileSize,height=spec.rows*spec.tileSize;
  const mipLevels=[];for(let w=width,h=height;;w=Math.max(1,w>>1),h=Math.max(1,h>>1)){mipLevels.push({width:w,height:h,bytes:w*h*4*2});if(w===1&&h===1)break;}
  const record={source:'Vendored EZ Tree release/v2.0.0 (MIT)',lighting:'Production overcast Environment + HDR; dry native materials, directional snow lighting',...spec,width,height,entries:result.entries,diagnostics:result.diagnostics,hashes,formats:{color:'RGBA8 sRGB + mipmaps',traits:'RGBA8 linear + mipmaps; R physical exposed snow, G foliage, B snow irradiance'},textureBytesBase:width*height*4*2,textureBytesWithMipmaps:mipLevels.reduce((n,m)=>n+m.bytes,0),mipLevels,shaderSamplesPerFragment:4,generatedAt:new Date().toISOString()};
  fs.writeFileSync(path.join(output,'forest-impostors.json'),JSON.stringify(record,null,2));console.log(JSON.stringify(record.diagnostics));console.log('Baked',record.entries.length,'tree variants ×4 views to',output);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
