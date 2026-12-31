// A lost WebGPU device should not send a phone back into the same driver
// on every retry. Scope the preference to this tab, outside both saves.
const graphicsRetryKey = 'elsewhere.phone.webgl-retry';
export function rememberGPUFailure() {
  try { sessionStorage.setItem(graphicsRetryKey,'1'); } catch {}
}
export function tryPhoneWebGL() {
  try { return sessionStorage.getItem(graphicsRetryKey)==='1'; } catch { return false; }
}

export function isMobileDevice({userAgent = '', userAgentData, platform = '', maxTouchPoints = 0} = {}) {
  if (userAgentData?.mobile) return true;
  if (/Android|iOS/i.test(userAgentData?.platform || '')) return true;
  if (/Android|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(userAgent)) return true;
  // iPadOS can identify as desktop Safari. Touch alone must not block Windows
  // laptops, and viewport size must not block narrow desktop browser windows.
  return maxTouchPoints > 1 && (/Mac/i.test(platform) || /Macintosh/i.test(userAgent));
}

// On iPhone choose the bounded graphics path before creating the first
// canvas, including browsers that expose WebGPU in addition to WebGL 2.
export function isIPhone(device) {
  return /iPhone|iPod/i.test(device?.userAgent||'');
}

// A browser can kill a tab without reporting device loss or running any JS.
// Mark actual gameplay once, remove the marker on normal navigation and
// re-arm on back/forward restoration. No player data or per-frame writes.
const driveKey='elsewhere.drive.active.v1';
export function createDriveGuard(scope) {
  const params=new URLSearchParams(scope?.location?.search);
  const enabled=!!scope&&!params.has('qa');
  let interrupted=false,active=false,failed=false;
  if(enabled)try{interrupted=scope.sessionStorage.getItem(driveKey)==='1';}catch{}
  function mark(value){
    if(!enabled)return;
    try{
      if(value)scope.sessionStorage.setItem(driveKey,'1');
      else scope.sessionStorage.removeItem(driveKey);
    }catch{}
  }
  // A bounded queue and fixed backing store protect every iPhone. Reserve
  // the much smaller recovery image for an actual interruption or opt-in.
  const reduced=interrupted||params.get('graphics')==='safe';
  return {
    safe:isIPhone(scope?.navigator)||reduced,
    reduced,
    start(){
      if(!enabled||active)return;
      active=true;
      mark(true);
      scope.addEventListener('pagehide',()=>{if(!failed)mark(false);});
      scope.addEventListener('pageshow',event=>{if(event.persisted)mark(true);});
    },
    fail(){failed=true;mark(true);}
  };
}
export const driveGuard=createDriveGuard(globalThis.window);

// Retry the direct drive or opt-in desktop story, before the world has loaded. Use
// the existing compatibility entry so the canvas, asset tiers and post
// stack agree. An explicit graphics choice also bounds this to one retry.
export function storyGraphicsRetry(href,code,desktop){
  if(!desktop||!['WEBGPU_UNAVAILABLE','WEBGPU_GL_FALLBACK'].includes(code))return null;
  const url=new URL(href),params=url.searchParams;
  const openRoad=params.get('mode')==='free'&&params.get('opening')==='0';
  const story=['v7','still'].includes(params.get('story'))&&params.get('mode')==='elsewhere';
  if(!(openRoad||story)||params.has('graphics'))return null;
  params.set('graphics','safe');
  return url.href;
}
