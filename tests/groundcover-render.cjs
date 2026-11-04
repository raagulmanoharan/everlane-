// Isolated production grass materials/geometry, not a whole-world acceptance.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const folder='artifacts/fidelity-execution-2026-11-04/groundcover';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text()))errors.push(m.text());});
  await page.route('**/__groundcover',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="module">
   import {loadEZGrass} from '/src/ez-grass.js';import {configureGrassCover} from '/src/grass-cover.js';import {createGroundcoverDetail} from '/src/groundcover-detail.js';import {checkGrassWind} from '/tests/grass-wind-probe.js';
   import {installHeightFog} from '/src/atmosphere.js';import {installMaterialPatina} from '/src/material-patina.js';
   import {loadEZGrass as loadBefore} from '/artifacts/fidelity-execution-2026-11-04/groundcover/ez-grass-before.js';import {configureGrassCover as configureBefore} from '/artifacts/fidelity-execution-2026-11-04/groundcover/grass-cover-before.js';
   const entry=await fetch('/src/grass-cover.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   installHeightFog();installMaterialPatina();
   const afterAsset=await loadEZGrass(),beforeAsset=await loadBefore(),renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(800,500);renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=.78;document.body.append(renderer.domElement);
   const scene=new THREE.Scene();scene.background=new THREE.Color('#5b656c');scene.fog=new THREE.FogExp2('#5b656c',.023);scene.add(new THREE.HemisphereLight(0xb8c5d4,0x333024,1.6));const sun=new THREE.DirectionalLight(0xcbd3d9,1.1);sun.position.set(-4,6,3);scene.add(sun);
   const camera=new THREE.PerspectiveCamera(48,800/500,.05,180);camera.position.set(3,1.45,8);camera.lookAt(0,.3,-12);
   const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshStandardMaterial({color:0x252a20,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.02;scene.add(ground);
   const group=new THREE.Group();scene.add(group);
   const make=(asset,configure)=>{const material=new THREE.MeshStandardMaterial({map:asset.map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.38,forceSinglePass:true,roughness:.88,envMapIntensity:.12});material.userData.grassUniforms={time:{value:13320},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.48}};
    const world={preloading:true,grass:{material},surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.86},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};configure(world);world.grassViewer.value.copy(camera.position);return world;};
   const beforeWorld=make(beforeAsset,configureBefore),afterWorld=make(afterAsset,configureGrassCover);
   const mesh=new THREE.InstancedMesh(afterAsset.geometry,afterWorld.grass.material,6400),m=new THREE.Matrix4(),dummy=new THREE.Object3D(),color=new THREE.Color();let i=0;
   const rand=n=>{const v=Math.sin(n*78.233+19.12)*43758.5453;return v-Math.floor(v);};
   for(let z=0;z<80;z++)for(let x=0;x<80;x++){
    const px=(x+.12+rand(i)*.76)*.8-32,pz=(z+.12+rand(i+1)*.76)*.8-32,patch=.5+.5*Math.sin(px*.15)*Math.sin(pz*.17),height=.28+patch*.26+rand(i+3)*.12+(rand(i+9)>.65?.2+patch*.5:0);
    dummy.position.set(px,-.035,pz);dummy.rotation.y=rand(i+2)*6.283;dummy.scale.set(2.18+rand(i+3)*.58,height,2.3);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.setRGB(.12+patch*.2,.15,.2));i++;
   }
   mesh.count=i;group.add(mesh);group.userData.grass=mesh;
   const detail=createGroundcoverDetail(scene);detail.add(afterWorld,group);detail.update(camera.position);afterWorld.preloading=false;
   const detailMeshes=scene.children.filter(o=>o.isInstancedMesh);const check=checkGrassWind();
   window.capture=(mode,time,offset=0)=>{
    camera.position.set(3,1.45,8+offset);camera.lookAt(0,.3,-12+offset);beforeWorld.grassViewer.value.copy(camera.position);afterWorld.grassViewer.value.copy(camera.position);
    mesh.geometry=mode==='before'?beforeAsset.geometry:afterAsset.geometry;mesh.material=mode==='before'?beforeWorld.grass.material:afterWorld.grass.material;
    beforeWorld.grass.material.userData.grassUniforms.time.value=time;afterWorld.grass.material.userData.grassUniforms.time.value=time;
    for(let j=0;j<20;j++)detail.update(camera.position);detailMeshes.forEach(m=>m.visible=mode==='after'&&m.count>0);renderer.render(scene,camera);
    return{render:{...renderer.info.render},detail:detail.state,glError:renderer.getContext().getError(),time,offset};
   };
   window.result={check,initial:capture('after',13320),trianglesPerStandin:afterAsset.geometry.index.count/3};
  </script>`}));
  await page.goto('http://127.0.0.1:5446/__groundcover');await page.waitForFunction(()=>window.result);
  const result=await page.evaluate(()=>window.result);assert.equal(result.check.glError,0);assert.equal(result.initial.glError,0);assert.equal(result.trianglesPerStandin,18);
  for(const mode of ['before','cards','after']){result[mode]=await page.evaluate(mode=>capture(mode,13320),mode);await page.screenshot({path:folder+'/'+mode+'.png'});}
  result.frames=[];
  for(let i=0;i<8;i++){const state=await page.evaluate(t=>capture('after',t),13320+i*.25);assert.equal(state.glError,0);result.frames.push(state);await page.screenshot({path:folder+'/wind-'+String(i).padStart(2,'0')+'.png'});}
  for(const offset of [15,30]){await page.evaluate(offset=>capture('after',13320,offset),offset);await page.screenshot({path:folder+'/handoff-'+offset+'.png'});}
  assert.deepEqual(errors,[]);fs.writeFileSync(folder+'/render-check.json',JSON.stringify({errors,scope:'Isolated production grass component, no whole-world acceptance or hardware FPS claim',...result},null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
