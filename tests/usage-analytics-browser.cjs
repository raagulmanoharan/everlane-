const {chromium,devices}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.GAME_DIST||'dist'),origin='https://usage.everwild.test';
const fakeCollector=`
window.__usage={views:[],events:[]};let beforeSend=event=>event;
function collect(type,value){
 if(type==='beforeSend'){beforeSend=value;return;}
 if(type==='event'){const event=beforeSend({type:'event',url:location.href});if(event)window.__usage.events.push({name:value.name,...event});}
}
for(const args of window.vaq||[])collect(...args);window.va=collect;
const view=beforeSend({type:'pageview',url:location.href});if(view)window.__usage.views.push(view);
`;
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const errors=[],checks=[];
 try{
  for(const scenario of ['mobile','desktop','controller','blocked','qa','privacy']){
   const context=await browser.newContext(scenario==='desktop'?{viewport:{width:1200,height:800}}:devices['iPhone 13']);
   await context.addInitScript(scenario=>{
    // Simulate an unsupported phone for the lightweight compatibility screen.
    if(scenario!=='desktop'&&scenario!=='controller'){
      Object.defineProperty(navigator,'gpu',{value:undefined});
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args);};
    }
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}});
    if(scenario==='privacy')Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true});
   },scenario);
   const page=await context.newPage(),requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/_vercel/insights/script.js')return scenario==='blocked'?route.abort():route.fulfill({contentType:'application/javascript',body:fakeCollector});
    // Test entry isolation without launching WebGL. Gameplay event behavior is
    // covered separately; this stub only records the desktop import boundary.
    if(/\/main-[\w-]+\.js$/.test(url.pathname))return route.fulfill({contentType:'application/javascript',body:'window.__desktopLoaded=true;'});
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
    const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.json':'application/json'}[path.extname(file)]||'application/octet-stream';
    return route.fulfill({contentType:mime,body:fs.readFileSync(file)});
   });
   const pathname=scenario==='controller'?'/controller.html':'/';
   await page.goto(origin+pathname+'?seed=private-world'+(scenario==='qa'?'&qa=1':'')+'#private-pair-code',{waitUntil:'networkidle'});
   if(scenario==='desktop')await page.waitForFunction(()=>window.__desktopLoaded);
   else if(scenario==='controller')assert(await page.locator('[data-control=reverse]').isVisible());
   else{
    assert(await page.locator('#mobile-entry').isVisible());
    await page.click('#copy-desktop-link');await page.click('#copy-desktop-link');
    assert.equal(await page.locator('#desktop-link-status').innerText(),'Link copied.');
   }
   if(['qa','privacy'].includes(scenario))assert(!requests.some(u=>u.includes('/_vercel/insights/')));
   else if(scenario==='blocked')assert(await page.evaluate(()=>window.vaq.length<10),'a blocked collector cannot accumulate repeated click events');
   else{
    const usage=await page.evaluate(()=>window.__usage);
    assert.equal(usage.views.length,1);assert.equal(usage.views[0].url,origin+pathname);
    assert(!JSON.stringify(usage).includes('private'));
    assert.equal(await page.locator('script[src*="/_vercel/insights/script.js"]').count(),1);
    if(scenario==='mobile')assert.deepEqual(usage.events,[],'the default Hobby setup sends page views only');
   }
   if(scenario!=='desktop')assert(!requests.some(u=>/main-[\w-]+\.js|botanical|\.glb|\.wasm/.test(u)),'analytics must not load the game for unsupported phones or remote controls');
   checks.push(scenario);await context.close();
  }
  assert.deepEqual(errors,[]);fs.mkdirSync('artifacts/analytics',{recursive:true});
  const report={passed:true,checks,errors,scope:'Production bundles with a local collector fixture; provider activation is checked separately.'};
  fs.writeFileSync('artifacts/analytics/browser.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
