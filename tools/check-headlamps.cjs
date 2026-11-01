const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],shots=[];
 try{
  const page=await browser.newPage({viewport:{width:800,height:500},ignoreHTTPSErrors:true});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5403')+'/?qa=1&seed=evergreen&mood=night');
  await page.waitForFunction(()=>window.__everwild?.headlampTargets);await page.evaluate(()=>{__everwild.stop();__everwild.view('third-person');});await page.waitForSelector('#loading',{state:'detached'});console.log('Night game ready');
  for(const view of ['front','side','cockpit']){
   const state=await page.evaluate(view=>{if(view==='cockpit'){__everwild.view('cockpit');__everwild.look(0,-.08);return __everwild.snapshot();}return __everwild.surveyHeadlamps(view);},view);
   const light=state.lighting.headlights,scatter=state.post.headlampScatter;
   assert.equal(light.origins.length,2);assert.deepEqual(scatter.origins,light.origins,'fog sources must match the physical emitters');assert.deepEqual(state.lighting.dust.headOrigins,light.origins,'dust sources must match the physical emitters');
   assert.equal(scatter.samples,4);assert.equal(light.shadowMaps,0);assert(light.emissiveIntensity>1);
   const frame=await page.screenshot({path:`artifacts/headlamps-fixed-${view}.png`});
   if(view==='front'){const luminance=await page.evaluate(async uri=>{const image=new Image();image.src=uri;await image.decode();const canvas=document.createElement('canvas');canvas.width=160;canvas.height=100;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,160,100);const pixels=ctx.getImageData(0,0,160,100).data;let sum=0;for(let i=0;i<pixels.length;i+=4)sum+=(pixels[i]+pixels[i+1]+pixels[i+2])/3;return sum/(pixels.length/4);},'data:image/png;base64,'+frame.toString('base64'));assert(luminance<100,'head-on bloom must preserve the night scene, mean '+luminance);console.log('head-on luminance',luminance);}shots.push({view,state});console.log('captured',view);
   if(view==='front'){
    const off=await page.evaluate(()=>__everwild.headlampComparison(false));assert.equal(off.lighting.headlights.emissiveIntensity,0);assert.equal(off.post.headlampScatter.strength,0);
    const dark=await page.screenshot({path:'artifacts/headlamps-fixed-front-off.png'});
    const targets=await page.evaluate(()=>__everwild.headlampTargets());
    const lamps=await page.evaluate(async ({on,off,targets})=>{
      const read=async source=>{const image=new Image();image.src=source;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return{width:image.width,height:image.height,pixels:ctx.getImageData(0,0,image.width,image.height).data};};
      const a=await read(on),b=await read(off);
      return targets.map(p=>{let core=0,coreOff=0,halo=0,haloOff=0,n=0,m=0;for(let dy=-16;dy<=16;dy++)for(let dx=-16;dx<=16;dx++){const d=Math.hypot(dx,dy),x=Math.round(p.x*a.width)+dx,y=Math.round(p.y*a.height)+dy;if(x<0||x>=a.width||y<0||y>=a.height||d>16)continue;const k=(y*a.width+x)*4,lit=(a.pixels[k]+a.pixels[k+1]+a.pixels[k+2])/3,unlit=(b.pixels[k]+b.pixels[k+1]+b.pixels[k+2])/3;if(d<5){core+=lit;coreOff+=unlit;n++;}else if(d>10){halo+=lit;haloOff+=unlit;m++;}}return{core:core/n,off:coreOff/n,haloGain:(halo-haloOff)/m};});
    },{on:'data:image/png;base64,'+frame.toString('base64'),off:'data:image/png;base64,'+dark.toString('base64'),targets});
    console.log('Lens glow',lamps);for(const lamp of lamps){assert(lamp.core>lamp.off+30,'both actual lenses must visibly light up');assert(lamp.haloGain>2,'each physical lamp must have a soft surrounding glow');}
    shots.at(-1).lamps=lamps;await page.evaluate(()=>__everwild.headlampComparison(true));
   }
  }
  assert.equal(await page.locator('[data-control="brake"]').count(),0,'desktop has no separate brake pad');
  for(const key of ['s','ArrowDown']){
    await page.keyboard.down(key);assert.deepEqual(await page.evaluate(()=>__everwild.controls()),['reverse']);
    const reverse=await page.evaluate(()=>__everwild.advance(2,__everwild.controls()));assert.equal(reverse.drivetrain.displayGear,'R');assert(reverse.speed>1);
    await page.keyboard.up(key);assert.deepEqual(await page.evaluate(()=>__everwild.controls()),[]);
    await page.keyboard.down('Space');assert.deepEqual(await page.evaluate(()=>__everwild.controls()),['handbrake']);
    const stopped=await page.evaluate(()=>__everwild.advance(3,__everwild.controls()));assert(stopped.speed<.5);await page.keyboard.up('Space');
  }
  assert.equal(errors.length,0,errors.join('\n'));fs.writeFileSync('artifacts/headlamps-review.json',JSON.stringify({passed:true,errors,shots},null,2));console.log('Headlamp gameplay checks passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
