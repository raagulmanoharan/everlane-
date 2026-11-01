import assert from 'node:assert/strict';
import {isMobileDevice} from '../src/entry-device.js';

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
console.log('Device entry: phones, tablets and iPadOS are gated; desktop and touchscreen laptops remain supported.');
