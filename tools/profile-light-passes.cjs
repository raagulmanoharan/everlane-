// Splits CPU submission and forced GPU completion for a loaded neighborhood.
// SwiftShader results diagnose paths but do not predict Mac hardware timings.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.PROFILE_URL||'http://127.0.0.1:5410';
const prewarm=process.env.PROFILE_PREWARM==='1';
(async()=>{
 fs.mkdirSync('artifacts',{recursive:true});const errors=[];
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route(/\/src\/main\.js(?:\?.*)?$/,async route=>{
   const response=await route.fetch();let body=await response.text();
   const needle='const drivingAudio=createDrivingAudio({seed:worldSeed}),nightLighting=createNightLighting(scene,world);';
   if(!body.includes(needle))throw new Error('Light probe injection target missing');
   body=body.replace(needle,needle+'window.__lightPassProbe={world,nightLighting,environment,renderer,scene,camera,post,get lightDust(){return lightDust;},get position(){return position;}};');
   await route.fulfill({response,body});
  });
  await page.goto(base+'/?qa=1&seed=evergreen&mood=neighborhood',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>1,null,{timeout:300000});
  const report=await page.evaluate(prewarm=>{
   window.__everwild.stop();const {nightLighting,environment,renderer,scene,post,lightDust,position}=window.__lightPassProbe;
   nightLighting.setEnabled(true);nightLighting.update(0,position,environment.state);post.setBeacon(nightLighting.atmosphere);
   const spots=scene.children.filter(o=>o.isSpotLight),points=scene.children.filter(o=>o.isPointLight);
   const all=[...spots,...points],original=all.map(l=>l.intensity),passEvents=[];
   for(const pass of post.composer.passes){const run=pass.render;pass.render=function(...args){const t=performance.now();try{return run.apply(this,args);}finally{passEvents.push({name:this.constructor.name,ms:performance.now()-t});}};}
   const dustPoints=scene.children.find(o=>o.name==='Light-caught airborne dust');let dustStart=0;
   const dustBefore=dustPoints.onBeforeRender,dustAfter=dustPoints.onAfterRender;
   dustPoints.onBeforeRender=function(...args){dustStart=performance.now();return dustBefore.apply(this,args);};
   dustPoints.onAfterRender=function(...args){passEvents.push({name:'DustDraw',ms:performance.now()-dustStart});return dustAfter.apply(this,args);};
   let warmup=null;
   if(prewarm){all.forEach((l,i)=>{l.intensity=original[i];});lightDust.enabled=true;const start=performance.now();post.render(0);renderer.getContext().finish();warmup=performance.now()-start;}
   const variants=[['off',[],false],['street',spots.slice(2,6),false],['frontage',spots.slice(0,2),false],['spill',points,false],['all',all,false],['all-with-dust',all,true],['off-again',[],false],['all-with-dust-again',all,true]];
   const tests=[];
   for(const [name,active,dust] of variants){
    all.forEach((l,i)=>{l.intensity=active.includes(l)?original[i]:0;});lightDust.enabled=dust;
    passEvents.length=0;const start=performance.now();post.render(0);const submitted=performance.now();renderer.getContext().finish();const finished=performance.now();
    tests.push({name,submitMs:submitted-start,finishMs:finished-submitted,totalMs:finished-start,active:active.filter(l=>l.intensity>0).length,programs:renderer.info.programs.length,passes:[...passEvents]});
   }
   return{warmup,tests,spotCount:spots.length,pointCount:points.length,streetState:nightLighting.state,original};
  },prewarm);
  assert(report.spotCount>=8);assert.equal(errors.length,0,errors.join('\n'));
  fs.writeFileSync(prewarm?'artifacts/light-passes-warmed.json':'artifacts/light-passes.json',JSON.stringify({report,errors},null,2));console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
