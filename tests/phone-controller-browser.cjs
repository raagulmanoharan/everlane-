const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {PeerServer}=require('peer');
const assert=require('node:assert/strict'),fs=require('node:fs');

(async()=>{
  let signalServer;
  await new Promise(resolve=>PeerServer({port:0,host:'127.0.0.1',path:'/peerjs'},server=>{signalServer=server;resolve();}));
  process.env.VITE_PEER_HOST='127.0.0.1';process.env.VITE_PEER_PORT=String(signalServer.address().port);
  process.env.VITE_PEER_PATH='/peerjs';process.env.VITE_PEER_SECURE='false';process.env.VITE_REMOTE_ICE_SERVERS='[]';
  let relay;
  if(process.env.PHONE_TEST_TURN_BIN){
    const net=require('node:net'),portProbe=net.createServer();await new Promise(r=>portProbe.listen(0,'127.0.0.1',r));const port=portProbe.address().port;await new Promise(r=>portProbe.close(r));
    const {spawn}=require('node:child_process'),credential=crypto.randomUUID();
    relay=spawn(process.env.PHONE_TEST_TURN_BIN,['-n','--no-cli','--no-tls','--no-dtls','--listening-ip=127.0.0.1','--relay-ip=127.0.0.1','--allow-loopback-peers','--realm=everwild-test','--lt-cred-mech',`--user=test:${credential}`,`--listening-port=${port}`,'--min-port=54000','--max-port=54100','--relay-threads=1','--log-file=/tmp/everlane-turn-test.log','--pidfile=/tmp/everlane-turn-test.pid'],{stdio:'ignore',env:{...process.env,LD_LIBRARY_PATH:process.env.PHONE_TEST_TURN_LIBS||process.env.LD_LIBRARY_PATH||''}});
    await new Promise((resolve,reject)=>{const started=Date.now();function probe(){const socket=net.connect(port,'127.0.0.1',()=>{socket.end();resolve();});socket.on('error',()=>{socket.destroy();if(Date.now()-started>5000)reject(new Error('Local TURN server did not start'));else setTimeout(probe,50);});}probe();});
    process.env.VITE_REMOTE_ICE_SERVERS=JSON.stringify([{urls:`turn:127.0.0.1:${port}?transport=tcp`,username:'test',credential}]);
  }
  const {createServer}=await import('vite');const vite=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});await vite.listen();
  const base=`http://127.0.0.1:${vite.httpServer.address().port}`;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  let desktop,phone;const errors=[],checks=[],requests=[];fs.mkdirSync('artifacts/phone-controller',{recursive:true});
  async function instrument(page){
    page.setDefaultTimeout(20000);page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
      window.__pcs=[];window.__channels=[];window.__sockets=[];
      const Native=RTCPeerConnection, Socket=WebSocket, send=RTCDataChannel.prototype.send;
      window.WebSocket=class extends Socket{constructor(...args){super(...args);window.__sockets.push(this);}};
      window.RTCPeerConnection=class extends Native{
        constructor(...args){super(...args);window.__pcs.push(this);this.addEventListener('datachannel',event=>window.__channels.push(event.channel));}
        createDataChannel(...args){const channel=super.createDataChannel(...args);window.__channels.push(channel);return channel;}
      };
      RTCDataChannel.prototype.send=function(data){
        let message;try{message=JSON.parse(typeof data==='string'?data:new TextDecoder().decode(data));}catch{}
        if(message?.type==='input'){window.__lastInput=data;if(window.__dropInputs)return;}
        if(message?.type==='status'&&window.__dropStatus)return;
        return send.call(this,data);
      };
    });
  }
  try{
    desktop=await browser.newPage({viewport:{width:1100,height:760}});await instrument(desktop);
    const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    await context.addInitScript(()=>{
      window.__motionPermission='granted';DeviceOrientationEvent.requestPermission=async()=>window.__motionPermission;
      window.__angle=90;Object.defineProperty(screen.orientation,'angle',{configurable:true,get:()=>window.__angle});
    });
    phone=await context.newPage();await instrument(phone);phone.on('request',request=>requests.push(request.url()));
    await desktop.goto(base+'/tests/fixtures/phone-host.html');await desktop.click('#pair');
    await desktop.waitForSelector('[data-qr]:not([hidden])');const link=await desktop.locator('[data-link]').inputValue();
    await desktop.screenshot({path:'artifacts/phone-controller/pairing.png'});await phone.goto(link);
    await desktop.waitForFunction(()=>__phoneHarness.input.state.connected&&!__phoneHarness.host.isOpen);
    assert.equal(await phone.locator('#permission-gate').isVisible(),true);
    await phone.screenshot({path:'artifacts/phone-controller/motion-permission-settings.png'});
    await phone.click('#open-settings');assert(await phone.locator('#controller-settings').isVisible());await phone.click('#close-settings');
    assert.equal(await phone.locator('#permission-gate').isVisible(),true);
    await phone.click('#allow-motion');
    const sensor=async(beta=0,gamma=-60)=>phone.evaluate(({beta,gamma})=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma})),{beta,gamma});
    await sensor();await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    await phone.waitForFunction(()=>!document.querySelector('[data-control=gas]').disabled);
    assert.equal(await phone.locator('.driving-controls [data-control]:visible').count(),4);
    assert.equal(await phone.locator('.driving-controls button:visible').count(),5);
    assert.equal(await phone.locator('#start-driving,#enable-tilt,[data-control=handbrake]').count(),0);
    assert(await phone.getByRole('button',{name:'Reverse',exact:true}).isVisible());
    assert(await phone.evaluate(()=>__channels.some(c=>c.label==='everwild-driving-v1'&&!c.ordered&&c.maxRetransmits===0)));
    assert.equal(await phone.locator('.driving-controls img').count(),0);
    await phone.waitForFunction(()=>document.querySelector('.driving-controls').dataset.skin==='tilt');
    assert.equal(await phone.locator('header,.controller-brand').count(),0);
    assert(await phone.evaluate(()=>{
      const r=document.querySelector('.driving-controls').getBoundingClientRect();
      return r.x===0&&r.y===0&&r.width===innerWidth&&r.height===innerHeight;
    }),'gyro controls fill the viewport without a header or outer margins');
    assert(await phone.evaluate(()=>{
      const rect=name=>document.querySelector(`[data-control=${name}]`).getBoundingClientRect();
      const reverse=rect('reverse'),brake=rect('brake'),drive=rect('gas'),horn=rect('horn');
      return [reverse,brake,drive].every(r=>r.width>innerWidth*.28&&r.height>innerHeight*.45)
        &&reverse.right<brake.left&&brake.right<drive.left
        &&horn.left===reverse.left&&horn.bottom<reverse.top;
    }),'separate large Reverse, Brake and Drive pads in tilt mode');
    assert(await phone.evaluate(()=>[...document.querySelectorAll('.driving-controls button:disabled')].length===0));
    await phone.screenshot({path:'artifacts/phone-controller/simple-landscape.png'});
    assert(await phone.locator('#open-settings').evaluate(button=>{
      const r=button.getBoundingClientRect();return r.width>=44&&r.height>=44&&!button.disabled
        &&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#open-settings')===button;
    }),'in-panel Settings is visible and clickable');
    checks.push('scan pairs automatically; desktop panel closes; one iOS permission tap; Reverse, Brake, Horn and Drive are visible in landscape');

    const cdp=await context.newCDPSession(phone);
    const point=async name=>{const r=await phone.locator(`[data-control=${name}]`).boundingBox();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};};
    const press=async names=>{await phone.waitForFunction(()=>!document.querySelector('[data-control=gas]').disabled);const points=await Promise.all(names.map(point));await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points.map((p,i)=>({...p,id:i+1}))});};
    const release=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await sensor(20);await press(['gas','horn']);
    await desktop.waitForFunction(()=>{const s=__phoneHarness.sample();return s.gas===1&&s.steering>.5&&s.horn;});
    await phone.screenshot({path:'artifacts/phone-controller/pressed-landscape.png'});
    // No more sensor events: a stationary phone must remain connected and steer.
    await phone.waitForTimeout(1800);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.armed),true);
    assert((await desktop.evaluate(()=>__phoneHarness.sample().steering))>.5);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await desktop.waitForFunction(()=>__phoneHarness.sample().gas===0&&!__phoneHarness.sample().horn);
    await press(['brake']);await desktop.waitForFunction(()=>__phoneHarness.sample().brake);await release();
    checks.push('tilt is default; simultaneous Drive and Horn reach the game; idle sensors keep steering; cancellation releases every control');

    await press(['reverse']);await desktop.waitForFunction(()=>__phoneHarness.sample().reverse===1&&__phoneHarness.sample().gas===0);
    await phone.screenshot({path:'artifacts/phone-controller/reverse-tilt.png'});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await desktop.waitForFunction(()=>__phoneHarness.sample().reverse===0);
    await press(['gas','reverse']);await desktop.waitForFunction(()=>{const s=__phoneHarness.sample();return s.brake&&s.gas===0&&s.reverse===0;});await release();
    await press(['reverse']);await desktop.waitForFunction(()=>__phoneHarness.sample().reverse===1);
    await phone.evaluate(()=>document.querySelector('#open-settings').click());
    await desktop.waitForFunction(()=>!__phoneHarness.input.state.armed&&__phoneHarness.sample().reverse===0);
    await release();await phone.click('#close-settings');await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().reverse),0);
    checks.push('Reverse is transmitted while held, cancels cleanly, clears on settings, and simultaneous Drive/Reverse brakes instead of applying conflicting throttle');

    await press(['gas']);await desktop.waitForFunction(()=>__phoneHarness.sample().gas===1);
    await phone.evaluate(()=>window.__dropInputs=true);await phone.waitForTimeout(550);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.armed),true);
    await phone.evaluate(()=>window.__dropInputs=false);
    await desktop.evaluate(()=>window.__dropStatus=true);await phone.waitForTimeout(1400);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.armed),true);
    await desktop.evaluate(()=>window.__dropStatus=false);
    checks.push('550 ms input jitter and 1.4 s delayed status do not force a disconnect or manual restart');

    const oldFrame=await phone.evaluate(()=>window.__lastInput);
    await phone.evaluate(()=>window.__dropInputs=true);await desktop.waitForFunction(()=>__phoneHarness.input.state.reason==='signal-lost');
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().brake),true);
    await phone.evaluate(()=>window.__dropInputs=false);
    await phone.waitForFunction(()=>document.querySelector('#connection-state').textContent==='Release the buttons');
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().gas),0);
    await release();await desktop.waitForFunction(()=>__phoneHarness.input.state.armed&&__phoneHarness.sample().gas===0);
    await phone.evaluate(frame=>__channels.find(c=>c.label==='everwild-driving-v1'&&c.readyState==='open').send(frame),oldFrame);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().gas),0);
    checks.push('long input loss brakes without unpairing; releasing controls re-arms automatically; stale throttle packets stay rejected');

    for(const page of [phone,desktop])await page.evaluate(()=>{for(const socket of __sockets)if(socket.readyState===WebSocket.OPEN&&socket.url.includes('/peerjs')){socket.dispatchEvent(new Event('error'));socket.close();}});
    await press(['gas']);await desktop.waitForFunction(()=>__phoneHarness.sample().gas===1);await phone.waitForTimeout(1200);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.connected),true);await release();
    checks.push('signalling socket errors and reconnects do not tear down a healthy driving channel');

    await press(['gas']);await desktop.waitForFunction(()=>__phoneHarness.sample().gas===1);
    await phone.evaluate(()=>__channels.find(c=>c.label==='everwild-driving-v1'&&c.readyState==='open').close());
    // The fixture samples driving input on its own 16 ms game tick. Wait for
    // that tick as well as the transport event before inspecting the brake.
    await desktop.waitForFunction(()=>!__phoneHarness.input.state.connected&&__phoneHarness.sample().gas===0&&__phoneHarness.sample().brake,null,{timeout:1000});
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().gas),0);await release();
    await desktop.waitForFunction(()=>__phoneHarness.input.state.connected&&__phoneHarness.input.state.armed);
    assert.equal(await desktop.locator('[data-link]').inputValue(),link);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().gas),0);
    assert((await phone.evaluate(()=>__pcs.filter(pc=>pc.connectionState!=='closed').length))<=1);
    checks.push('a real data-channel close reconnects automatically using the same QR; old connections are disposed and throttle stays released');

    await desktop.evaluate(()=>__phoneHarness.block(true));await phone.waitForFunction(()=>document.querySelector('[data-control=gas]').disabled);
    await phone.click('#open-settings');assert(await phone.locator('#controller-settings').isVisible());await phone.click('#close-settings');
    assert(await phone.locator('[data-control=gas]').isDisabled());
    await desktop.evaluate(()=>__phoneHarness.block(false));await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    await desktop.evaluate(()=>__phoneHarness.keys.add('brake'));await phone.waitForFunction(()=>document.querySelector('#connection-state').textContent==='Keyboard in control');
    await desktop.evaluate(()=>__phoneHarness.keys.clear());await phone.waitForTimeout(250);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.armed),false);
    await press(['gas']);await desktop.waitForFunction(()=>__phoneHarness.input.state.armed&&__phoneHarness.sample().gas===1);await release();
    await phone.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.armed),true);
    await phone.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
    await desktop.waitForFunction(()=>!__phoneHarness.input.state.armed);
    await phone.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    checks.push('pause/resume works without Start buttons; keyboard keeps priority until a fresh phone press; blur is harmless and actual backgrounding stops input');

    await phone.click('#open-settings');await desktop.waitForFunction(()=>!__phoneHarness.input.state.armed);
    await phone.uncheck('#tilt-enabled');await phone.waitForFunction(()=>document.querySelector('.driving-controls').dataset.skin==='touch');
    await phone.screenshot({path:'artifacts/phone-controller/simple-settings.png'});await phone.click('#close-settings');
    await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);assert.equal(await phone.locator('#touch-steering').isVisible(),true);
    await phone.screenshot({path:'artifacts/phone-controller/touch-landscape.png'});
    await press(['left','gas']);await desktop.waitForFunction(()=>__phoneHarness.sample().steering===-1&&__phoneHarness.sample().gas===1);await release();
    await press(['right','gas']);await desktop.waitForFunction(()=>__phoneHarness.sample().steering===1&&__phoneHarness.sample().gas===1);await release();
    await press(['left','reverse']);await desktop.waitForFunction(()=>__phoneHarness.sample().steering===-1&&__phoneHarness.sample().reverse===1);await release();
    await desktop.waitForFunction(()=>__phoneHarness.sample().reverse===0);
    checks.push('touch steering and Reverse work together and release to neutral');
    await phone.click('#open-settings');await phone.evaluate(()=>window.__motionPermission='denied');await phone.click('#tilt-enabled');
    await phone.waitForFunction(()=>!document.querySelector('#tilt-enabled').checked);assert.match(await phone.locator('#motion-message').innerText(),/declined/);
    await phone.evaluate(()=>window.__motionPermission='granted');await phone.check('#tilt-enabled');await sensor();await phone.click('#close-settings');
    await phone.waitForFunction(()=>document.querySelector('.driving-controls').dataset.skin==='tilt');
    await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    checks.push('settings disable and restore tilt; touch arrows work; denied motion permission falls back without disconnecting');

    await phone.setViewportSize({width:390,height:844});await phone.evaluate(()=>{window.__angle=0;window.dispatchEvent(new Event('orientationchange'));});await sensor();
    await phone.waitForFunction(()=>{const r=document.querySelector('#controller-page');return r.clientWidth>r.clientHeight;});
    assert(await phone.evaluate(()=>{const r=document.querySelector('#controller-page').getBoundingClientRect();return Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2;}));
    await phone.screenshot({path:'artifacts/phone-controller/simple-portrait-landscape.png'});
    await phone.click('#open-settings');await phone.screenshot({path:'artifacts/phone-controller/simple-portrait-settings.png'});await phone.click('#close-settings');
    assert(!requests.some(url=>/three(?:[/.?]|$)|jolt|\/src\/main.js|\.glb|\.wasm/.test(url)));
    checks.push('controller stays landscape even in a portrait-locked browser; settings remain accessible; phone loads no game assets');

    await phone.setViewportSize({width:667,height:320});
    await phone.evaluate(()=>{window.__angle=90;window.dispatchEvent(new Event('orientationchange'));});await sensor();
    await phone.click('#open-settings');await phone.uncheck('#tilt-enabled');await phone.click('#close-settings');
    await phone.waitForFunction(()=>document.querySelector('.driving-controls').dataset.skin==='touch');
    await phone.screenshot({path:'artifacts/phone-controller/compact-touch-landscape.png'});
    assert(await phone.evaluate(()=>[...document.querySelectorAll('.driving-controls button')].filter(button=>button.checkVisibility()).every(button=>{
      const r=button.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;
    })));
    assert(await phone.evaluate(()=>{
      const rect=name=>document.querySelector(`[data-control=${name}]`).getBoundingClientRect();
      const left=rect('left'),right=rect('right'),drive=rect('gas'),brake=rect('brake'),reverse=rect('reverse');
      return left.width>120&&right.width>120&&left.height>120&&left.right<drive.left&&right.left>drive.right
        &&left.x<innerWidth*.1&&right.right>innerWidth*.9
        &&reverse.left===drive.left&&Math.abs(brake.right-drive.right)<1&&reverse.right<brake.left
        &&brake.bottom<drive.top&&reverse.bottom<drive.top;
    }),'touch steering is at opposite edges with central pedals');
    // A thumb near the outer lower edge must be inside the visible Drive pad.
    const edge=await phone.locator('[data-control=gas]').boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(edge.x+edge.width-24),y:Math.round(edge.y+edge.height-24),id:1}]});
    await desktop.waitForFunction(()=>__phoneHarness.sample().gas===1);await release();
    await desktop.waitForFunction(()=>__phoneHarness.sample().gas===0);
    for(const name of ['left','right']){
      const turn=await phone.locator(`[data-control=${name}]`).boundingBox();
      const gasX=name==='right'?edge.x+24:edge.x+edge.width-24;
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(gasX),y:Math.round(edge.y+edge.height/2),id:1},{x:Math.round(turn.x+turn.width/2),y:Math.round(turn.y+turn.height/2),id:2}]});
      await desktop.waitForFunction(sign=>__phoneHarness.sample().gas===1&&__phoneHarness.sample().steering===sign,name==='right'?1:-1);
      await release();await desktop.waitForFunction(()=>__phoneHarness.sample().gas===0);
    }
    assert(!requests.some(url=>/\/(brake|drive|horn)\.webp/.test(url)),'decorative prop renders are not downloaded');
    checks.push('steering pads sit at opposite screen edges; central Drive works from either side while the other thumb steers');

    const design=JSON.parse(fs.readFileSync('assets/source/controller-console/design.json'));
    assert(await phone.evaluate(bounds=>{
      const panel=document.querySelector('.driving-controls').getBoundingClientRect();
      return Object.entries(bounds).every(([name,[x,y,w,h]])=>{
        const r=document.querySelector(name==='settings'?'#open-settings':`[data-control=${name}]`).getBoundingClientRect();
        return Math.abs(r.left-panel.left-x*panel.width)<1&&Math.abs(r.top-panel.top-y*panel.height)<1
          &&Math.abs(r.width-w*panel.width)<1&&Math.abs(r.height-h*panel.height)<1;
      });
    },design.touch),'button hit targets align with the Blender model rectangles');
    const art=JSON.parse(fs.readFileSync('public/assets/controller-console/provenance.json'));
    assert(art.files.every(file=>file.cyclesRender.engine==='CYCLES'&&file.cyclesRender.samples>=128));
    assert(art.files.reduce((sum,file)=>sum+file.bytes,0)<design.runtimeBudgetBytes);
    checks.push('both Cycles skins decode; the artwork and touch bounds share model coordinates; static image budget passes');
    checks.push('in-panel Settings stays accessible before motion permission, while paused, in both steering modes and portrait-locked layout');

    await phone.close();await desktop.waitForFunction(()=>!__phoneHarness.input.state.connected);
    const android=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    await android.addInitScript(()=>{delete DeviceOrientationEvent.requestPermission;Object.defineProperty(screen.orientation,'angle',{get:()=>90});});
    const autoPhone=await android.newPage();autoPhone.on('pageerror',error=>errors.push(error.message));
    await autoPhone.route('**/assets/controller-console/*.webp',route=>route.abort());await autoPhone.goto(link);
    await desktop.waitForFunction(()=>__phoneHarness.input.state.connected&&__phoneHarness.input.state.armed);
    await autoPhone.evaluate(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:0,gamma:-60})));
    assert.equal(await autoPhone.locator('#permission-gate').isVisible(),false);
    checks.push('Android-style motion support pairs and drives with no setup tap or new QR after a previous phone closes');
    assert.equal(await autoPhone.locator('.driving-controls').getAttribute('data-skin'),null);
    assert(await autoPhone.locator('[data-control=gas]').evaluate(button=>getComputedStyle(button).color!=='rgba(0, 0, 0, 0)'));
    const fallbackInput=await android.newCDPSession(autoPhone),fallbackPad=await autoPhone.locator('[data-control=gas]').boundingBox();
    await fallbackInput.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(fallbackPad.x+fallbackPad.width/2),y:Math.round(fallbackPad.y+fallbackPad.height/2),id:1}]});
    await desktop.waitForFunction(()=>__phoneHarness.sample().gas===1);
    await fallbackInput.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await desktop.waitForFunction(()=>__phoneHarness.sample().gas===0);
    checks.push('failed artwork downloads leave visible, functional fallback controls and do not interrupt pairing');
    await desktop.click('#pair');await desktop.click('[data-disconnect]');await desktop.waitForFunction(()=>!__phoneHarness.input.state.connected);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().gas),0);await autoPhone.close();await android.close();
    checks.push('desktop disconnect revokes the old session');

    if(process.env.PHONE_TEST_GAME){
      console.log('Checking actual game integration…');
      const game=await browser.newPage({viewport:{width:960,height:640}});game.setDefaultTimeout(240000);game.on('pageerror',error=>errors.push(error.message));
      await game.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:value=>{api=value;queueMicrotask(()=>api.stop?.());}});});
      await game.route('https://**/*',route=>route.fulfill({status:503,body:'Offline game capture'}));
      await game.goto(base+'/?qa=1&menu=1&seed=evergreen',{waitUntil:'domcontentloaded',timeout:120000});
      await game.waitForFunction(()=>window.__everwild?.snapshot().frames>0,null,{timeout:600000});await game.evaluate(()=>__everwild.stop());
      await game.waitForSelector('#loading',{state:'detached'});
      assert.equal(await game.evaluate(()=>__everwild.ui().screen),'home');assert(await game.locator('#phone-controller').isVisible());
      await game.screenshot({path:'artifacts/phone-controller/game-title-pairing-menu.png'});
      await game.click('#phone-controller');await game.waitForSelector('[data-qr]:not([hidden])');
      await game.keyboard.press('Escape');assert.equal(await game.evaluate(()=>__everwild.ui().screen),'home');
      assert.equal(await game.evaluate(()=>__everwild.snapshot().paused),true);
      await game.click('#phone-controller');await game.waitForSelector('[data-qr]:not([hidden])');
      await game.screenshot({path:'artifacts/phone-controller/simple-game-pairing.png',timeout:240000});
      const actualPhone=await context.newPage();actualPhone.on('pageerror',error=>errors.push(error.message));await actualPhone.goto(await game.locator('[data-link]').inputValue());
      await game.waitForFunction(()=>__everwild.snapshot().phoneController.connected);if(await actualPhone.locator('#permission-gate').isVisible())await actualPhone.click('#allow-motion');
      await actualPhone.evaluate(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:0,gamma:-60})));
      await game.waitForFunction(()=>!document.querySelector('dialog.phone-pairing').open);
      assert.equal(await game.evaluate(()=>__everwild.ui().screen),'home');
      assert.equal(await game.evaluate(()=>__everwild.snapshot().phoneController.armed),false);
      await game.click('[data-menu-action=drive]');await game.waitForFunction(()=>__everwild.snapshot().phoneController.armed);
      await game.keyboard.press('Escape');await actualPhone.waitForFunction(()=>document.querySelector('[data-control=gas]').disabled);
      assert.equal(await game.evaluate(()=>__everwild.snapshot().phoneController.armed),false);
      await game.screenshot({path:'artifacts/phone-controller/game-pause-pairing-menu.png'});
      assert(await game.locator('#phone-controller').isVisible());await game.click('#phone-controller');
      assert(await game.locator('dialog.phone-pairing').evaluate(dialog=>dialog.open));
      await game.click('[data-close]');await game.waitForFunction(()=>__everwild.snapshot().phoneController.armed);
      checks.push('actual game title/pause menus open pairing; cancelling and pairing from title stay on title until Play; closing connected pairing from pause resumes neutral control');
      await actualPhone.close();await game.close();
    }
    assert.deepEqual(errors,[]);
    const result={passed:true,checks,errors,transport:process.env.PHONE_TEST_TURN_BIN?'local TURN over TCP':'direct local WebRTC',phoneRequests:requests.length};
    fs.writeFileSync('artifacts/phone-controller/browser.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
  }catch(error){
    if(desktop&&!desktop.isClosed()){console.error('Desktop:',await desktop.locator('body').innerText());console.error('Host state:',await desktop.evaluate(()=>window.__phoneHarness?.sample()));}
    if(phone&&!phone.isClosed()){console.error('Phone:',await phone.locator('body').innerText());await phone.screenshot({path:'artifacts/phone-controller/failure.png'});}
    throw error;
  }finally{await browser.close();await vite.close();signalServer.close();relay?.kill('SIGTERM');}
})().then(()=>process.exit(0)).catch(error=>{console.error(error);process.exit(1);});
