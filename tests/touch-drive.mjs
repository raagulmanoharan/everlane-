// Exercise the real touch surface with Chromium multitouch events, without
// spending a WebGPU frame. The page uses the ordinary HUD and vehicle input.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const host = await openMapHost();
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
  const page = await browser.newPage({viewport:{width:844,height:390}, isMobile:true, hasTouch:true});
  const errors = [];
  page.setDefaultTimeout(2800);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(host.url);
  await page.evaluate(async () => {
    await import('/src/phone-layout.css');
    const {createTouchDrive} = await import('/src/touch-drive.js');
    const {uiIcon} = await import('/src/ui-icons.js');
    const {readVehicleInput} = await import('/src/vehicle-input.js');
    const app = document.querySelector('#app'), keys = new Set();
    app.hidden = false;
    document.querySelector('#loading').hidden = true;
    document.documentElement.dataset.device = 'mobile';
    document.body.dataset.uiState = 'playing';
    for (const el of app.querySelectorAll('[data-icon]')) el.innerHTML = uiIcon(el.dataset.icon);
    window.actions = [];
    window.keys = keys;
    window.input = () => readVehicleInput(window.touch.sample(keys));
    app.insertAdjacentHTML('beforeend','<div hidden class="settings-group"><label><input id="setting-sensitivity"></label></div>');
    window.touch = createTouchDrive({app, blocked:()=>window.stopped,
      action:name=>window.actions.push(name)});
  });
  const session = await page.context().newCDPSession(page);
  const send = async (type, ...names) => {
    const touchPoints = await Promise.all(names.map(async (name,id) => {
      const [key, amount, offset=0] = typeof name === 'string' ? [name] : name;
      const selector = amount === undefined ? '[data-touch-key='+key+']' : '[data-touch-rail='+key+'] .touch-scale';
      const r = await page.locator(selector).boundingBox();
      assert(r,'touch control visible: '+key);
      if (amount === undefined) return {x:r.x+r.width/2, y:r.y+r.height/2, id:id+1};
      const {height,width} = page.viewportSize();
      const rotated = height > width;
      const span = rotated ? r.width : r.height;
      let x, y;
      if (key === 'steering') {
        // Normalised angle, plus physical arc length in CSS pixels.
        const angle = (1+amount)*Math.PI/4 + offset/span;
        x = span*(1-Math.cos(angle));
        y = span*(1-Math.sin(angle));
      } else {
        x = (rotated ? r.height : r.width)/2;
        y = span*(1-amount) - offset;
      }
      return {x:rotated?r.x+r.width-y:r.x+x, y:rotated?r.y+x:r.y+y, id:id+1};
    }));
    return session.send('Input.dispatchTouchEvent',{type,touchPoints});
  };
  // CDP can acknowledge the compositor's touch cancellation before the
  // renderer dispatches pointercancel. Wait for delivery, never send a
  // second event to clear a stuck finger.
  const input = async (expect={}) => {
    const target={gas:0, brake:0, handbrake:0, reverse:0, steering:0, ...expect};
    await page.waitForFunction(t=>{
      const actual=window.input();
      return Object.keys(t).every(key=>Math.abs(t[key]-actual[key])<.025);
    },target,{polling:12,timeout:1200});
    const actual=await page.evaluate(()=>window.input());
    for(const [key,value] of Object.entries(target)) {
      assert(Math.abs(actual[key]-value)<.025, key+' expected '+value+' got '+actual[key]);
      if(!value) assert.equal(actual[key],0);
    }
  };

  // Check nominal thumb positions before applying the notch and home bar.
  const centre = async (selector,x,y,dx=.5,dy=.5) => {
    const r=await page.locator(selector).boundingBox();
    assert(r&&Math.abs(r.x+dx*r.width-x)<2&&Math.abs(r.y+dy*r.height-y)<2,
      selector+' misses its position '+JSON.stringify(r));
  };
  await centre('.pedals .touch-scale',48,295,.5,1);
  await centre('.pedals .touch-scale',48,85,.5,0);
  await centre('.steering .touch-scale',706,228,.2929,.2929);
  await centre('[data-touch-key=brake]',146,280);
  await centre('[data-touch-action=map]',48,366);
  await centre('[data-touch-key=handbrake]',146,366);
  await centre('[data-touch-action=settings]',820,366);
  await page.evaluate(()=>{
    for(let i=0;i<60;i++)window.touch.meters(12,6);
    window.touch.meters(90,0);
  });
  assert.deepEqual(await page.locator('.touch-trip span').allTextContents(),['0.1','43']);
  for (const [width,height] of [[844,390],[390,844],[568,320],[1024,768]]) {
    await page.setViewportSize({width,height});
    const hits = await page.evaluate(() => {
      // Exercise a notched phone with the home indicator present.
      document.documentElement.style.setProperty('--safe-left','46px');
      document.documentElement.style.setProperty('--safe-right','46px');
      document.documentElement.style.setProperty('--safe-bottom','21px');
      const buttons = [...document.querySelectorAll('.touch-drive button')];
      return buttons.filter(button => {
        const r=button.getBoundingClientRect();
        return r.width<44 || r.height<44 || r.left<0 || r.top<0 || r.bottom>innerHeight || r.right>innerWidth ||
          document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button') !== button;
      }).map(el=>el.getAttribute('aria-label'));
    });
    assert.deepEqual(hits, [], 'reachable controls '+width+'×'+height);
    assert.equal(await page.locator('.tools button:visible').count(),0);
    assert.equal(await page.locator('[data-touch-key=boost]').count(),0);
    assert.deepEqual(await page.locator('[data-touch-action]').evaluateAll(a=>a.map(e=>e.dataset.touchAction)),['map','settings']);
    await send('touchStart','left','gas');
    await page.waitForFunction(()=>window.input().gas>.35 && window.input().steering<-.4);
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('[data-touch-key][aria-pressed=true]')].map(b=>b.dataset.touchKey).sort()),['gas','left']);
    await send('touchMove',['steering',0,10],['throttle',0,8]);
    await input();
    await send('touchMove',['steering',.5],['throttle',.5]);
    await page.waitForFunction(()=>{
      const a=window.input();
      return a.steering>.29 && a.steering<.4 && a.gas>.45 && a.gas<.5;
    });
    assert(await page.evaluate(()=>{
      const a=window.touch.sample(window.keys);
      return a===window.touch.sample(window.keys) && a.size===2 && a.has('gas') && a.has('right') && !a.has('left') && !a.has('brake');
    }));
    await send('touchMove',['steering',1,18],['throttle',1,17]);
    await input({gas:1,steering:1});
    await send('touchEnd');
    await input({gas:1});
    // Service brake is momentary, even after releasing a set throttle.
    await send('touchStart','brake',['steering',-1,-12]);
    await input({brake:1,steering:-1});
    await send('touchEnd');
    await input({gas:1});
    await send('touchStart',['throttle',0,-16]);
    await input({reverse:.5});
    await send('touchMove',['throttle',0,-30]);
    await input({reverse:1});
    await send('touchEnd');
    await input();
    // Tap the actual lower edge of the moving track (the ring's centre),
    // including when the entire application is rotated into portrait.
    await send('touchStart',['throttle',.25]);
    await send('touchEnd');
    const gas = await page.evaluate(()=>window.input().gas);
    const ring = await page.locator('.pedals .touch-track').boundingBox();
    const px = height>width ? ring.x : ring.x+ring.width/2;
    const py = height>width ? ring.y+ring.height/2 : ring.y+ring.height;
    await page.touchscreen.tap(px,py);
    await input({gas});
    await send('touchStart','brake');
    await input({brake:1});
    await send('touchEnd');
    await input({gas});
    await send('touchStart',['throttle',1],['steering',-1]);
    await input({gas:1,steering:-1});
    await send('touchCancel');
    await input();
    await send('touchStart','reverse',['steering',1]);
    await input({reverse:1,steering:1});
    await send('touchEnd');
    await input();
  }
  assert.equal(await page.locator('.tools:visible').count(),0);
  const setPower = async () => {
    await send('touchStart',['throttle',1]);
    await send('touchEnd');
    await input({gas:1});
  };
  for (const key of ['reverse','handbrake']) {
    await setPower();
    await send('touchStart',key);
    await input({[key]:1});
    await send('touchEnd');
    await input();
  }
  await send('touchStart','gas','brake');
  await input({brake:1});
  await send('touchEnd');
  assert((await page.evaluate(()=>window.input())).gas>.4);
  await page.evaluate(()=>window.touch.clear());
  await input();
  await send('touchStart',['throttle',1],['throttle',0],['steering',1],['steering',-1]);
  await input({gas:1,steering:1});
  await send('touchEnd');
  await page.evaluate(()=>{ window.keys.add('horn'); window.keys.add('right'); });
  await input({gas:1,steering:1});
  assert(await page.evaluate(()=>window.touch.sample(window.keys).has('horn')));
  await send('touchStart',['steering',0]);
  await input({gas:1});
  await send('touchEnd');
  await input({gas:1,steering:1});
  await page.evaluate(()=>window.keys.add('handbrake'));
  await input({steering:1,handbrake:1});
  await page.evaluate(()=>window.keys.clear());
  await input();
  for (const name of ['orientationchange','blur','pagehide','visibilitychange']) {
    await setPower();
    await page.evaluate(n=>(n==='visibilitychange'?document:window).dispatchEvent(new Event(n)),name);
    await input();
  }
  await send('touchStart','handbrake',['steering',-1]);
  await input({handbrake:1,steering:-1});
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await input();
  await send('touchEnd');
  await page.evaluate(()=>document.querySelector('[data-control=gas]').addEventListener('pointerdown', e=>{
    window.lastId=e.pointerId;
  }, {once:true}));
  await send('touchStart','gas');
  await page.evaluate(()=>document.querySelector('[data-control=gas]').releasePointerCapture(window.lastId));
  await send('touchMove','brake');
  await input();
  await send('touchEnd');
  await send('touchStart','gas');
  await page.evaluate(()=>{window.stopped=true; window.touch.refresh()});
  assert(!(await page.locator('.touch-drive').isVisible()));
  await input();
  await page.evaluate(()=>{window.stopped=false; window.touch.refresh()});
  await send('touchMove','brake');
  await input();
  await send('touchEnd');
  await page.evaluate(()=>{
    document.body.classList.add('minimal-hud');
    document.querySelector('#game-hud').inert=true;
  });
  await send('touchStart',['steering',-1],'brake');
  await input({steering:-1,brake:1});
  await send('touchEnd');
  for (const name of ['map','settings']) await page.tap('[data-touch-action='+name+']');
  assert.deepEqual(await page.evaluate(()=>window.actions), ['map','settings']);
  await setPower();
  await page.evaluate(()=>{document.body.dataset.uiState='paused'; window.touch.refresh()});
  assert(!(await page.locator('.touch-drive').isVisible()));
  await input();
  await page.setViewportSize({width:844,height:390});
  const motion=await page.evaluate(async()=>{
    const toggle=document.querySelector('#tilt-steering');
    let permission='denied';
    Object.defineProperty(window,'DeviceOrientationEvent',{value:{requestPermission:async()=>permission}});
    Object.defineProperty(screen.orientation,'angle',{value:90});
    const tilt=beta=>{
      window.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta,gamma:-60}));
      return window.input().steering;
    };
    toggle.click();
    await Promise.resolve();
    const denied=!toggle.checked;
    permission='granted';
    toggle.click();
    await Promise.resolve();
    const paused=tilt(30);
    document.body.dataset.uiState='playing';
    window.touch.refresh();
    const center=tilt(0),dead=tilt(1),right=tilt(20),left=tilt(-20);
    window.keys.add('left');
    const keyboard=tilt(22);
    window.keys.clear();
    window.dispatchEvent(new Event('blur'));
    const reset=window.input().steering,neutral=tilt(15);
    toggle.click();
    const disabled=tilt(-25);
    return {denied,paused,center,dead,right,left,keyboard,reset,neutral,disabled};
  });
  assert(motion.denied&&motion.right>.5&&motion.left<-.5&&motion.keyboard===-1);
  for(const k of ['paused','center','dead','reset','neutral','disabled'])assert.equal(motion[k],0,k);
  await page.evaluate(()=>window.touch.dispose());
  assert.equal(await page.locator('#tilt-steering').count(),0);
  assert.equal(await page.locator('.touch-drive').count(),0);
  assert.deepEqual(errors, []);
  console.log('Touch driving passed on 4 layouts. Retained power, steering arc, neutral, braking, reverse, multiple fingers, keyboard, cancellation, minimal HUD, actions and simulated tilt exercised.');
} finally {
  await browser?.close();
  await host.close();
}
