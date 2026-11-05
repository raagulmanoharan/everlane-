// Closeout component comparison. The before fixtures are the exact source
// snapshots saved under artifacts/fidelity-closeout-2026-11-05/vegetation/before.
// This renders production geometry, placement and shaders in a flat roadside.
// It is a component check, never a substitute for matched whole-world shots.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const label=process.env.GROUND_COMPONENT_LABEL||'render';if(!/^[\w-]+$/.test(label))throw Error('Unsafe ground-cover component label');
const folder='artifacts/fidelity-closeout-2026-11-05/vegetation/'+label,quick=process.env.GROUND_COMPONENT_QUICK==='1';
fs.mkdirSync(folder,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];let activeId='initialization';
 try{
  const page=await browser.newPage({viewport:{width:1200,height:750}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push({id:activeId,message:e.message}));page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text()))errors.push({id:activeId,message:m.text()});});
  await page.route('**/__groundcover_winter',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="module">
   import {checkGrassSnowNormals} from '/tests/grass-snow-probe.js';import {checkGrassWind} from '/tests/grass-wind-probe.js';
   import * as current from '/src/grass-cover.js';import {loadEZGrass} from '/src/ez-grass.js';import {createGroundcoverDetail} from '/src/groundcover-detail.js';
   import {installHeightFog,updateHeightFog} from '/src/atmosphere.js';import {installMaterialPatina} from '/src/material-patina.js';

   import * as baseline from '/artifacts/fidelity-closeout-2026-11-05/vegetation/before/grass-cover.js';import {loadEZGrass as baselineAsset} from '/artifacts/fidelity-closeout-2026-11-05/vegetation/before/ez-grass.js';import {createGroundcoverDetail as baselineDetail} from '/artifacts/fidelity-closeout-2026-11-05/vegetation/before/groundcover-detail.js';
   const entry=await fetch('/src/grass-cover.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   installHeightFog();installMaterialPatina();updateHeightFog(13321.6);
   const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1200,750);renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=.78;document.body.append(renderer.domElement);
   const scene=new THREE.Scene();scene.background=new THREE.Color('#5b656c');scene.fog=new THREE.FogExp2('#5b656c',.023);scene.add(new THREE.HemisphereLight(0xb8c5d4,0x333024,1.6));const sun=new THREE.DirectionalLight(0xcbd3d9,1.1);sun.position.set(-4,6,3);scene.add(sun);
   const camera=new THREE.PerspectiveCamera(58,1200/750,.05,180),height=3.12;camera.position.set(0,height,8);camera.lookAt(0,height-Math.tan(.2559)*20,-12);
   const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshStandardMaterial({color:0x939b9d,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.02;scene.add(ground);
   const road=new THREE.Mesh(new THREE.PlaneGeometry(10,180),new THREE.MeshStandardMaterial({color:0x313739,roughness:.8}));road.rotation.x=-Math.PI/2;road.position.y=-.015;scene.add(road);
   let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
   const terrain=new THREE.PlaneGeometry(64,64,16,16);terrain.rotateX(-Math.PI/2);
   const variants={};
   for(const [id,source,load,createDetail] of [['baseline',baseline,baselineAsset,baselineDetail],['candidate',current,loadEZGrass,createGroundcoverDetail]]){
    const asset=await load(),parent=new THREE.Group();scene.add(parent);
    const material=new THREE.MeshStandardMaterial({map:asset.map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.38,forceSinglePass:true,roughness:.88,envMapIntensity:.12});material.userData.grassUniforms={time:{value:13321.6},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.345717}};
    const world={size:64,seed:seed|0,matrix:new THREE.Matrix4(),county:{districts:{localLots:()=>[]}},preloading:true,grass:{material},surfaceUniforms:{surfaceSnow:{value:.8866601500431569*.92},surfaceWetness:{value:.8696956},surfaceAutumn:{value:0},surfaceSummer:{value:0}},roadCenter:()=>0,roadHalfWidth:()=>5,roadClearance:x=>Math.abs(x)-5,ruralFieldAt:()=>null,forestAt:()=>.3,groundcoverExcludes:()=>false,neighborhoodLaneAt:()=>0,waterAt:()=>false,liminalExcludes:()=>false,branchExcludes:()=>false,buildingInfluence:()=>false,nearbyLotsAt:()=>[],siteAt:()=>({active:false}),acquireGrass:n=>new THREE.InstancedMesh(asset.geometry,material,n),recycleGrass:()=>{}};
    source.configureGrassCover(world);world.grassViewer.value.copy(camera.position);
    const job=source.buildGrassCover(world,terrain,0,0);let next;do{next=job.next();}while(!next.done);const grass=next.value;parent.add(grass);parent.userData.grass=grass;
    const detail=createDetail?.(parent);if(detail){detail.add(world,parent);detail.update(camera.position);}
    variants[id]={parent,grass,detail,world};parent.visible=false;
   }
   window.capture=(id,snow=.8866601500431569,offset=0)=>{
    camera.position.set(0,height,8+offset);camera.lookAt(0,height-Math.tan(.2559)*20,-12+offset);
    ground.material.color.setHex(snow>.5?0x939b9d:0x252a20);
    for(const [key,v] of Object.entries(variants)){v.parent.visible=key===id;v.world.surfaceUniforms.surfaceSnow.value=snow*.92;v.world.grassViewer.value.copy(camera.position);if(key===id)v.detail?.update(camera.position);}
    renderer.render(scene,camera);const v=variants[id];return{id,snowBlend:snow,surfaceSnow:snow*.92,cameraHeight:height,downwardPitch:.2559,fov:camera.fov,offset,roots:v.grass.count,trianglesPerRoot:v.grass.geometry.index.count/3,detail:v.detail?.state||null,render:{...renderer.info.render},glError:renderer.getContext().getError()};
   };
   window.snowNormalCheck=checkGrassSnowNormals();window.windCheck=checkGrassWind();window.ready=true;
  </script>`}));
  await page.goto('http://127.0.0.1:5456/__groundcover_winter');await page.waitForFunction(()=>window.ready);
  const frames=[];
  for(const id of ['baseline','candidate']){activeId=id;const state=await page.evaluate(id=>capture(id),id);if(id!=='rejected')assert.equal(state.glError,0);frames.push(state);await page.screenshot({path:folder+'/'+id+'.png'});}
  activeId='candidate';
  for(const id of quick?['candidate']:['baseline','candidate'])for(const snow of [0,.8866601500431569])for(const offset of quick?[0]:[0,15]){activeId=id;const state=await page.evaluate(({id,snow,offset})=>capture(id,snow,offset),{id,snow,offset});assert.equal(state.glError,0);frames.push(state);await page.screenshot({path:folder+'/'+id+'-'+(snow?'winter':'wet')+'-'+offset+'.png'});}
  const unexpectedErrors=errors;const {snowNormalCheck,windCheck}=await page.evaluate(()=>({snowNormalCheck:window.snowNormalCheck,windCheck:window.windCheck}));assert.equal(snowNormalCheck.passed,true);assert.equal(windCheck.glError,0);
  assert.deepEqual(unexpectedErrors,[]);
  fs.writeFileSync(folder+'/render-check.json',JSON.stringify({scope:'Production grass placement/geometry/shaders with global height-fog and material-patina installers, flat roadside, 3.12m chase height, matched winter snow; whole-world acceptance remains separate',unexpectedErrors,snowNormalCheck,windCheck,hardwareFpsMeasured:false,frames},null,2));console.log(JSON.stringify({frames,unexpectedErrors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
