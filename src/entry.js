import {textures} from './departure/textures.js';
import {prepareLayout} from './drive-layout.js';
import {primePhoneScans} from './render/opening-scans.js';
import {primeAtlas,departure} from './atlas-prefetch.js';
import './entry.css';
import {isMobileDevice,tryPhoneWebGL,driveGuard} from './entry-device.js';
import {initializeUsageAnalytics,usageEvent} from './usage-analytics.js';

initializeUsageAnalytics();

const mobile = isMobileDevice(navigator);
document.documentElement.dataset.device = mobile ? 'mobile' : 'desktop';

// On older phones check for a renderable half-float colour target before
// fetching the county. Reuse this canvas if we need the WebGL 2 backend.
function compatibleCanvas() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {alpha:false, depth:false, antialias:false, powerPreference:'high-performance'});
    if (gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) {
      canvas.id = 'mobile-surface';
      document.getElementById('game').appendChild(canvas);
      return true;
    }
  } catch {}
  return false;
}
const probeGL = driveGuard.safe || (mobile && (!navigator.gpu || tryPhoneWebGL()));
const useGL = probeGL && compatibleCanvas();
if (mobile && !navigator.gpu && !useGL) {
  document.getElementById('app').remove();
  document.body.dataset.uiState = 'mobile';
  document.getElementById('mobile-entry').hidden = false;
  const backdrop = document.getElementById('mobile-scenery');
  // The compatibility screen stays independent of the engine.
  backdrop.addEventListener('error', () => { backdrop.hidden = true; });
  backdrop.src = '/assets/ui/mobile-night.jpg';
  const button = document.getElementById('copy-desktop-link');
  const field = document.getElementById('desktop-link');
  const status = document.getElementById('desktop-link-status');
  field.value = location.href;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      usageEvent('desktop_link_copied');
      status.textContent = 'Link copied.';
    } catch {
      field.hidden = false;
      field.focus();
      field.select();
      status.textContent = 'Copy this link and open it on your computer.';
    }
    status.hidden = false;
  });
} else {
  document.getElementById('mobile-entry').remove();
  try {
    const params=new URLSearchParams(location.search);
    const quick=departure&&!driveGuard.reduced&&params.get('view')!=='cockpit'&&!params.has('time')&&!params.has('weather');
    const layoutReady=prepareLayout(mobile);
    if(quick){
      // Start the longest dependency chains in parallel with module discovery.
      for(const href of [new URL('jolt-physics/jolt-physics.wasm.wasm',import.meta.url),
        new URL('../assets/alder-block.gz',import.meta.url),'/assets/phone/sedan.glb',
        '/assets/crosstown/fixtures.glb','/assets/uploaded-car-surfaces.json']){
        const hint=document.createElement('link');
        hint.rel='preload';hint.as='fetch';hint.crossOrigin='anonymous';hint.href=href;
        document.head.append(hint);
      }
      for(const path of Object.values(textures)){
        const hint=document.createElement('link');
        hint.rel='preload';hint.as='image';hint.crossOrigin='anonymous';hint.href='/assets/'+path;
        document.head.append(hint);
      }
      const startup=import('./departure/start.js');
      await layoutReady;
      document.getElementById('app').hidden=false;
      try{
        await (await startup).openBlock(mobile);
        // Give the first playable street uncontested time for input and ignition.
        await new Promise(resolve=>setTimeout(resolve,3500));
      }catch(error){console.warn('Using full county start',error);}
    }
    primeAtlas(mobile||driveGuard.safe);
    if(mobile&&!driveGuard.reduced)primePhoneScans(driveGuard.safe);
    const engine=import('./main.js');
    void engine.catch(()=>{});
    await layoutReady;
    if (mobile) {
      document.getElementById('game').setAttribute('aria-label', 'Slide up the left control to set power. Lift to keep it or slide back to idle. Hold Brake to slow down. Release to resume power. Slide below idle to reverse. Follow the right arc to steer and lift to centre. Drag the scenery to look around. Open Settings for the camera and car controls.');
    }
    document.getElementById('app').hidden = false;
    // The title scene must never hold up the county or an automatic drive.
    if(!quick)void import('./storm-splash.js').then(({openStormSplash})=>openStormSplash()).catch(()=>{});
    await engine;
  } catch (error) {
    console.error('Unable to load Everwild:', error);
    document.getElementById('app').hidden = false;
    document.getElementById('loading').hidden = true;
    document.getElementById('error').hidden = false;
  }
}
