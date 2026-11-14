const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({server:{host:'127.0.0.1',port:5481,strictPort:true,hmr:false,watch:null}});
 let browser;
 try{
  await server.listen();browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage(),errors=[],checks=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/__photo-failure',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><link rel="icon" href="data:,"><main id="app"><canvas tabindex="0"></canvas></main><script type="module">
   const source=await fetch('/src/photography.js').then(r=>r.text()),path=source.match(/import\\s+\\*\\s+as\\s+THREE\\s+from\\s+["']([^"']+)["']/)[1],THREE=await import(path);
   const {createPhotography}=await import('/src/photography.js');
   const camera=new THREE.PerspectiveCamera(),size=new THREE.Vector2(640,400);let ratio=1,mode='limits';
   const injected=()=>{throw Error('Injected '+mode+' failure');};
   const renderer={domElement:document.querySelector('canvas'),getSize:t=>t.copy(size),getPixelRatio:()=>ratio,setPixelRatio:v=>ratio=v,setSize:(x,y)=>size.set(x,y),backend:{device:{limits:{},queue:{onSubmittedWorkDone:async()=>{}}}}};
   const post={setPhoto(){},resize(){if(mode==='restore'&&size.x===640)injected();},render(){injected();}};
   window.photo=createPhotography({renderer,scene:new THREE.Scene(),camera,cockpit:{cabin:new THREE.Group()},post,seed:'failure-test',onEnter(){},onExit(){},ready:async()=>{if(mode==='ready')injected();}});
   window.checkOptics=()=>{photo.enter();const before=camera.fov;camera.fov=72;photo.updateView();const after=camera.fov;photo.exit();return {before,after};};
   window.run=async next=>{mode=next;size.set(640,400);ratio=1;renderer.backend.device.limits.maxTextureDimension2D=mode==='limits'?undefined:4096;
    photo.enter();let rejection=null;try{await photo.capture();}catch(e){rejection=e.message;}
    const busy=photo.capturing,buttons=[...document.querySelectorAll('#photography button')].map(b=>b.disabled);photo.exit();
    return {mode,rejection,busy,buttons,active:photo.active,size:size.toArray(),ratio};};window.ready=true;
  </script>`}));
  await page.goto('http://127.0.0.1:5481/__photo-failure');await page.waitForFunction(()=>window.ready);
  const optics=await page.evaluate(()=>checkOptics());assert.equal(optics.after,optics.before,'driving camera pose update must preserve the finder optics');assert(optics.after<72);
  for(const mode of ['limits','ready','sensor','restore']){
   const result=await page.evaluate(mode=>run(mode),mode);checks.push(result);
   assert.equal(result.busy,false,mode+' failure must unlock capture');
   assert.equal(result.active,false,mode+' failure must allow putting down the camera');
   assert(result.buttons.every(disabled=>!disabled));assert.equal(result.rejection,null);
   assert.deepEqual(result.size,[640,400]);assert.equal(result.ratio,1);
  }
  assert.deepEqual(errors,[]);
  fs.mkdirSync('artifacts/sustained-driving',{recursive:true});fs.writeFileSync('artifacts/sustained-driving/photo-recovery.json',JSON.stringify({passed:true,scope:'Real photo module; injected renderer failures, no GPU',checks,optics,errors},null,2));
  console.log('PASS: capture limits, readiness, sensor and restoration failures leave camera escapable.');
 }finally{if(browser)await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
