import './entry.css';
import {isMobileDevice} from './entry-device.js';
import {initializeUsageAnalytics,usageEvent} from './usage-analytics.js';

initializeUsageAnalytics();

// Keep the WebGPU world and its styles behind this import boundary. A phone
// opening a shared destination must not fetch the engine just to see a notice.
if (isMobileDevice(navigator)) {
  document.getElementById('app').remove();
  document.body.dataset.uiState = 'mobile';
  document.getElementById('mobile-entry').hidden = false;
  const backdrop = document.getElementById('mobile-scenery');
  // Only phones fetch this full-resolution still; no playback or renderer.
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
    await import('../style.css');
    document.getElementById('app').hidden = false;
    await import('./main.js');
  } catch (error) {
    console.error('Unable to load Everwild:', error);
    document.getElementById('app').hidden = false;
    document.getElementById('loading').hidden = true;
    document.getElementById('error').hidden = false;
  }
}
