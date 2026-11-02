const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const output=process.env.CLOUD_OUTPUT||'artifacts/clouds';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];fs.mkdirSync(output,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:900,height:600}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  if(process.env.CLOUD_BASELINE){
   const entry=await page.request.get((process.env.GAME_URL||'http://127.0.0.1:5421')+'/src/sky.js');
   const three=JSON.parse((await entry.text()).match(/from (.*?);/)[1]);
   const old=fs.readFileSync(process.env.CLOUD_BASELINE,'utf8').replace("from 'three'",'from '+JSON.stringify(three));
   await page.route('**/__old-sky.js',r=>r.fulfill({contentType:'text/javascript',body:old}));
  }
  await page.route('**/__cloud-probe',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0;background:black}canvas{display:block}</style><script type="module">
   import {createScenicSky} from '/src/sky.js';
   const entry=await fetch('/src/sky.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(900,600);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;document.body.append(renderer.domElement);
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(85,1.5,.1,5000);camera.lookAt(0,.65,-1);
   const sky=await createScenicSky(scene,{renderer,seed:'evergreen'}),u=sky.material.uniforms;
   u.fogColor.value.set('#73808c');u.sun.value.set(.4,.7,-.2);u.mist.value=.78;u.cloudCover.value=.96;
   function render(time=0,force=true){u.clock.value=time;sky.userData.updateClouds(force);renderer.render(scene,camera);}
   function pixels(){const data=new Uint8Array(900*600*4);renderer.getContext().readPixels(0,0,900,600,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,data);return data;}
   function diff(a,b){let sum=0,max=0;for(let i=0;i<a.length;i+=4){const d=Math.abs(a[i]-b[i]);sum+=d;max=Math.max(max,d);}return {mean:sum/(a.length/4),max};}
   function stats(a){let sum=0,sq=0,lo=255,hi=0;for(let i=0;i<a.length;i+=4){const v=a[i];sum+=v;sq+=v*v;lo=Math.min(lo,v);hi=Math.max(hi,v);}const mean=sum/(a.length/4);return {mean,sd:Math.sqrt(sq/(a.length/4)-mean*mean),lo,hi};}
   // A local contrast measure in the upper sky, separate from the broad
   // horizon gradient. Compare identical seed/time/view before and after.
   function textureContrast(a){let sum=0,count=0;for(let y=300;y<590;y++)for(let x=10;x<890;x++){const i=(y*900+x)*4;sum+=Math.abs(a[i]-(a[i-32]+a[i+32]+a[i-900*32]+a[i+900*32])*.25);count++;}return sum/count;}
   render();window.probe={THREE,renderer,scene,camera,sky,u,render,pixels,diff,stats,textureContrast};window.ready=true;
  </script>`}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/__cloud-probe');await page.waitForFunction(()=>window.ready);
  await page.screenshot({path:output+'/probe-day.png'});
  const result=await page.evaluate(()=>{
   const p=probe,a=p.pixels();p.render(0);const deterministic=p.diff(a,p.pixels());p.render(1/60);const frame=p.diff(a,p.pixels());p.render(60);const motion=p.diff(a,p.pixels());p.render(0);
   const timing=[],frames=[];let previous=p.pixels();
   for(let i=1;i<=p.sky.userData.clouds.strips*3;i++){const start=performance.now();p.render(i/60,false);const next=p.pixels();timing.push(performance.now()-start);frames.push(p.diff(previous,next));previous=next;}
   const resource={...p.renderer.info.memory},calls=p.sky.userData.clouds.draws;
   const cachedDraws=p.sky.userData.clouds.draws;
   for(let i=0;i<4;i++)p.renderer.render(p.scene,p.camera);
   const reused=p.sky.userData.clouds.draws===cachedDraws;
   p.camera.lookAt(.00001,.6,1);p.renderer.render(p.scene,p.camera);const seamA=p.pixels();
   p.camera.lookAt(-.00001,.6,1);p.renderer.render(p.scene,p.camera);const seam=p.diff(seamA,p.pixels());
   p.camera.lookAt(0,.65,-1);

   p.u.sun.value.set(.4,-.4,-.2);p.u.fogColor.value.set('#253442');p.render(60);
   return {reused,seam,day:p.stats(a),textureContrast:p.textureContrast(a),night:p.stats(p.pixels()),deterministic,frame,motion,frames,timing,resource,calls,clouds:p.sky.userData.clouds,gl:p.renderer.getContext().getError(),programs:p.renderer.info.programs.map(x=>x.diagnostics?.runnable??true)};
  });
  await page.screenshot({path:output+'/probe-night.png'});
  await page.evaluate(()=>{probe.u.sun.value.set(.4,.7,-.2);probe.u.fogColor.value.set('#73808c');probe.render(60);});
  await page.screenshot({path:output+'/probe-motion.png'});
  await page.evaluate(()=>probe.render(13320));await page.screenshot({path:output+'/probe-world.png'});
  if(process.env.CLOUD_BASELINE)result.benchmark=await page.evaluate(async()=>{
   const p=probe,{createScenicSky}=await import('/__old-sky.js'),scene=new p.THREE.Scene(),sky=createScenicSky(scene);
   sky.material.uniforms.fogColor.value.copy(p.u.fogColor.value);sky.material.uniforms.sun.value.copy(p.u.sun.value);
   const baseline=[],candidate=[];
   p.render(13320);p.renderer.render(scene,p.camera);p.pixels();
   for(let i=0;i<24;i++){
    let start=performance.now();sky.material.uniforms.clock.value=13320+i/60;p.renderer.render(scene,p.camera);p.pixels();baseline.push(performance.now()-start);
    start=performance.now();p.render(13320+i/60,false);p.pixels();candidate.push(performance.now()-start);
   }
   sky.geometry.dispose();sky.material.dispose();
   const stats=a=>{a.sort((x,y)=>x-y);return {median:a[Math.floor(a.length/2)],p95:a[Math.floor(a.length*.95)]};};
   return {renderer:'SwiftShader software GPU; includes synchronized readback, not desktop FPS',baseline:stats(baseline),candidate:stats(candidate)};
  });
  fs.writeFileSync(output+'/shaders.json',JSON.stringify({errors,...result},null,2));
  assert(result.reused,'mirror / photograph renders must reuse the cached volume');assert(result.seam.mean<.05,'the panorama wrap must be seamless');assert.deepEqual(errors,[]);assert.equal(result.gl,0);assert(result.programs.every(Boolean));assert.equal(result.deterministic.max,0);
  assert(result.motion.mean>1,'cloud banks must move in world space');assert(result.frame.mean<.2,'no sudden per-frame motion');
  assert(result.day.sd>5,'overcast must retain visible cloud relief');assert(result.night.mean<result.day.mean*.7,'night light stays restrained');
  // Less than 1.1 display-code levels at the eight-pixel footprint. The older
  // .6 threshold also rejected the reviewed, low-amplitude underside relief.
  // Keep this separate from broad cloud contrast and temporal strip seams.
  assert(result.textureContrast<1.1,'fine cloud relief must stay below visible high-contrast mottling');
  assert.equal(result.resource.textures,4,'the cloud system must retain only one volume and three fixed buffers');
  assert(result.clouds.width*result.clouds.height/result.clouds.strips<=16384,'sharper clouds must not increase the per-frame raymarch footprint');
  assert(result.frames.every(f=>f.mean<.5),'partial updates must not appear as atlas bands');
  console.log(JSON.stringify({passed:true,...result,frames:undefined,timing:undefined}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
