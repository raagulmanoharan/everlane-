import {WebGPURenderer, AgXToneMapping, SRGBColorSpace, PCFShadowMap, UnsignedByteType} from 'three/webgpu';

import {createFrameTiming} from './frame-timing.js';
import {createFrameQueue,webGLFences} from './frame-queue.js';

/** The only GPU-device owner. Simulation and persistent world data live outside it. */
export async function createGameRenderer({width, height, pixelRatio = 1, mobile = false, forceGL = false, safe = false, recovery = false, canvas, onLost = () => {}, navigator: platform = globalThis.navigator} = {}) {
  if (!mobile && !forceGL && (!globalThis.isSecureContext || !platform?.gpu)) {
    const error = new Error('This game needs a desktop browser with WebGPU enabled. Try a current Chrome, Edge or Safari browser.');
    error.code = 'WEBGPU_UNAVAILABLE';
    throw error;
  }
  const renderer = new WebGPURenderer({antialias: false, alpha: false, powerPreference: 'high-performance',
    // Only the already graded, opaque screen quad goes to the phone
    // canvas. World depth and HDR live on MainSceneHDR, mirrors have
    // their own depth. Avoid reserving a second HDR + depth pair here.
    ...(mobile ? {depth:false, outputBufferType:UnsignedByteType} : {}),
    // The phone entry code only supplies a canvas after a WebGL 2 probe.
    forceWebGL: forceGL || mobile && (!platform?.gpu || canvas?.id==='mobile-surface'), ...(canvas ? {canvas} : {})});
  let disposed = false, lost = null;
  const errors = [];
  renderer.onDeviceLost = info => {
    if (disposed || lost) return;
    lost = {reason: info.reason || 'unknown', message: info.message || 'Graphics device disconnected.'};
    renderer.setAnimationLoop(null);
    onLost({...lost},renderer.backend.isWebGPUBackend === true);
  };
  try {
    await renderer.init();
    // Only the phone profile uses the smaller, depth-independent post chain.
    const gl = renderer.backend.isWebGPUBackend ? null : renderer.backend.gl;
    if (!renderer.backend.isWebGPUBackend && ((!mobile && !forceGL) || !gl)) {
      const error=new Error('A native WebGPU device could not be initialized.');
      // Chromium may expose navigator.gpu yet return no adapter. Three
      // already found GL, but the standard desktop path requires WebGPU.
      if(!mobile&&gl)error.code='WEBGPU_GL_FALLBACK';
      throw error;
    }
    if (gl && !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) {
      throw Object.assign(new Error('This device needs a browser with WebGPU or floating-point WebGL 2 support.'), {code:'WEBGPU_UNAVAILABLE'});
    }
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = AgXToneMapping;
    renderer.toneMappingExposure = .62;
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = !mobile;
    renderer.shadowMap.type = PCFShadowMap;
    if(safe)renderer.setDrawingBufferSize(width,height,pixelRatio);
    else{
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height);
    }
    const device = renderer.backend.device;
    // Three suppresses reason='destroyed'. Still stop if our live device is
    // destroyed externally; intentional renderer disposal sets disposed first.
    // The idempotent owner also handles Three forwarding unknown device losses.
    if (device) void device.lost.then(info => renderer.onDeviceLost(info));
    const lostGL = () => renderer.onDeviceLost({reason:'context lost'});
    if (gl) renderer.domElement.addEventListener('webglcontextlost', lostGL);
    const timing = createFrameTiming(renderer);
    // A single GL fence forces a whole additional refresh whenever the
    // driver reports completion just after vsync. Permit one queued view.
    // Keep the interrupted-session fallback at its original low-water mark.
    const frameQueue = createFrameQueue(device?.queue ?? webGLFences(gl),{limit:safe&&recovery?1:2,stallMs:safe?20000:Infinity,onError:error=>renderer.onDeviceLost({reason:'unknown',message:error?.message||'Graphics queue disconnected.'})});
    const uncaptured = event => {
      const message = event.error?.message || String(event.error);
      if (errors.length < 50) errors.push(message);
      console.error('WebGPU validation:', message);
    };
    device?.addEventListener('uncapturederror', uncaptured);
    const originalDispose = renderer.dispose.bind(renderer);
    renderer.dispose = () => {
      if (disposed) return;
      disposed = true;
      timing.dispose();
      frameQueue.dispose();
      renderer.setAnimationLoop(null);
      device?.removeEventListener('uncapturederror', uncaptured);
      if (gl) renderer.domElement.removeEventListener('webglcontextlost', lostGL);
      originalDispose();
    };
    renderer.userData = {...renderer.userData, runtime: {
      timing,frameQueue,mobile,
      get state() {
        if (gl) return {backend:'WebGL2',threeRevision:'187',adapter:null,timestampQueries:!!renderer.backend.disjoint,
          maxTextureSize:gl.getParameter(gl.MAX_TEXTURE_SIZE),lost,errors:[...errors],disposed,frameQueue:frameQueue.state};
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
        if (device) await device.queue.onSubmittedWorkDone();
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
  if (renderer.backend.device) await renderer.backend.device.queue.onSubmittedWorkDone();
  else {
    const fence=webGLFences(renderer.backend.gl);
    try {
      fence.submitFence();
      do {
        await new Promise(resolve=>setTimeout(resolve,8));
        if(renderer.backend.gl.isContextLost())throw Error('WebGL context disconnected');
      }while(!fence.pollFence());
    }finally{fence.disposeFences();}
  }
  const state=renderer.userData.runtime.state;
  if(state.lost||state.disposed)throw Error('The graphics device is unavailable.');
}

export function captureLimits(renderer) {
  const gl=renderer.backend?.gl;
  if(gl&&!renderer.userData?.runtime?.mobile){
    const texture=gl.getParameter(gl.MAX_TEXTURE_SIZE),renderbuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
    if(!(texture>0&&renderbuffer>0))throw new Error('Graphics capture limits are unavailable.');
    return {texture,renderbuffer};
  }
  const limit = renderer.userData?.runtime?.mobile ? 1440 : renderer.backend?.device?.limits?.maxTextureDimension2D;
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
