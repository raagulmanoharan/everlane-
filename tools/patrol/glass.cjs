// Check HUD composition and motion cheaply even without WebGPU hardware.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {createServer}=await import('vite');
 const dir='artifacts/patrol/glass';
 fs.mkdirSync(dir,{recursive:true});
 const server=await createServer({cacheDir:dir+'/cache',server:{host:'127.0.0.1',port:5751,hmr:false,watch:null}});
 let browser;
 try{
  await server.listen();
  const host='http://127.0.0.1:'+server.httpServer.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.route(host+'/hud',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="/style.css"><body data-ui-state="playing"><div id="game-hud"><canvas class="driving-map"></canvas></div>'}));
  await page.goto(host+'/hud');
  const metrics=await page.evaluate(async()=>{
   await import('/src/county-map.css');
   const {createDrivingMap}=await import('/src/map-chart.js');
   const canvas=document.querySelector('.driving-map');
   if(!canvas.checkVisibility({opacityProperty:true,visibilityProperty:true}))throw Error('The driving HUD is hidden');
   const points=[];
   for(let i=-28;i<=24;i++){
     const a=Math.max(0,i*.17);
     points.push(34*(1-Math.cos(a)),0,4000+i*8,i*8,0,0,1,0);
   }
   const path={points,r:{count:points.length/8,start:0},bounds:[0,3776,68,4192]};
   const paint=createDrivingMap(canvas,{},[path]);
   const car={x:0,y:1,z:4000};
   paint(car,null,null,0,()=>0);
   const start=canvas.toDataURL();
   paint({...car,z:4010},0,null,90);
   const moved=canvas.toDataURL()!==start;
   const style=getComputedStyle(canvas),b=canvas.getBoundingClientRect();
   paint(car,0,null,190);
   return {moved,opacity:Number(style.opacity),top:b.top,left:b.left,border:style.borderTopWidth,bg:style.backgroundColor,blur:style.backdropFilter,mask:style.maskImage};
  });
  assert(metrics.opacity>.3&&metrics.opacity<.7);assert(metrics.moved);assert(metrics.top<32&&metrics.left<32);
  assert.equal(metrics.border,'0px');assert.equal(metrics.bg,'rgba(0, 0, 0, 0)');
  assert.ok(metrics.mask.includes('gradient')&&metrics.blur.includes('blur'));
  for(const [k,color] of [['mist','#b8c3ca'],['dusk','#1d2222']]){
    await page.evaluate(bg=>document.body.style.background=bg,color);
    await page.screenshot({path:dir+'/'+k+'.png',clip:{x:0,y:0,width:205,height:186}});
  }
  console.log(metrics);
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
