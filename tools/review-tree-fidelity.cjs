// Diagnostic specimens rendered with the production foliage shaders and HDR.
// These are isolated renderer captures, not substituted for the ten game views.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path');
const dir='artifacts/fidelity-execution-2026-11-04',base=process.env.TREE_REVIEW_URL||'http://127.0.0.1:5407';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:480},deviceScaleFactor:1}),errors=[];page.setDefaultTimeout(300000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  for(const file of ['forest-impostors.png','forest-impostor-traits.png'])await page.route('**/assets/'+file,r=>r.fulfill({contentType:'image/png',body:fs.readFileSync(path.join(dir,'tree-atlas',file))}));
  await page.route('**/tree-fidelity-probe',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>body{margin:0;background:#151c20}canvas{display:block;width:960px;height:480px}</style><script type="module">
import * as THREE from '/node_modules/three/build/three.module.js';
import {HDRLoader} from '/node_modules/three/examples/jsm/loaders/HDRLoader.js';
import {Environment} from '/src/environment.js';
import {Vegetation} from '/src/vegetation.js';
import {generateBotanical} from '/src/botanical-geometry.js';
import {variation} from '/src/botanical-plan.js';
import {botanicalGeometry,loadBotanicalTextures} from '/src/botanical-runtime.js';
import {forestAtlasEntries} from '/src/forest-atlas.js';
import {createForestImpostors} from '/src/forest-impostors.js';
import {createFernGeometry,createFernAtlas} from '/src/fern-geometry.js';
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(320,480);renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.AgXToneMapping;
const canvas=document.createElement('canvas');canvas.width=960;canvas.height=480;document.body.append(canvas);const ctx=canvas.getContext('2d');
const scene=new THREE.Scene(),environment=new Environment(scene,'evergreen');for(const child of [...scene.children])if(!child.isLight)scene.remove(child);const atmosphere=scene.fog,skyColor=scene.background;scene.fog=null;
const pmrem=new THREE.PMREMGenerator(renderer),hdr=await new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr'),env=pmrem.fromEquirectangular(hdr);hdr.dispose();pmrem.dispose();scene.environment=env.texture;scene.environmentRotation.y=3.8;
const camera=new THREE.PerspectiveCamera(48,320/480,.1,200);camera.position.set(0,5,25);camera.lookAt(0,5,0);
const uniforms={vegTime:{value:0},vegRevealTime:{value:1000000},vegWind:{value:0},vegDaylight:{value:1},vegWetness:{value:.86},vegVehicle:{value:new THREE.Vector3(999,0,999)},vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(110,150)},vegFadeRange:{value:new THREE.Vector2(170,210)},vegSeason:{value:new THREE.Color(1,1,1)},vegRetention:{value:1},vegAutumn:{value:0},vegSnow:{value:0}};
const vegetation=Object.assign(Object.create(Vegetation.prototype),{uniforms,materials:new Map(),textures:await loadBotanicalTextures()});
const world={scene,vegetation,seed:42},forest=createForestImpostors(world);await forest.ready;const card=scene.children.find(c=>c.name==='Instanced four-view forest'),attrs=card.geometry.attributes;
attrs.treeRoot.setXYZ(0,0,0,0);attrs.treeReady.setX(0,0);attrs.treeBorn.setXY(0,-1000000,-1000000);attrs.treeTint.setX(0,1);attrs.treeTier.setX(0,0);attrs.treeTransition.setX(0,0);card.geometry.instanceCount=1;
let groups=[];
function native(data,high){const group=new THREE.Group();for(const [key,leaves]of [['bark',false],['foliage',true]]){const material=vegetation.material(data,leaves,high);vegetation.shader(material,{leaves,high:null,evergreen:data.leafType==='pine',species:data.leafType});const mesh=new THREE.Mesh(botanicalGeometry(data[key]),material);group.add(mesh);}scene.add(group);return group;}
window.renderSpecimen=async(preset,snow=0,time=0)=>{
 for(const group of groups){scene.remove(group);group.traverse(m=>m.geometry?.dispose());}groups=[];
 const entry=forestAtlasEntries().find(e=>e.preset===preset&&e.variant===0),pair=generateBotanical(variation(entry.preset,entry.seed),'both');groups=[native(pair.full,true),native(pair.far,false)];
 attrs.treeShape.setXYZW(0,10,1,entry.index,0);for(const a of Object.values(attrs))if(a.isInstancedBufferAttribute)a.needsUpdate=true;
 scene.fog=atmosphere;scene.background=skyColor;environment.setState({elapsed:13320,solarElapsed:13320,weatherAmount:.29,wetness:.86,mist:.78,cloudCover:.957,mood:.86,wind:.3,snowBlend:snow});
 const state=environment.state;scene.fog=null;scene.background=null;scene.environmentIntensity=.012+state.daylight*(.28-state.weatherAmount*.06);uniforms.vegDaylight.value=state.daylight;uniforms.vegSnow.value=snow*.92;uniforms.vegTime.value=time;uniforms.vegRetention.value=1;
 const metrics=[];ctx.clearRect(0,0,960,480);
 for(let i=0;i<3;i++){groups.forEach((g,j)=>g.visible=i===j);card.visible=i===2;renderer.clear();renderer.render(scene,camera);ctx.drawImage(renderer.domElement,i*320,0);const pixels=ctx.getImageData(i*320,0,320,480).data;let total=0,count=0,max=0;for(let k=0;k<pixels.length;k+=4)if(pixels[k+3]>200){const l=.2126*pixels[k]+.7152*pixels[k+1]+.0722*pixels[k+2];total+=l;count++;max=Math.max(max,l);}metrics.push({representation:['full','medium','card'][i],pixels:count,meanLuma:total/count,maxLuma:max});}
 return {preset,snow,weather:state,metrics,gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true),triangles:{full:(pair.full.bark.index.length+pair.full.foliage.index.length)/3,medium:(pair.far.bark.index.length+pair.far.foliage.index.length)/3,card:2},canopyBytes:pair.full.foliage.canopy.byteLength,snowNormalBytes:pair.full.foliage.snowNormal.byteLength};
};
window.checkAtlasTiles=()=>{
 groups.forEach(g=>g.visible=false);uniforms.vegWind.value=0;uniforms.vegSnow.value=0;
 const size=128,target=new THREE.WebGLRenderTarget(size,size),pixels=new Uint8Array(size*size*4),actual=new Uint8Array(size*size),reference=new Uint8Array(size*size);
 const ortho=new THREE.OrthographicCamera(-6,6,6,-6,.1,100),material=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{atlas:{value:card.material.uniforms.atlas.value},tile:{value:new THREE.Vector2()}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform sampler2D atlas;uniform vec2 tile;void main(){float a=texture2D(atlas,(tile+clamp(vUv,.006,.994))/vec2(8.,12.)).a;if(a<.34)discard;gl_FragColor=vec4(1.);}'});
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(12,12).translate(0,5,0),material);scene.add(mesh);renderer.setRenderTarget(target);
 const capture=mask=>{renderer.clear();renderer.render(scene,ortho);renderer.readRenderTargetPixels(target,0,0,size,size,pixels);for(let p=0;p<mask.length;p++)mask[p]=pixels[p*4+3]>127?1:0;};
 const tiles=[];for(const e of forestAtlasEntries())for(let view=0;view<4;view++){
  const angle=view*Math.PI*.5;ortho.position.set(Math.sin(angle)*25,5,Math.cos(angle)*25);ortho.lookAt(0,5,0);mesh.rotation.y=angle;
  attrs.treeShape.setXYZW(0,10,1,e.index,0);attrs.treeShape.needsUpdate=true;material.uniforms.tile.value.set(e.variant*4+view,11-e.row);
  card.visible=true;mesh.visible=false;capture(actual);card.visible=false;mesh.visible=true;capture(reference);
  let covered=0,expected=0,mismatch=0;for(let p=0;p<actual.length;p++){covered+=actual[p];expected+=reference[p];mismatch+=actual[p]!==reference[p]?1:0;}
  tiles.push({preset:e.preset,variant:e.variant,view,covered,expected,mismatch});
 }
 renderer.setRenderTarget(null);scene.remove(mesh);mesh.geometry.dispose();material.dispose();target.dispose();return{tiles,gl:renderer.getContext().getError()};
};
window.compilePlants=()=>{
 groups.forEach(g=>g.visible=false);card.visible=false;uniforms.vegWind.value=.7;uniforms.vegTime.value=7;uniforms.vegSnow.value=.4;
 const bush=generateBotanical(variation('Bush 1',5713),'understory').full,parts=[];
 for(const [key,leaves]of [['bark',false],['foliage',true]])parts.push({geometry:botanicalGeometry(bush[key]),material:vegetation.material(bush,leaves,true,true)});
 const fernMap=createFernAtlas(),fern=new THREE.MeshStandardMaterial({map:fernMap,alphaTest:.35,side:THREE.DoubleSide,vertexColors:true});vegetation.shader(fern,{leaves:false,high:null,plant:true});const fernDepth=new THREE.MeshDepthMaterial({map:fernMap,alphaTest:.35,side:THREE.DoubleSide});vegetation.shader(fernDepth,{leaves:false,high:null,plant:true});fern.userData.windDepth=fernDepth;parts.push({geometry:createFernGeometry(73,true),material:fern});
 const standin=new THREE.MeshStandardMaterial({map:vegetation.textures['oak:leaf'],alphaTest:.38,side:THREE.DoubleSide});vegetation.shader(standin,{leaves:true,high:null,plant:true,plantHeight:10});const standinDepth=new THREE.MeshDepthMaterial({map:standin.map,alphaTest:.38,side:THREE.DoubleSide});vegetation.shader(standinDepth,{leaves:true,high:null,plant:true,plantHeight:10});standin.userData.windDepth=standinDepth;parts.push({geometry:new THREE.PlaneGeometry(10,10).translate(0,5,0),material:standin});
 const checks=[];for(const [index,p]of parts.entries()){
  const mesh=new THREE.InstancedMesh(p.geometry,p.material,2);mesh.setMatrixAt(0,new THREE.Matrix4());mesh.setMatrixAt(1,new THREE.Matrix4().makeScale(.7,.8,.9));mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);
  for(const depth of [false,true]){mesh.material=depth?p.material.userData.windDepth:p.material;renderer.render(scene,camera);checks.push({part:['shrub bark','shrub foliage','fern','shrub stand-in'][index],depth,gl:renderer.getContext().getError()});}
  scene.remove(mesh);p.geometry.dispose();
 }
 return{checks,programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
};window.ready=true;
</script>`}));
  await page.goto(base+'/tree-fidelity-probe');await page.waitForFunction(()=>window.ready);
  const result={renderer:'Chromium WebGL2 / SwiftShader',hardwarePerformanceMeasured:false,description:'Production foliage materials; actual overcast HDR/Environment lights; isolated full/medium/card specimens, no scene fog.',shots:[],errors};
  for(const preset of ['Oak Small','Ash Medium','Aspen Large','Pine Large'])for(const snow of [0,.85]){
   const state=await page.evaluate(({preset,snow})=>window.renderSpecimen(preset,snow),{preset,snow});
   const name=preset.toLowerCase().replaceAll(' ','-')+(snow?'-snow':'-wet'),file=path.join(dir,'trees-'+name+'.png');await page.screenshot({path:file});result.shots.push({...state,file});
  }
  result.atlasTiles=await page.evaluate(()=>window.checkAtlasTiles());
  result.plants=await page.evaluate(()=>window.compilePlants());
  fs.writeFileSync(path.join(dir,'agent-07-render-tests.json'),JSON.stringify(result,null,2));
  if(errors.length||result.shots.some(s=>s.gl||s.programs.some(p=>!p))||result.atlasTiles.gl||result.atlasTiles.tiles.some(t=>!t.expected||t.mismatch>t.expected*.01)||result.plants.checks.some(p=>p.gl)||result.plants.programs.some(p=>!p))throw Error(JSON.stringify({errors,badTiles:result.atlasTiles.tiles.filter(t=>!t.expected||t.mismatch>t.expected*.01)}));
  console.log(JSON.stringify(result.shots.map(s=>({preset:s.preset,snow:s.snow,metrics:s.metrics})),null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
