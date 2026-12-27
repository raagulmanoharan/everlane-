// QA-only Vite injection in the desktop main.js closure. Draw directly into
// an opaque readback attachment so the normal presentation runs once per
// sample, including lighting, the windscreen, the grade and the film pass.
const replay=createTracePose({cameras,car,position,world,physics,cockpit});
const readback=new THREE.RenderTarget(v.width,v.height,{
  type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false
});
const canvas=document.createElement('canvas');
canvas.width=v.width;canvas.height=v.height;
const context=canvas.getContext('2d');
const gl=renderer.backend.gl;
const driver=gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
let previousTime;
window.fieldDrive={
  async setup({frames,start}){
    previousTime=null;
    replay.load(frames,start);
    qaReplayController=replay;
    const climate={elapsed:13158,solarElapsed:13158,weatherAmount:.40,cloudCover:.93,wetness:.94,mist:.57,wind:.26};
    environment.setState(climate);
    environment._applyFogImmediately=true;
    forceCloudUpdate=true;
    await Promise.all([world.headlandModels?.prepare(position),world.scannedProps.prepare(position)]);
    world.preload(position,{viewer:camera.position,initialDistance:220});
    await world.vegetation.settled();
    const details=await world.siteDetails.ready();
    replay.load(frames,start);
    post.resetMotion();
    return {driver,climate,position:position.toArray(),chunks:world.chunks.size,details};
  },
  async frame(n){
    const t0=performance.now(),sample=replay.moveTo(n);
    const dt=previousTime===null?0:sample.t-previousTime;
    previousTime=sample.t;
    renderer.setRenderTarget(readback);
    try{render(dt);}finally{renderer.setRenderTarget(null);}
    const data=await renderer.readRenderTargetPixelsAsync(readback,0,0,v.width,v.height);
    // WebGL reads bottom-first. Only change row order to the canvas convention.
    if(gl){
      const stride=v.width*4;
      for(let y=0;y<Math.floor(v.height/2);y++){
        const top=y*stride,bot=(v.height-1-y)*stride,row=data.slice(top,top+stride);
        data.copyWithin(top,bot,bot+stride);
        data.set(row,bot);
      }
    }
    const pixels=new Uint8ClampedArray(data.buffer,data.byteOffset,data.byteLength);
    context.putImageData(new ImageData(pixels,v.width,v.height),0,0);
    return {
      n,t:sample.t,position:car.position.toArray(),camera:camera.position.toArray(),rotation:camera.quaternion.toArray(),
      jpeg:canvas.toDataURL('image/jpeg',.96),ms:Math.round(performance.now()-t0),
      tris:renderer.info.render.triangles,draws:renderer.info.render.drawCalls
    };
  }
};
