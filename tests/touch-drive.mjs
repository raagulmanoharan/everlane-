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
    window.touch = createTouchDrive({app, blocked:()=>window.stopped,
      action:name=>window.actions.push(name)});
  });
  const session = await page.context().newCDPSession(page);
  const send = async (type, ...names) => {
    const touchPoints = await Promise.all(names.map(async (name,id) => {
      const [key, amount] = typeof name === 'string' ? [name] : name;
      const selector = amount === undefined ? '[data-touch-key='+key+']' : '[data-touch-rail='+key+']';
      const r = await page.locator(selector).boundingBox();
      assert(r,'touch control visible: '+key);
      const point = {x:r.x+r.width/2, y:r.y+r.height/2, id:id+1};
      if (amount !== undefined) {
        const {height,width} = page.viewportSize();
        const rotated = height > width, wheel = key === 'steering';
        const horizontal = rotated !== wheel;
        const span = horizontal ? r.width : r.height;
        // Normalised distances from the middle of the usable rail.
        const dist = Math.sign(amount)*4 + amount*(span/2-25);
        point[horizontal?'x':'y'] += (rotated || wheel ? 1 : -1)*dist;
      }
      return point;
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

  for (const [width,height] of [[844,390],[390,844],[568,320],[1024,768]]) {
    await page.setViewportSize({width,height});
    const hits = await page.evaluate(() => {
      // Exercise a notched phone with the home indicator present.
      document.documentElement.style.setProperty('--safe-left','46px');
      document.documentElement.style.setProperty('--safe-right','46px');
      document.documentElement.style.setProperty('--safe-bottom','21px');
      const buttons = [...document.querySelectorAll('.touch-drive button, #radio, #instant-camera')];
      return buttons.filter(button => {
        const r=button.getBoundingClientRect();
        return r.width<44 || r.height<44 || r.left<0 || r.top<0 || r.bottom>innerHeight || r.right>innerWidth ||
          document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button') !== button;
      }).map(el=>el.getAttribute('aria-label'));
    });
    assert.deepEqual(hits, [], 'reachable controls '+width+'×'+height);
    assert(!(await page.locator('#view').isVisible()));
    await send('touchStart','left','gas');
    await page.waitForFunction(()=>window.input().gas>.4 && window.input().steering<-.4);
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('[data-touch-key][aria-pressed=true]')].map(b=>b.dataset.touchKey).sort()),['gas','left']);
    await send('touchMove',['steering',.29],['throttle',-.4]);
    await input({brake:.4,steering:.29});
    assert(await page.evaluate(()=>{
      const a=window.touch.sample(window.keys);
      return a===window.touch.sample(window.keys) && a.size===2 && a.has('brake') && a.has('right') && !a.has('left') && !a.has('gas');
    }));
    await send('touchMove',['steering',0],['throttle',0]);
    await input();
    await send('touchMove',['steering',1],['throttle',.85]);
    await input({gas:.85,steering:1});
    await send('touchMove',['steering',-1],['throttle',-1]);
    await input({brake:1,steering:-1});
    await send('touchCancel');
    await input();
    await send('touchStart','reverse',['steering',1]);
    await input({reverse:1,steering:1});
    await send('touchEnd');
    await input();
  }
  await page.evaluate(() => {
    document.querySelector('.hud-radio').classList.add('is-on');
    document.getElementById('radio-controls').hidden=false;
  });
  for (const id of ['#radio-previous','#radio-next']) await page.tap(id,{timeout:1800});
  await send('touchStart','gas','reverse');
  await input({brake:1});
  await send('touchEnd');
  await page.evaluate(()=>{ window.keys.add('horn'); window.keys.add('right'); });
  await send('touchStart',['throttle',.2]);
  await input({gas:.2,steering:1});
  assert(await page.evaluate(()=>window.touch.sample(window.keys).has('horn')));
  await send('touchEnd');
  await input({steering:1});
  await page.evaluate(()=>window.keys.clear());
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
  await send('touchStart',['steering',-1],['throttle',-1]);
  await input({steering:-1,brake:1});
  await send('touchEnd');
  for (const name of ['engine','camera','reset','map']) await page.tap('[data-touch-action='+name+']');
  assert.deepEqual(await page.evaluate(()=>window.actions), ['engine','camera','reset','map']);
  await page.evaluate(()=>{document.body.dataset.uiState='paused'; window.touch.refresh()});
  assert(!(await page.locator('.touch-drive').isVisible()));
  await page.evaluate(()=>window.touch.dispose());
  assert.equal(await page.locator('.touch-drive').count(),0);
  assert.deepEqual(errors, []);
  console.log('Analogue touch controls passed on 4 layouts. Both thumbs, keyboard, slides, pedal conflicts, interruption, minimal HUD and actions exercised.');
} finally {
  await browser?.close();
  await host.close();
}
