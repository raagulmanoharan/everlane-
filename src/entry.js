import './entry.css';
import {isMobileDevice} from './entry-device.js';

// Keep the WebGL world and its styles behind this import boundary. A phone
// opening a shared destination must not fetch the engine just to see a notice.
if (isMobileDevice(navigator)) {
  document.getElementById('app').remove();
  document.body.dataset.uiState = 'mobile';
  document.getElementById('mobile-entry').hidden = false;
  const backdrop = document.getElementById('mobile-drive');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function clearBackdrop() {
    backdrop.classList.remove('is-ready');
    backdrop.removeAttribute('src');
  }
  function updateBackdrop() {
    if (reducedMotion.matches || navigator.connection?.saveData || document.hidden) {
      clearBackdrop();
    } else if (!backdrop.hasAttribute('src')) {
      // A real GIF plays without user activation or video controls. Assign only
      // on mobile; desktop and controller links never download the animation.
      backdrop.src = '/assets/ui/mobile-drive.gif';
    }
  }
  backdrop.addEventListener('load', () => {
    if (backdrop.hasAttribute('src')) backdrop.classList.add('is-ready');
  });
  backdrop.addEventListener('error', () => backdrop.classList.remove('is-ready'));
  reducedMotion.addEventListener('change', updateBackdrop);
  navigator.connection?.addEventListener('change', updateBackdrop);
  document.addEventListener('visibilitychange', updateBackdrop);
  window.addEventListener('pagehide', clearBackdrop);
  window.addEventListener('pageshow', updateBackdrop);
  updateBackdrop();
  const button = document.getElementById('copy-desktop-link');
  const field = document.getElementById('desktop-link');
  const status = document.getElementById('desktop-link-status');
  field.value = location.href;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(field.value);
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
