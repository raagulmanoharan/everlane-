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
  try{
    desktop=await browser.newPage({viewport:{width:1100,height:760}});
    const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    await context.addInitScript(()=>{
      window.__motionPermission='denied';DeviceOrientationEvent.requestPermission=async()=>window.__motionPermission;
      const send=RTCDataChannel.prototype.send;
      RTCDataChannel.prototype.send=function(data){if(window.__dropInputs && this.label==='everwild-driving-v1')return;return send.call(this,data);};
    });
    phone=await context.newPage();phone.on('request',request=>requests.push(request.url()));
    for(const page of [desktop,phone]){await page.addInitScript(()=>{window.__rtc=[];const Native=RTCPeerConnection;window.RTCPeerConnection=class extends Native{constructor(...args){super(...args);const log={events:[],channels:[]};window.__rtc.push(log);for(const name of ['iceconnectionstatechange','connectionstatechange','signalingstatechange'])this.addEventListener(name,()=>log.events.push([name,this.iceConnectionState,this.connectionState,this.signalingState]));this.addEventListener('icecandidate',e=>log.events.push(['candidate',e.candidate?.candidate]));this.addEventListener('datachannel',e=>log.events.push(['datachannel',e.channel.label,e.channel.readyState]));this.addEventListener('icecandidateerror',e=>log.events.push(['iceerror',e.errorText]));}createDataChannel(...args){const c=super.createDataChannel(...args),log=window.__rtc.at(-1);log.channels.push({label:c.label,ordered:c.ordered,maxRetransmits:c.maxRetransmits});c.addEventListener('message',event=>{try{const m=JSON.parse(typeof event.data==='string'?event.data:new TextDecoder().decode(event.data));if(m.type==='status')window.__lastPhoneStatus=m;}catch{}});c.addEventListener('open',()=>log.events.push(['channelopen',c.label]));return c;}};});page.setDefaultTimeout(20000);page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});page.on('console',m=>{if(m.type()==='error')console.error(m.text());});}
    await desktop.goto(base+'/tests/fixtures/phone-host.html');await desktop.click('#pair');
    await desktop.waitForSelector('[data-qr]:not([hidden])');
    const link=await desktop.locator('[data-link]').inputValue();assert(link.includes('/controller.html#host=ew-'));
    await desktop.screenshot({path:'artifacts/phone-controller/pairing.png'});
    await phone.goto(link);
    await desktop.waitForFunction(()=>__phoneHarness.input.state.connected);
    await desktop.click('[data-play]');
    await phone.waitForFunction(()=>!document.querySelector('#start-driving').disabled);
    await phone.click('#start-driving');await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    assert(await phone.evaluate(()=>__rtc.some(pc=>pc.channels.some(c=>c.label==='everwild-driving-v1'&&!c.ordered&&c.maxRetransmits===0))));checks.push('QR link pairs two browser contexts over real WebRTC with unordered, zero-retransmit input');
    const cdp=await context.newCDPSession(phone);
    const point=async selector=>{const r=await phone.locator(selector).boundingBox();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};};
    let gas=await point('[data-pedal="gas"]'),pad=await phone.locator('#steering-pad').boundingBox();
    const startTouch=async points=>{await phone.waitForFunction(()=>!document.querySelector('[data-pedal=gas]').disabled);return cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points.map((p,i)=>({...p,id:i+1}))});};
    const endTouch=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await startTouch([gas,{x:Math.round(pad.x+pad.width*.82),y:Math.round(pad.y+pad.height/2)}]);
    await desktop.waitForFunction(()=>{const s=__phoneHarness.sample();return s.gas===1&&s.steering>.5;});
    await phone.screenshot({path:'artifacts/phone-controller/touch-landscape.png'});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await desktop.waitForFunction(()=>{const s=__phoneHarness.sample();return s.gas===0&&s.steering===0;});
    checks.push('simultaneous touch steering and throttle; cancellation releases both');
    await startTouch([await point('[data-pedal="reverse"]')]);await desktop.waitForFunction(()=>__phoneHarness.sample().reverse===1);await endTouch();
    await startTouch([await point('[data-pedal="handbrake"]')]);await desktop.waitForFunction(()=>__phoneHarness.sample().handbrake);await endTouch();
    await startTouch([await point('[data-pedal="brake"]')]);await desktop.waitForFunction(()=>__phoneHarness.sample().brake);await endTouch();
    checks.push('reverse, handbrake and brake travel through the real input channel');

    await startTouch([gas]);await desktop.waitForFunction(()=>__phoneHarness.sample().gas===1);
    await desktop.evaluate(()=>__phoneHarness.block(true));await desktop.waitForFunction(()=>!__phoneHarness.input.state.armed);await phone.waitForFunction(()=>document.querySelector('#start-driving').disabled);
    await endTouch();await desktop.evaluate(()=>__phoneHarness.block(false));
    await phone.waitForFunction(()=>!document.querySelector('#start-driving').disabled);
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().gas),0);
    await phone.click('#start-driving');await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    await desktop.evaluate(()=>__phoneHarness.keys.add('brake'));await desktop.waitForFunction(()=>__phoneHarness.input.state.reason==='keyboard');
    await desktop.evaluate(()=>__phoneHarness.keys.clear());
    await phone.waitForFunction(()=>document.querySelector('#start-driving').textContent==='Start driving');
    checks.push('desktop pause and keyboard takeover require explicit neutral restart');

    await phone.click('#enable-tilt');assert.match(await phone.locator('#motion-message').innerText(),/declined/);
    await phone.evaluate(()=>window.__motionPermission='granted');await phone.click('#enable-tilt');
    await phone.evaluate(()=>{window.__beta=65;window.__gamma=0;window.__angle=0;Object.defineProperty(screen.orientation,'angle',{configurable:true,get:()=>window.__angle});window.__sensor=setInterval(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:window.__beta,gamma:window.__gamma})),40);});
    await phone.waitForFunction(()=>!document.querySelector('#start-driving').disabled);await phone.click('#start-driving');
    await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    await phone.evaluate(()=>window.__gamma=35);await desktop.waitForFunction(()=>__phoneHarness.sample().steering<-.3);
    await phone.screenshot({path:'artifacts/phone-controller/tilt-landscape.png'});
    await phone.evaluate(()=>{window.__angle=90;window.__beta=0;window.__gamma=-60;window.dispatchEvent(new Event('orientationchange'));});
    await desktop.waitForFunction(()=>!__phoneHarness.input.state.armed);const rotatedEpoch=await desktop.evaluate(()=>__phoneHarness.input.state.epoch);await phone.waitForFunction(epoch=>window.__lastPhoneStatus?.epoch===epoch&&!document.querySelector('#start-driving').disabled,rotatedEpoch);
    await phone.click('#start-driving');await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    await phone.evaluate(()=>window.__beta=20);await desktop.waitForFunction(()=>__phoneHarness.sample().steering>.5);
    checks.push('denied motion permission retains touch; granted motion provides calibrated analogue steering; rotation stops and recentres');

    await phone.evaluate(()=>window.__dropInputs=true);await desktop.waitForFunction(()=>__phoneHarness.input.state.reason==='signal-lost');
    assert.equal(await desktop.evaluate(()=>__phoneHarness.sample().brake),true);
    await phone.evaluate(()=>window.__dropInputs=false);
    await phone.waitForFunction(()=>document.querySelector('#start-driving').textContent==='Start driving');
    assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.armed),false);
    await phone.click('#start-driving');await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    await phone.evaluate(()=>window.dispatchEvent(new Event('blur')));await desktop.waitForFunction(()=>!__phoneHarness.input.state.armed);
    checks.push('400 ms lost-input watchdog brakes; restored packets do not auto-resume; phone blur releases control');

    await phone.setViewportSize({width:390,height:844});await phone.screenshot({path:'artifacts/phone-controller/portrait.png'});
    assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'portrait has no horizontal overflow');
    assert(!requests.some(url=>/three(?:[/.?]|$)|jolt|\/src\/main.js|\.glb|\.wasm/.test(url)),'phone never loads game engine or assets');
    checks.push('portrait layout fits; phone loads no Three.js, Jolt, world or 3D assets');

    // A second phone may know the host ID but cannot authenticate without the QR secret.
    const intruder=await context.newPage(),bad=new URL(link);const params=new URLSearchParams(bad.hash.slice(1));params.set('token',crypto.randomUUID());bad.hash=params.toString();
    await intruder.goto(bad.href);await intruder.waitForFunction(()=>document.querySelector('#connection-state').textContent==='Disconnected',{timeout:20000});
    assert.equal(await desktop.evaluate(()=>__phoneHarness.input.state.connected),true);await intruder.close();
    checks.push('another phone cannot replace the paired controller with a wrong token');

    await phone.close();await desktop.waitForFunction(()=>!__phoneHarness.input.state.connected);
    await desktop.click('#pair');await desktop.click('[data-disconnect]');await desktop.click('[data-retry]');
    await desktop.waitForSelector('[data-qr]:not([hidden])');const next=await desktop.locator('[data-link]').inputValue();assert.notEqual(next,link);
    const rejoined=await context.newPage();await rejoined.goto(next);await desktop.waitForFunction(()=>__phoneHarness.input.state.connected);
    await desktop.click('[data-play]');await rejoined.waitForFunction(()=>!document.querySelector('#start-driving').disabled);
    await rejoined.click('#start-driving');await desktop.waitForFunction(()=>__phoneHarness.input.state.armed);
    await desktop.click('#pair');await desktop.click('[data-disconnect]');await desktop.waitForFunction(()=>!__phoneHarness.input.state.connected);
    await rejoined.waitForFunction(()=>document.querySelector('#connection-state').textContent==='Disconnected');
    checks.push('phone close brakes; new QR rotates credentials; repeat pairing and desktop disconnect work');
    if(process.env.PHONE_TEST_GAME){
      console.log('Checking actual game integration…');
      const game=await browser.newPage({viewport:{width:960,height:640}});game.setDefaultTimeout(240000);game.on('pageerror',error=>errors.push(error.message));
      await game.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:value=>{api=value;queueMicrotask(()=>api.stop?.());}});});
      await game.route('https://**/*',route=>route.fulfill({status:503,body:'Offline game capture'}));
      await game.goto(base+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded',timeout:120000});
      await game.waitForFunction(()=>window.__everwild?.snapshot().frames>0,null,{timeout:600000});await game.evaluate(()=>__everwild.stop());
      await game.waitForSelector('#loading',{state:'detached'});await game.keyboard.press('Escape');await game.click('#phone-controller');await game.waitForSelector('[data-qr]:not([hidden])');
      await game.screenshot({path:'artifacts/phone-controller/game-pairing.png',timeout:240000});
      const actualPhone=await context.newPage();actualPhone.on('pageerror',error=>errors.push(error.message));await actualPhone.goto(await game.locator('[data-link]').inputValue());
      await game.waitForFunction(()=>__everwild.snapshot().phoneController.connected);await game.click('[data-play]');
      await actualPhone.waitForFunction(()=>!document.querySelector('#start-driving').disabled);await actualPhone.click('#start-driving');
      await game.waitForFunction(()=>__everwild.snapshot().phoneController.armed);
      await game.keyboard.press('Escape');assert.equal(await game.evaluate(()=>__everwild.snapshot().paused),true);
      await actualPhone.waitForFunction(()=>document.querySelector('#start-driving').disabled);assert.equal(await game.evaluate(()=>__everwild.snapshot().phoneController.armed),false);
      await game.keyboard.press('Escape');await actualPhone.waitForFunction(()=>!document.querySelector('#start-driving').disabled);assert.equal(await game.evaluate(()=>__everwild.snapshot().phoneController.armed),false);
      checks.push('actual 3D game pause menu pairs and arms the phone; Escape pauses remote input and requires restart');
      await actualPhone.close();await game.close();
    }
    assert.deepEqual(errors,[]);fs.writeFileSync('artifacts/phone-controller/browser.json',JSON.stringify({passed:true,checks,errors,transport:process.env.PHONE_TEST_TURN_BIN?'local TURN over TCP':'direct local WebRTC',phoneRequests:requests.length},null,2));console.log(JSON.stringify({passed:true,checks,errors},null,2));
  }catch(error){console.error('RTC',JSON.stringify({desktop:await desktop?.evaluate(()=>window.__rtc),phone:await phone?.evaluate(()=>window.__rtc)},null,2));console.error('Desktop:',await desktop?.locator('body').innerText());console.error('Phone:',await phone?.locator('body').innerText());await desktop?.screenshot({path:'artifacts/phone-controller/failure.png'});throw error;}finally{await browser.close();await vite.close();signalServer.close();relay?.kill('SIGTERM');}
})().then(()=>process.exit(0)).catch(error=>{console.error(error);process.exit(1);});
