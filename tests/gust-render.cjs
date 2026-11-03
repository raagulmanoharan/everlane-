// Real WebGL2 compilation and depth/light/motion checks. SwiftShader validates
// rendering correctness here; its readback timings are not desktop FPS.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const output='artifacts/pre-rain-gusts/probe',base=process.env.GAME_URL||'http://127.0.0.1:5440';
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:640,height:400}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon')){errors.push(m.text());console.error(m.text());}});
  await page.route('**/__gust-probe',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}canvas{display:block}</style><script type="module">
   import {createPreRainDust} from '/src/pre-rain-dust.js';
   import {createScenicSky} from '/src/sky.js';
   import {createPostProcessing} from '/src/postprocessing.js';
   const entry=await fetch('/src/sky.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   // Match Vite's dependency URL after hot updates, so this inline test and
   // the game pass share one instance of the atmosphere uniforms.
   const volumeEntry=await fetch('/src/volumetric-fog.js').then(r=>r.text());
   const atmosphereURL=volumeEntry.match(/from ["']([^"']*atmosphere[.]js[^"']*)["']/)[1];
   const {installHeightFog,updateHeightFog,setFogGroundHeight}=await import(atmosphereURL);
   installHeightFog();updateHeightFog(13320);setFogGroundHeight(0);
   const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(640,400);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.enabled=true;document.body.append(renderer.domElement);
   const camera=new THREE.PerspectiveCamera(68,1.6,.045,48000);camera.position.set(0,3,12);camera.lookAt(0,4,-120);
   const scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#647582',.012);scene.add(new THREE.HemisphereLight(0xc8d6e6,0x1d2522,1.4));
   const sun=new THREE.DirectionalLight(0xc8d9e8,.7);sun.position.set(-20,40,0);sun.castShadow=true;sun.shadow.camera.left=-40;sun.shadow.camera.right=40;sun.shadow.camera.top=40;sun.shadow.camera.bottom=-40;sun.shadow.camera.far=100;scene.add(sun,sun.target);
   const sky=await createScenicSky(scene,{renderer,seed:'evergreen'});sky.material.uniforms.clock.value=13320;sky.material.uniforms.fogColor.value.copy(scene.fog.color);sky.material.uniforms.sun.value.copy(sun.position);sky.userData.updateClouds(true);
   const material=new THREE.MeshStandardMaterial({color:0x282d2f,roughness:.8});material.defines={PERSISTENT_SCENERY:1};
   const floor=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),material);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
   for(const z of [-16,-45,-85,-150,-240])for(const x of [-13,13]){const box=new THREE.Mesh(new THREE.BoxGeometry(5,10,5),material);box.position.set(x,5,z);box.castShadow=true;box.receiveShadow=true;scene.add(box);}
   const lamp=new THREE.SpotLight(0xffbe74,1900,155,.43,.7,2);lamp.position.set(0,1,6);lamp.target.position.set(0,0,-70);scene.add(lamp,lamp.target);
   const point=new THREE.PointLight(0xffad61,350,35,2);point.position.set(-10,5,-35);scene.add(point);
   const blocker=new THREE.Mesh(new THREE.BoxGeometry(30,30,1),material);blocker.position.set(0,10,-5);blocker.visible=false;scene.add(blocker);
   const post=createPostProcessing(renderer,scene,camera,{width:640,height:400,densityMap:sky.userData.densityMap,sun});post.setVolumeLights([lamp,point]);post.update(0,{daylight:.3,mist:.85});post.render(0);
   const field=createPreRainDust(scene,{seed:7,roadCenter:()=>0,roadHalfWidth:()=>8,roadSurfaceAt:()=>0,groundHeightAt:()=>0,ruralFieldAt:()=>({type:'barren'}),forestAt:()=>0});
   const anchor=new THREE.Vector3(0,0,-12),weather={wind:.75,daylight:.4,gustFront:{intensity:.8,dust:.8,mist:0}};
   for(let i=0;i<64;i++)field.update(13320+i/60,anchor,weather);
   await field.prewarm(renderer,camera);const warmedMemory={...renderer.info.memory};post.setGustField(field.uniforms);post.render(0);
   const raw=()=>{const target=post.volume.targetBuffer,data=new Uint16Array(target.width*target.height*4);renderer.readRenderTargetPixels(target,0,0,target.width,target.height,data);return Float32Array.from(data,THREE.DataUtils.fromHalfFloat);};
   const difference=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/a.length;};
   window.probe={warmedMemory,field,anchor,weather,THREE,renderer,camera,scene,sky,post,lamp,point,blocker,raw,difference,updateHeightFog};window.ready=true;
  </script>`}));
  await page.goto(base+'/__gust-probe');await page.waitForFunction(()=>window.ready);
  await page.screenshot({path:output+'/lit-air.png'});
  if(Number(process.env.FRAMES)>0){
   fs.mkdirSync(output+'/frames',{recursive:true});
   for(let i=0;i<Number(process.env.FRAMES);i++){
    await page.evaluate(i=>{const p=probe,t=13321.05+i/12;p.field.update(t,p.anchor,p.weather);p.post.render(0);},i);
    await page.screenshot({path:output+'/frames/'+String(i).padStart(4,'0')+'.png'});
   }
  }

  const result=await page.evaluate(()=>{
   const g=probe,frontPixels=g.raw(),fieldMemory={...g.renderer.info.memory};
   g.field.uniforms.gustAmounts.value.set(0,0);g.field.mesh.visible=false;g.post.render(0);
   const off=g.raw(),dustDifference=g.difference(frontPixels,off);
   g.field.uniforms.gustAmounts.value.set(.8,0);g.field.mesh.visible=true;g.field.uniforms.gustFlow.value.x+=12;g.post.render(0);
   const dustMotion=g.difference(frontPixels,g.raw());
   g.field.uniforms.gustAmounts.value.set(0,.8);g.post.render(0);const mistDifference=g.difference(off,g.raw());
   const afterMemory={...g.renderer.info.memory};
   g.field.uniforms.gustAmounts.value.set(.8,0);g.post.render(0);

   const p=probe,baseline=p.raw();p.post.render(0);const deterministic=p.difference(baseline,p.raw());
   p.lamp.intensity=p.point.intensity=0;p.post.render(0);const unlit=p.raw();let lightEnergy=0;for(let i=0;i<baseline.length;i+=4)lightEnergy+=baseline[i]-unlit[i];lightEnergy/=baseline.length/4;
   p.updateHeightFog(13340);p.post.render(0);const moved=p.raw(),motion=p.difference(unlit,moved);p.updateHeightFog(13320);p.post.render(0);
   const target=p.post.volume.targetBuffer,center=(Math.floor(target.height/2)*target.width+Math.floor(target.width/2))*4;
   const backgroundTransmission=p.raw()[center+3];p.blocker.visible=true;p.post.render(0);const blockedTransmission=p.raw()[center+3];p.blocker.visible=false;
   p.lamp.intensity=1900;p.point.intensity=350;p.post.render(0);
   const memoryBefore={...p.renderer.info.memory};for(let i=0;i<12;i++){p.updateHeightFog(13320+i/60);p.post.render(0);}
   const memoryAfter={...p.renderer.info.memory};
   p.camera.position.set(0,1.8,8);p.camera.lookAt(0,1.8,-120);p.post.render(0);
   const close=p.raw();let cockpitPeak=0;for(let i=0;i<close.length;i+=4)cockpitPeak=Math.max(cockpitPeak,close[i],close[i+1],close[i+2]);
   p.camera.position.set(0,3,12);p.camera.lookAt(0,4,-120);
   p.post.resize(3840,2880);const photoBudget=p.post.volume.state;p.post.resize(640,400);
   p.post.setPhoto({focusDistance:35,focalLength:35,fStop:5.6});p.post.render(0);p.post.setPhoto(null);p.post.render(0);
   return {warmedMemory:g.warmedMemory,dustDifference,dustMotion,mistDifference,fieldMemory,afterMemory,fieldState:g.field.state,deterministic,lightEnergy,motion,cockpitPeak,backgroundTransmission,blockedTransmission,memoryBefore,memoryAfter,photoBudget,state:p.post.volume.state,gl:p.renderer.getContext().getError(),programs:p.renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  });
  await page.screenshot({path:output+'/moving-air.png'});
  fs.writeFileSync(output+'/result.json',JSON.stringify({errors,...result},null,2));
  assert(result.dustDifference>.00001,'dry dust changes real volume pixels');assert(result.dustMotion>.00001,'wisps advect while parked');assert(result.mistDifference>0&&result.mistDifference<result.dustDifference,'wet ground gives thinner mist');assert.deepEqual(result.fieldMemory,result.afterMemory);assert.deepEqual(result.warmedMemory,result.fieldMemory,'loading prewarm prevents first-gust resource allocation');assert.equal(result.fieldState.maxQueries,4);assert.equal(result.fieldState.capacity,256);assert.deepEqual(errors,[]);assert.equal(result.gl,0);assert(result.programs.every(Boolean));assert.equal(result.deterministic,0);
  assert(result.cockpitPeak<.75,'headlamp backscatter must not create an opaque white wall in the cabin');
  assert(result.motion>.0001,'advected 3D fog must change while parked');assert(result.lightEnergy>.0001,'native lamps must illuminate density samples');
  assert(result.blockedTransmission>result.backgroundTransmission+.15,'scene depth must stop fog at foreground geometry');
  assert.deepEqual(result.memoryAfter,result.memoryBefore,'driving must not allocate new GPU resources');
  assert.deepEqual(result.photoBudget.resolution,[360,270]);assert(result.state.sharedNoise);
  console.log(JSON.stringify({passed:true,...result},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
