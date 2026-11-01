import './entry.css';
import {isMobileDevice} from './entry-device.js';

// Keep the WebGL world and its styles behind this import boundary. A phone
// opening a shared destination must not fetch the engine just to see a notice.
if (isMobileDevice(navigator)) {
  document.getElementById('app').remove();
  document.body.dataset.uiState = 'mobile';
  document.getElementById('mobile-entry').hidden = false;
  const video = document.getElementById('mobile-drive');
  const motionButton = document.getElementById('mobile-motion');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let motionPaused = false;
  video.muted = true;
  function updateVideo() {
    const allowed = !reducedMotion.matches && !navigator.connection?.saveData;
    if (!allowed) {
      motionPaused = false;
      motionButton.textContent = 'Pause video';
      motionButton.setAttribute('aria-label', 'Pause background video');
      video.pause();
      video.classList.remove('is-playing');
      motionButton.hidden = true;
      if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); }
      return;
    }
    if (document.hidden || motionPaused) { video.pause(); return; }
    // Assign only on mobile; desktop and controller URLs never fetch this clip.
    if (!video.hasAttribute('src')) video.src = '/assets/ui/mobile-drive.mp4';
    void video.play().catch(() => {
      video.classList.remove('is-playing');
      motionButton.hidden = true;
    });
  }
  video.addEventListener('playing', () => {
    video.classList.add('is-playing');
    motionButton.hidden = false;
  });
  video.addEventListener('error', () => {
    video.classList.remove('is-playing');
    motionButton.hidden = true;
  });
  motionButton.addEventListener('click', () => {
    motionPaused = !motionPaused;
    motionButton.textContent = motionPaused ? 'Play video' : 'Pause video';
    motionButton.setAttribute('aria-label', motionPaused ? 'Play background video' : 'Pause background video');
    updateVideo();
  });
  reducedMotion.addEventListener('change', updateVideo);
  navigator.connection?.addEventListener('change', updateVideo);
  document.addEventListener('visibilitychange', updateVideo);
  window.addEventListener('pagehide', () => video.pause());
  window.addEventListener('pageshow', updateVideo);
  updateVideo();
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
