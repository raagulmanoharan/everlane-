const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],shots=[];
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
  await page.route('https://**/*',r=>r.fulfill({status:503,body:''}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5403')+'/?qa=1&seed=evergreen&mood=night');
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('Night game ready');
  for(const view of ['front','side','cockpit']){
   const state=await page.evaluate(view=>{if(view==='cockpit'){__everwild.view('cockpit');__everwild.look(0,-.08);return __everwild.snapshot();}return __everwild.surveyHeadlamps(view);},view);
   const light=state.lighting.headlights,scatter=state.post.headlampScatter;
   assert.equal(light.origins.length,2);assert.deepEqual(scatter.origins,light.origins,'fog sources must match the physical emitters');assert.deepEqual(state.lighting.dust.headOrigins,light.origins,'dust sources must match the physical emitters');
   assert.equal(scatter.samples,4);assert.equal(light.shadowMaps,0);assert(light.emissiveIntensity>1);
   const frame=await page.screenshot({path:`artifacts/headlamps-fixed-${view}.png`});
   if(view==='front'){const luminance=await page.evaluate(async uri=>{const image=new Image();image.src=uri;await image.decode();const canvas=document.createElement('canvas');canvas.width=160;canvas.height=100;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,160,100);const pixels=ctx.getImageData(0,0,160,100).data;let sum=0;for(let i=0;i<pixels.length;i+=4)sum+=(pixels[i]+pixels[i+1]+pixels[i+2])/3;return sum/(pixels.length/4);},'data:image/png;base64,'+frame.toString('base64'));assert(luminance<100,'head-on bloom must preserve the night scene, mean '+luminance);console.log('head-on luminance',luminance);}shots.push({view,state});console.log('captured',view);
   if(view==='front'){
    const off=await page.evaluate(()=>__everwild.headlampComparison(false));assert.equal(off.lighting.headlights.emissiveIntensity,0);assert.equal(off.post.headlampScatter.strength,0);
    await page.screenshot({path:'artifacts/headlamps-fixed-front-off.png'});await page.evaluate(()=>__everwild.headlampComparison(true));
   }
  }
  assert.equal(errors.length,0,errors.join('\n'));fs.writeFileSync('artifacts/headlamps-review.json',JSON.stringify({passed:true,errors,shots},null,2));console.log('Headlamp gameplay checks passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
