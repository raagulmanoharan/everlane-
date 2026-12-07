import {WebGPURenderer, AgXToneMapping, SRGBColorSpace, PCFShadowMap} from 'three/webgpu';

import {createFrameTiming} from './frame-timing.js';
import {createFrameQueue} from './frame-queue.js';

/** The only GPU-device owner. Simulation and persistent world data live outside it. */
export async function createGameRenderer({width, height, pixelRatio = 1, onLost = () => {}, navigator: platform = globalThis.navigator} = {}) {
  if (!globalThis.isSecureContext || !platform?.gpu) {
    const error = new Error('This game needs a desktop browser with WebGPU enabled. Try a current Chrome, Edge or Safari browser.');
    error.code = 'WEBGPU_UNAVAILABLE';
    throw error;
  }
  const renderer = new WebGPURenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
  let disposed = false, lost = null;
  const errors = [];
  renderer.onDeviceLost = info => {
    if (disposed || lost) return;
    lost = {reason: info.reason || 'unknown', message: info.message || 'Graphics device disconnected.'};
    renderer.setAnimationLoop(null);
    onLost({...lost});
  };
  try {
    await renderer.init();
    // Three can initialize a WebGL backend automatically. That is not this game target.
    if (!renderer.backend.isWebGPUBackend) throw new Error('A native WebGPU device could not be initialized.');
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = AgXToneMapping;
    renderer.toneMappingExposure = .62;
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    const device = renderer.backend.device;
    // Three suppresses reason='destroyed'. Still stop if our live device is
    // destroyed externally; intentional renderer disposal sets disposed first.
    // The idempotent owner also handles Three forwarding unknown device losses.
    void device.lost.then(info => renderer.onDeviceLost(info));
    const timing = createFrameTiming(renderer);
    const frameQueue = createFrameQueue(device.queue,{onError:error=>renderer.onDeviceLost({reason:'unknown',message:error?.message||'Graphics queue disconnected.'})});
    const uncaptured = event => {
      const message = event.error?.message || String(event.error);
      if (errors.length < 50) errors.push(message);
      console.error('WebGPU validation:', message);
    };
    device.addEventListener('uncapturederror', uncaptured);
    const originalDispose = renderer.dispose.bind(renderer);
    renderer.dispose = () => {
      if (disposed) return;
      disposed = true;
      timing.dispose();
      frameQueue.dispose();
      renderer.setAnimationLoop(null);
      device.removeEventListener('uncapturederror', uncaptured);
      originalDispose();
    };
    renderer.userData = {...renderer.userData, runtime: {
      timing,frameQueue,
      get state() {
        const a = device.adapterInfo;
        return {backend: 'WebGPU', threeRevision: '187', adapter: a ? {
          vendor: a.vendor, architecture: a.architecture, device: a.device,
          description: a.description, isFallbackAdapter: a.isFallbackAdapter,
        } : null, timestampQueries: device.features.has('timestamp-query'),
        maxTextureSize: device.limits.maxTextureDimension2D,
        maxStorageBufferBindingSize: device.limits.maxStorageBufferBindingSize,
        maxBufferSize: device.limits.maxBufferSize, lost, errors: [...errors], disposed,frameQueue:frameQueue.state};
      },
      // Explicit capture boundary only. Never wait for the queue in a driving frame.
      async capture(type = 'image/png', quality) {
        if (disposed || lost) throw new Error('The graphics device is unavailable.');
        await device.queue.onSubmittedWorkDone();
        return renderer.domElement.toDataURL(type, quality);
      },
    }};
    return renderer;
  } catch (error) {
    renderer.dispose();
    throw error;
  }
}

export function rendererDiagnostics(renderer) {
  return renderer.userData?.runtime?.state || {backend: 'uninitialized'};
}

// Loading boundary only, before the animation loop: ready means the actual
// first scene has completed on the GPU. No PNG encoding or ordinary-frame wait.
export async function finishOpeningFrame(renderer){
  await renderer.backend.device.queue.onSubmittedWorkDone();
  const state=renderer.userData.runtime.state;
  if(state.lost||state.disposed)throw Error('The graphics device is unavailable.');
}

export function captureLimits(renderer) {
  const limit = renderer.backend?.device?.limits?.maxTextureDimension2D;
  if (!Number.isFinite(limit)) throw new Error('Graphics capture limits are unavailable.');
  return {texture: limit, renderbuffer: limit};
}

/** Preserve the game's per-frame calls contract across Three's native Info API.
 * Native render.calls is cumulative renderer submissions, not current draws.
 */
export function renderCounters(renderer){
  const info=renderer.info.render;
  return {...info,calls:info.drawCalls,rendererCalls:info.calls};
}
