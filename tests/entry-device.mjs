import assert from 'node:assert/strict';
import {isMobileDevice,createDriveGuard,storyGraphicsRetry} from '../src/entry-device.js';

const story='https://example.org/play/?story=v7&mode=elsewhere&view=cockpit';
for(const code of ['WEBGPU_GL_FALLBACK','WEBGPU_UNAVAILABLE']){
  const direct='https://example.org/?entry=drive&mode=free&opening=0&view=chase';
  assert.equal(storyGraphicsRetry(direct,code,true),direct+'&graphics=safe');
  assert.equal(storyGraphicsRetry(direct+'&graphics=safe',code,true),null);
  assert.equal(storyGraphicsRetry(direct,code,false),null);
  const drive=story.replace('v7','still');
  assert.equal(storyGraphicsRetry(drive,code,true),drive+'&graphics=safe');
  assert.equal(storyGraphicsRetry(drive+'&graphics=safe',code,true),null);
  const retry=storyGraphicsRetry(story+'#road',code,true);
  assert.equal(retry,story+'&graphics=safe#road');
  assert.equal(storyGraphicsRetry(retry,code,true),null);
  assert.equal(storyGraphicsRetry(story+'&graphics=native',code,true),null);
  assert.equal(storyGraphicsRetry(story,code,false),null);
  assert.equal(storyGraphicsRetry(story.replace('v7','v6'),code,true),null);
  assert.equal(storyGraphicsRetry(story.replace('elsewhere','roam'),code,true),null);
}
assert.equal(storyGraphicsRetry(story,'MAP_FAILURE',true),null);

for (const userAgent of [
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile',
  'Mozilla/5.0 (Linux; Android 14; Tablet)',
  'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)',
]) assert(isMobileDevice({userAgent}), userAgent);
assert(isMobileDevice({userAgentData:{mobile:true}}));
assert(isMobileDevice({userAgentData:{mobile:false,platform:'Android'}}), 'Android desktop-mode client hints');
assert(isMobileDevice({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',platform:'MacIntel',maxTouchPoints:5}), 'iPadOS desktop mode');
assert(!isMobileDevice({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',platform:'Win32',maxTouchPoints:10}), 'touchscreen Windows laptops remain supported');
assert(!isMobileDevice({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',platform:'MacIntel',maxTouchPoints:0}));
assert(!isMobileDevice({userAgent:'Mozilla/5.0 (X11; Linux x86_64)',platform:'Linux x86_64',maxTouchPoints:0}));
console.log('Phones, tablets and iPadOS use the touch profile. Touchscreen laptops keep the desktop profile.');

const items=new Map([['elsewhere.position.v1','keep']]);
function tab(search=''){
  const page=new EventTarget();
  page.location={search};
  page.sessionStorage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
  return {page,guard:createDriveGuard(page)};
}
const first=tab();
assert.equal(first.guard.safe,false);
first.guard.start();
assert.equal(tab().guard.safe,true,'Abrupt termination leaves a retry signal');
assert.equal(tab().guard.reduced,true);
assert.equal(tab('?qa=1').guard.safe,false);
first.page.dispatchEvent(new Event('pagehide'));
assert.equal(tab().guard.safe,false,'Ordinary navigation keeps normal graphics');
first.page.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
assert.equal(tab().guard.safe,true,'Restored tabs resume protection');
first.guard.fail();
first.page.dispatchEvent(new Event('pagehide'));
const next=tab();
assert.equal(next.guard.safe,true,'An explicit error survives the retry reload');
next.guard.start();
next.page.dispatchEvent(new Event('pagehide'));
assert.equal(tab().guard.safe,false);
assert.equal(tab('?graphics=safe').guard.safe,true);
assert.equal(tab('?graphics=safe').guard.reduced,true);
assert.deepEqual([...items],[['elsewhere.position.v1','keep']]);
const locked=new EventTarget();
Object.defineProperty(locked,'sessionStorage',{get(){throw Error('private storage');}});
const unavailable=createDriveGuard(locked);
unavailable.start();
unavailable.fail();
locked.dispatchEvent(new Event('pagehide'));
assert(createDriveGuard({navigator:{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)'}}).safe);
assert.equal(createDriveGuard({navigator:{userAgent:'iPhone'}}).reduced,false);
assert(!createDriveGuard({navigator:{userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 9)'}}).safe);
assert(!createDriveGuard({navigator:{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)'}}).safe);
