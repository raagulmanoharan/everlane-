const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');

// Isolated shell checks: actual index/styles, real UI module, no WebGL/gameplay.
const base=process.env.UI_URL||'http://127.0.0.1:5404';
const bootstrap=`
window.__uiShellPhase='importing';
try{
const {createGameUI,readUISettings}=await import('/src/game-ui.js');
const {uiIcon}=await import('/src/ui-icons.js');
window.__uiShellPhase='constructing';
for(const button of document.querySelectorAll('[data-icon]'))button.innerHTML=uiIcon(button.dataset.icon);
const stats={pauses:0,resumes:0,fullscreen:0,pairing:0,settings:[]};
const ui=createGameUI();
ui.connect({onPause(){stats.pauses++;},onResume(){stats.resumes++;},onFullscreen(){stats.fullscreen++;},onPhoneController(){stats.pairing++;},onSetting(key,value){stats.settings.push({key,value});}});
document.getElementById('menu-toggle').addEventListener('click',()=>ui.open('pause'));
document.getElementById('fullscreen').addEventListener('click',()=>stats.fullscreen++);
window.addEventListener('keydown',event=>{if(ui.key(event))return;if(event.code==='Escape'&&!event.repeat){event.preventDefault();ui.open('pause');}});
window.ui=ui;window.__uiHarness={stats,readUISettings};ui.ready({autoStart:false});window.__uiShellReady=true;window.__uiShellPhase='ready';
}catch(error){window.__uiShellFailure=error.stack||error.message;console.error('Isolated UI bootstrap failed: '+window.__uiShellFailure);}
`;
const defaults={sensitivity:1,sound:70,radio:70,minimal:false,motion:false};

(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const errors=[],sizes=[],diagnostics=[];let activePage=null;
 fs.mkdirSync('artifacts',{recursive:true});
 try{
  for(const viewport of [{width:1280,height:800},{width:960,height:600}]){
   const context=await browser.newContext({viewport}),page=await context.newPage();page.setDefaultTimeout(20000);
   activePage=page;
   const checks=[],captures=[],label=`${viewport.width}x${viewport.height}`,requests=new Map();
   const diagnostic={viewport,mainRequests:[],requestFailures:[],httpErrors:[]};diagnostics.push(diagnostic);
   page.on('request',request=>requests.set(request.url(),request.resourceType()));
   page.on('requestfinished',request=>requests.delete(request.url()));
   page.on('requestfailed',request=>{requests.delete(request.url());diagnostic.requestFailures.push({url:request.url(),error:request.failure()?.errorText});});
   page.on('response',response=>{if(response.status()>=400)diagnostic.httpErrors.push({url:response.url(),status:response.status()});});
   page.on('pageerror',error=>errors.push(`${label}: ${error.message}`));
   page.on('console',message=>{if(message.type()==='error')errors.push(`${label}: ${message.text()}`);});
   // Vite appends ?t=... to an invalidated HTML module entry during edits.
   // Matching only the bare filename can accidentally boot the entire game.
   await page.route(/\/src\/main\.js(?:\?.*)?$/,route=>{diagnostic.mainRequests.push(route.request().url());return route.fulfill({contentType:'text/javascript',headers:{'cache-control':'no-store'},body:bootstrap});});
   async function ready(){
    try{await page.waitForFunction(()=>window.__uiShellReady||window.__uiShellFailure);}
    catch(error){diagnostic.pending=[...requests].map(([url,type])=>({url,type}));diagnostic.startup=await page.evaluate(()=>({phase:window.__uiShellPhase||null,failure:window.__uiShellFailure||null,screen:document.body?.dataset.uiState,stage:document.querySelector('.loading-stage')?.textContent})).catch(()=>null);throw error;}
    const failure=await page.evaluate(()=>window.__uiShellFailure||null);assert.equal(failure,null,'the isolated UI bootstrap must initialize: '+failure);
    assert(diagnostic.mainRequests.length>0,'the real game entry must be intercepted');
    await page.waitForSelector('#loading',{state:'detached'});
   }
   const state=()=>page.evaluate(()=>ui.state);
   const activeAction=()=>page.evaluate(()=>document.activeElement.dataset.menuAction||null);
   const action=name=>page.locator(`[data-menu-action="${name}"]`);
   const panel=name=>page.locator(`[data-menu-panel="${name}"]`);
   const setting=name=>page.locator(`[data-setting="${name}"]`);
   async function trap(){
    await page.evaluate(()=>{const nodes=[...ui.menu.querySelectorAll('button,a,input,select,[tabindex="0"]')].filter(node=>!node.disabled&&node.getClientRects().length);nodes.at(-1).focus();});
    await page.keyboard.press('Tab');
    assert(await page.evaluate(()=>{const nodes=[...ui.menu.querySelectorAll('button,a,input,select,[tabindex="0"]')].filter(node=>!node.disabled&&node.getClientRects().length);return document.activeElement===nodes[0];}),'Tab must wrap to the first menu control');
    await page.keyboard.press('Shift+Tab');
    assert(await page.evaluate(()=>{const nodes=[...ui.menu.querySelectorAll('button,a,input,select,[tabindex="0"]')].filter(node=>!node.disabled&&node.getClientRects().length);return document.activeElement===nodes.at(-1); }),'Shift+Tab must wrap to the last menu control');
   }
   async function capture(name){
    // The shell can scroll vertically on a short display; it must never crop
    // a wider-than-viewport layout or leak a horizontal scrollbar.
    const geometry=await page.evaluate(()=>{const menu=ui.menu,r=menu.getBoundingClientRect(),layout=menu.querySelector('.menu-layout').getBoundingClientRect(),current=menu.querySelector(`[data-menu-panel="${ui.state.panel}"]`).getBoundingClientRect();return {viewport:innerWidth,document:document.documentElement.scrollWidth,menu:menu.scrollWidth,client:menu.clientWidth,layout:{left:layout.left,right:layout.right},panel:{left:current.left,right:current.right},bounds:{left:r.left,right:r.right},scrollHeight:menu.scrollHeight,clientHeight:menu.clientHeight};});
    assert(geometry.document<=geometry.viewport+1,`${name}: page must not overflow horizontally`);
    assert(geometry.menu<=geometry.client+1,`${name}: menu must not overflow horizontally`);
    assert(geometry.layout.left>=geometry.bounds.left-1&&geometry.layout.right<=geometry.bounds.right+1,`${name}: menu columns must fit the viewport`);
    assert(geometry.panel.left>=geometry.bounds.left-1&&geometry.panel.right<=geometry.bounds.right+1,`${name}: panel must fit the viewport`);
    await page.locator('.game-menu').evaluate(menu=>menu.scrollTop=0);await page.waitForTimeout(250);
    const path=`artifacts/ui-shell-${name}-${label}.png`;await page.screenshot({path});captures.push({name,path,kind:'isolated UI shell; no WebGL gameplay',geometry});
   }
   await page.goto(base+'/');await ready();await page.evaluate(()=>document.fonts.ready);
   assert.equal((await state()).screen,'home');assert.equal((await state()).ready,true);
   assert.equal(await activeAction(),'drive');assert.match(await action('drive').innerText(),/^Play$/);
   await capture('home');checks.push('ready home, removed loading screen, Begin focus');
   assert(await action('phone-controller').isVisible());await action('phone-controller').click();
   assert.equal(await page.evaluate(()=>__uiHarness.stats.pairing),1);assert.equal((await state()).screen,'home');
   await trap();await action('drive').focus();await page.keyboard.press('ArrowDown');assert.equal(await activeAction(),'controls');
   await page.keyboard.press('ArrowUp');assert.equal(await activeAction(),'drive');await page.keyboard.press('ArrowUp');assert.equal(await activeAction(),'credits');
   checks.push('home arrow navigation skips hidden items and wraps; Tab/Shift+Tab trap');
   await action('controls').click();assert.equal((await state()).panel,'controls');assert(await panel('controls').isVisible());
   assert(await panel('controls').locator('h2').evaluate(node=>node===document.activeElement),'submenu heading receives focus');
   await page.keyboard.press('Escape');assert.equal((await state()).panel,'overview');assert.equal((await state()).screen,'home');assert.equal(await activeAction(),'controls');
   await page.keyboard.press('Escape');assert.equal((await state()).screen,'home','Esc at title overview must not start driving');
   await action('settings').click();await trap();
   const values={sound:43,radio:27,sensitivity:1.4};
   for(const [key,value] of Object.entries(values))await setting(key).evaluate((input,value)=>{input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));},value);
   assert.deepEqual(await page.evaluate(()=>Object.fromEntries(['sound','radio','sensitivity'].map(key=>[key,ui.settings[key]]))),values);
   assert(await page.evaluate(()=>__uiHarness.stats.settings.some(change=>change.key==='sound'&&change.value===43)),'setting changes must reach the game callback');
   const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('everwild.interface.v1')));for(const [key,value]of Object.entries(values))assert.equal(stored[key],value);
   const clamped=await page.evaluate(()=>__uiHarness.readUISettings({getItem:()=>JSON.stringify({sensitivity:500,sound:-10,radio:1000,hints:'invalid',minimal:1,motion:'yes'})}));
   assert.deepEqual(clamped,{sensitivity:1.5,sound:0,radio:100,minimal:false,motion:false});
   await page.evaluate(()=>{window.__uiSavedSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Storage blocked','SecurityError');};});
   try{
    await setting('sound').evaluate(input=>{input.value='44';input.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await page.evaluate(()=>ui.settings.sound),44,'blocked persistence must not prevent a session setting');
    assert.match(await page.locator('.settings-saved').innerText(),/Not saved/);
   }finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__uiSavedSetItem;delete window.__uiSavedSetItem;});}
   await setting('sound').evaluate(input=>{input.value='43';input.dispatchEvent(new Event('input',{bubbles:true}));});
   const corrupt=await page.evaluate(()=>__uiHarness.readUISettings({getItem:()=>'{invalid'}));
   const blocked=await page.evaluate(()=>__uiHarness.readUISettings({getItem(){throw new Error('Storage blocked');}}));assert.deepEqual(corrupt,defaults);assert.deepEqual(blocked,defaults);
   await action('fullscreen').click();assert.equal(await page.evaluate(()=>__uiHarness.stats.fullscreen),1);
   await setting('motion').check();assert(await page.locator('body').evaluate(body=>body.classList.contains('reduce-ui-motion')));
   assert.equal(await page.locator('.game-menu').evaluate(menu=>getComputedStyle(menu).animationName),'none','motion setting must remove menu animation');
   await setting('motion').uncheck();await page.emulateMedia({reducedMotion:'reduce'});
   assert.equal(await page.locator('.game-menu').evaluate(menu=>getComputedStyle(menu).animationName),'none','system reduced-motion preference must remove menu animation');
   await page.emulateMedia({reducedMotion:'no-preference'});
   checks.push('settings dispatch/persistence, finite bounds, corrupt and blocked reads/writes, fullscreen callback, reduced motion');
   await page.keyboard.press('Escape');assert.equal((await state()).panel,'overview');assert.equal((await state()).screen,'home');assert.equal(await activeAction(),'settings');
   await action('drive').click();assert.equal((await state()).screen,'playing');assert.equal(await page.evaluate(()=>__uiHarness.stats.resumes),1);
   await page.locator('#menu-toggle').click();assert.equal((await state()).screen,'paused');assert.equal(await activeAction(),'drive');
   await page.keyboard.press('ArrowDown');assert.equal(await activeAction(),'field-guide');await trap();await capture('pause');
   assert(await action('phone-controller').isVisible());await action('phone-controller').click();
   assert.equal(await page.evaluate(()=>__uiHarness.stats.pairing),2);assert.equal((await state()).screen,'paused');
   checks.push('Phone controller is a visible menu action on title and pause screens without starting or resuming the game itself');
   await action('settings').click();await setting('minimal').check();await page.keyboard.press('Escape');await page.keyboard.press('Escape');
   assert.equal((await state()).screen,'playing');assert(!await page.locator('#game-hud').isVisible(),'no-UI mode hides the entire HUD');assert(await page.locator('#game-hud').evaluate(hud=>hud.inert),'hidden controls must not receive focus');
   await page.keyboard.press('i');assert(!await page.locator('#hud-controls').isVisible(),'info cannot reveal itself in no-UI mode');
   await page.keyboard.press('u');assert(await page.locator('#menu-toggle').isVisible());assert.equal(await page.evaluate(()=>ui.settings.minimal),false);
   await page.locator('#controls-toggle').click();assert(await page.locator('#hud-controls').isVisible());assert.equal(await page.locator('#controls-toggle').getAttribute('aria-expanded'),'true');
   await page.keyboard.press('Escape');assert(!await page.locator('#hud-controls').isVisible());assert.equal((await state()).screen,'playing','Escape first dismisses the controls overlay');
   await page.keyboard.press('i');assert(await page.locator('#hud-controls').isVisible());await page.locator('#game').click({position:{x:400,y:100}});assert(!await page.locator('#hud-controls').isVisible());
   await page.locator('#hud-toggle').click();assert(!await page.locator('#game-hud').isVisible());
   await page.keyboard.press('Escape');assert.equal((await state()).screen,'paused','Escape remains available with the whole HUD hidden');
   await action('settings').click();assert(await setting('minimal').isChecked());await setting('minimal').uncheck();await page.keyboard.press('Escape');await page.keyboard.press('Escape');
   await page.keyboard.down('u');assert(!await page.locator('#game-hud').isVisible());await page.keyboard.down('u');assert(!await page.locator('#game-hud').isVisible(),'holding U must not flicker the HUD');await page.keyboard.up('u');await page.keyboard.press('u');assert(await page.locator('#game-hud').isVisible());
   await page.locator('#menu-toggle').click();await action('title').click();assert.equal((await state()).screen,'home');assert.match(await action('drive').innerText(),/^Continue$/);assert.equal(await page.locator('.menu-session,.menu-kicker,.panel-kicker').count(),0);
   checks.push('pause focus and arrows, no-UI button/hotkey/repeat and Escape recovery, info click/hotkey/dismissal, returned title offers Continue');
   await action('drive').click();await page.keyboard.press('Escape');await action('settings').click();await setting('minimal').uncheck();
   await capture('settings');await page.keyboard.press('Escape');await action('controls').click();await capture('controls');
   await page.reload();await ready();
   assert.equal((await state()).screen,'home');assert.equal((await state()).started,false);
   assert.deepEqual(await page.evaluate(()=>Object.fromEntries(['sound','radio','sensitivity'].map(key=>[key,ui.settings[key]]))),values);
   checks.push('settings persist across a fresh UI instance without pretending the previous drive is still loaded');
   sizes.push({viewport,checks,captures});console.log(`UI shell ${label}: ${checks.length} check groups passed`);await context.close();
  }
  assert.equal(errors.length,0,errors.join('\n'));
  fs.writeFileSync('artifacts/ui-shell-review.json',JSON.stringify({passed:true,kind:'isolated UI shell; no WebGL gameplay',errors,sizes,diagnostics},null,2));console.log('UI shell checks passed');
 }catch(error){
  const current=diagnostics.at(-1);if(activePage&&!activePage.isClosed()){
   current.startup=await activePage.evaluate(()=>({phase:window.__uiShellPhase||null,failure:window.__uiShellFailure||null,screen:document.body?.dataset.uiState,stage:document.querySelector('.loading-stage')?.textContent})).catch(()=>current.startup);
   await activePage.screenshot({path:'artifacts/ui-shell-failure.png'}).catch(()=>{});
  }
  fs.writeFileSync('artifacts/ui-shell-review.json',JSON.stringify({passed:false,kind:'isolated UI shell; no WebGL gameplay',errors,error:error.message,sizes,diagnostics},null,2));
  throw new Error(`${error.message}\nBrowser errors: ${errors.join('; ')||'none'}\nStartup diagnostics: ${JSON.stringify(current)}`);
 }
 finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
