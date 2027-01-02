// Opt-in diagnostic for the served game. Visual parity checks deliberately
// draw the same simulation state three times. Never mix them into pacing.
function readHDR(renderer,target){
  const {width,height}=target;
  const gl=renderer.backend.gl;
  if(!gl)return renderer.readRenderTargetPixelsAsync(target,0,0,width,height);
  // RGBA/FLOAT is the portable read format for float colour attachments.
  // Three's default half-float readback is not legal on every GL driver.
  const previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  const fb=gl.createFramebuffer();
  try{
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,
      renderer.backend.get(target.texture).textureGPU,0);
    const data=new Float32Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,data);
    if(gl.getError()!==gl.NO_ERROR)throw Error('HDR readback failed');
    return data;
  }finally{
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous);
    gl.deleteFramebuffer(fb);
  }
}

export function compareBuffers(a,b,c,width,height){
  if([a,b,c].some(data=>data.length!==width*height*4))throw Error('Incomplete HDR readback');
  let referenceDrift=0,changed=0,lit=0;
  for(let i=0;i<c.length;i+=4){
    let drift=false,different=false;
    for(let j=i;j<i+4;j++){
      if(!Number.isFinite(a[j]+b[j]+c[j]))throw Error('Invalid HDR pixel');
      drift ||= a[j]!==b[j];
      different ||= b[j]!==c[j];
    }
    if(drift)referenceDrift++;
    if(different)changed++;
    if(c[i]||c[i+1]||c[i+2])lit++;
  }
  if(!lit)throw Error('Black HDR readback');
  return {width,height,referenceDrift,changed,lit};
}

export function installDriveProbe(api,renderer,post,diagnostics){
  const runtime=renderer.userData.runtime;
  let trace=[],pending=false;
  const pipelines=[];
  // Trace the material and scene owner as well as the driver call. Linking
  // can return immediately but the first use can still block the same frame.
  const backend=renderer.backend,create=backend.createRenderPipeline;
  backend.createRenderPipeline=function(object,promises){
    const started=performance.now();
    try{return create.call(this,object,promises);}
    finally{
      if(pipelines.length<512)pipelines.push({
        start:started,cpuMs:performance.now()-started,async:!!promises,
        object:object.object?.name,parent:object.object?.parent?.name,
        material:object.material?.name||object.material?.type,vertices:object.geometry?.attributes?.position?.count,
        attributes:Object.keys(object.geometry?.attributes||{})
      });
    }
  };
  api.driveProbe={
    pipelines:()=>pipelines.slice(),
    adapter(){
      const {backend,adapter}=diagnostics();
      const gl=renderer.backend.gl,ext=gl?.getExtension('WEBGL_debug_renderer_info');
      return {backend,adapter,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
    },
    start(gpu=false){
      if(pending||runtime.probe)throw Error('A diagnostic is already active');
      trace=[];
      post.setGpuTiming(gpu);
      runtime.probe=(ms,steps)=>{
        const {drawCalls,triangles}=renderer.info.render;
        const queue=runtime.frameQueue.state;
        if(trace.length<7200)trace.push([performance.now(),ms,steps,drawCalls,triangles,queue.skipped]);
      };
    },
    stop(){
      runtime.probe=null;
      const gpu=runtime.timing.state;
      post.setGpuTiming(false);
      return {pipelines,columns:['time','callbackMs','steps','drawCalls','triangles','skipped'],trace,gpu};
    },
    async compare(){
      if(pending||runtime.probe)throw Error('A diagnostic is already active');
      pending=true;
      try{
        const result=await new Promise((resolve,reject)=>{
          post.compareNextView((reference,visible)=>{
            try{
              const target=post.targets.scene,{width,height}=target;
              const counts=[],read=draw=>{
                const before=renderer.info.render.triangles;
                draw();
                counts.push(renderer.info.render.triangles-before);
                return readHDR(renderer,target);
              };
              // First pass populates transient caches (including shadows).
              const pixels=Promise.all([read(reference),read(reference),read(visible)]);
              const visibility=post.state.streetVisibility;
              resolve(pixels.then(([a,b,c])=>({...compareBuffers(a,b,c,width,height),
                counts,visibility})));
            }catch(error){reject(error);}
          });
        });
        return result;
      }finally{pending=false;}
    }
  };
}

// Settings only, on a stats link. No automatic upload or persistent identifiers.
export function driveReport(api,build,viewport){
  const drive=api.driveMetrics();
  if(!drive.samples)return null;
  const {renderProfile,safeGraphics,recoveryGraphics,post,memory}=api.snapshot();
  return {build,viewport,renderProfile,safeGraphics,recoveryGraphics,adapter:api.driveProbe.adapter(),
    drive,visibility:post.streetVisibility,presentation:post.presentation,memory,
    pipelines:api.driveProbe.pipelines?.(),gpu:post.gpuTiming};
}

export function attachDriveReport(api){
  const setting=document.querySelector('[data-setting="fps"]')?.closest('label');
  if(!setting)return;
  const button=document.createElement('button');
  button.type='button';
  button.className='setting-toggle';
  button.style.width='100%';
  button.textContent='Save drive report';
  button.addEventListener('click',()=>{
    const build=performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname)
      .find(path=>/\/main-.*\.js$/.test(path));
    const report=driveReport(api,build,[innerWidth,innerHeight,devicePixelRatio]);
    if(!report){button.textContent='Drive first, then save a report';return;}
    const link=document.createElement('a');
    link.download='elsewhere-drive-'+Date.now()+'.json';
    link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    button.textContent='Save drive report · '+report.drive.submittedFPS.toFixed(1)+' FPS';
  });
  setting.after(button);
}
