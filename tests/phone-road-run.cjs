// Touch input, Jolt, streaming, audio and saves in a shipping build. Default
// skips rasterisation for a fast kilometre on software CI. --render keeps all
// WebGL calls and captures the approach and bend. Neither measures phone FPS.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

async function route(){
  const {COUNTY}=await import('../src/county-config.js');
  const {gunzipSync}=require('node:zlib');
  const read=f=>gunzipSync(fs.readFileSync('public'+COUNTY.assetRoot+'/'+f));
  const manifest=JSON.parse(read('manifest.json.gz'));
  const road=manifest.roads.find(r=>r.id==='coast-feeder-88');
  const b=Buffer.concat(manifest.buffers.roads.map(read));
  const p=new Float32Array(b.buffer,b.byteOffset,b.length/4);
  return Array.from({length:420},(_,n)=>{
    const i=(road.start+776-n)*8;
    return [p[i],p[i+2]];
  });
}

async function drive(){
  const {preview}=await import('vite');
  const points=await route();
  const retry=process.argv.includes('--retry'),raster=process.argv.includes('--render');
  const introLoss=process.argv.includes('--intro-loss');
  const takeoff=process.argv.includes('--takeoff'),encounter=process.argv.includes('--encounter');
  assert(!(takeoff&&(retry||introLoss)),'Check interruption and takeoff in separate runs');
  const phone=process.argv.includes('--android')?'Pixel 7 landscape':'iPhone 13 landscape';
  const safe=process.argv.includes('--safe');
  // V8 old space is only one component of browser memory. Exercise it on
  // constrained CI without treating it as the RAM budget of a real phone.
  const heap=Number(process.env.TEST_OLD_SPACE_MIB||0);
  assert(Number.isInteger(heap)&&heap>=0);
  const goal=takeoff?80:retry?135:raster&&!encounter&&!process.argv.includes('--kilometre')?250:1050;
  assert(!(retry&&process.argv.includes('--drive-only')),'Retry requires simulated WebGL loss');
  const folder='artifacts/phone-road-run'+(encounter?'/encounter':'')+(takeoff?'/takeoff':'')+(introLoss?'/intro-loss':'')+(heap?'/heap-'+heap:'')+(retry?'/retry':'')+(raster?'/render':'')+(safe?'/safe':'');
  fs.mkdirSync(folder,{recursive:true});
  const local=await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    env:{...process.env,...(raster?{EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}:{})},
    args:['--no-sandbox',...(heap?['--js-flags=--max-old-space-size='+heap]:[]),'--enable-unsafe-swiftshader',...(raster?['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']:['--use-angle=swiftshader']),'--disable-gpu-watchdog','--enable-precise-memory-info']});
  const report={raster,goal,phone,forcedSafe:safe,oldSpaceMiB:heap||undefined,errors:[],samples:[]};
  const file=folder+'/run.json';
  const save=()=>fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
  try{
    const page=await browser.newPage({...devices[phone],viewport:{width:844,height:390},deviceScaleFactor:3});
    page.setDefaultTimeout(150000);
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('crash',()=>report.errors.push('Tab crashed'));
    page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+new URL(r.url()).pathname)});
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,140))});
    await page.addInitScript(({safe,raster})=>{
      if(!safe&&/Android/.test(navigator.userAgent))Object.defineProperty(navigator,'gpu',{value:undefined});
      if(raster)return;
      const gl=WebGL2RenderingContext.prototype,extension=gl.getExtension;
      gl.getExtension=function(name){
        const ext=extension.call(this,name);
        if(ext&&name==='WEBGL_multi_draw')for(const key of ['multiDrawElementsWEBGL','multiDrawArraysWEBGL',
          'multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL'])ext[key]=()=>{};
        return ext;
      };
      for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced',
        'drawRangeElements','blitFramebuffer','clear','generateMipmap','clearBufferfv','clearBufferiv'])gl[key]=()=>{};
    },{safe,raster});
    const cdp=await page.context().newCDPSession(page);
    // Sample retained JS and backing storage separately. Do not add either
    // to renderer.info.memory, which can count some of the same resources.
    const retained=async()=>{
      await cdp.send('HeapProfiler.collectGarbage');
      return cdp.send('Runtime.getHeapUsage');
    };
    await page.goto('http://127.0.0.1:'+local.httpServer.address().port+'/'+(safe?'?graphics=safe':''));
    await page.waitForSelector('#loading',{state:'detached'});
    if(!encounter)await page.tap('.storm-sound');
    await page.tap('.menu-navigation [data-menu-action=drive]');
    const disconnect=async()=>{
      await page.evaluate(()=>document.getElementById('mobile-surface').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await page.waitForSelector('#error:not([hidden])');
      const button=page.locator('#error button');
      assert.equal(await button.textContent(),'Try again');
      await button.tap({trial:true});
    };
    if(introLoss){
      await page.waitForSelector('.recollection-skip');
      await disconnect();
      assert.equal(await page.locator('#error h1').textContent(),'Graphics connection lost');
      assert.equal(await page.locator('.recollection:visible').count(),0);
      await page.screenshot({path:folder+'/notice.jpg',type:'jpeg',scale:'css'});
      report.openingRecovery=true;
      assert.deepEqual(report.errors,[]);
      report.passed=true;
      return;
    }
    await page.tap('.recollection-skip');
    await page.waitForSelector('[data-touch-key=gas]',{state:'visible'});
    const bounds=key=>page.locator('.touch-drive .'+key+' .touch-scale').boundingBox();
    const wheel=await bounds('steering'),gas=await bounds('pedals');
    const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    function controls(power,steer){
      const r=wheel.height,a=Math.PI/4+(steer?(12/r+Math.abs(steer)*(Math.PI/4-12/r))*Math.sign(steer):0);
      return [{x:gas.x+gas.width/2,y:gas.y+(gas.height-10)*(1-power),id:1},
        {x:wheel.x+r-r*Math.cos(a),y:wheel.y+r-r*Math.sin(a),id:2}];
    }
    const sample=()=>page.evaluate(()=>{
      const s=window.__everwild.snapshot();
      return {safe:s.safeGraphics,reduced:s.recoveryGraphics,backend:s.post.backend,ratio:s.quality.ratio,...s.post.presentation,ms:Math.round(performance.now()),frames:s.frames,position:s.position,speed:s.speed,
        camera:s.camera.position,scene:s.memory.total,textures:s.memory.texturesSize,heap:performance.memory.usedJSHeapSize,
        rider:s.riderPhase,hint:s.roadsideHint,audio:s.audio.context,
        chunks:s.chunks,detailedAtCar:s.scenery.detailedAtCar,lateGroundUpdates:s.scenery.lateGroundUpdates,pending:s.scenery.pendingChunks,engine:s.audio.engine?.status,strokes:s.audio.foley?.out,recovery:s.recovery.count};
    });
    // The HUD becomes interactive during the camera handoff. A capture
    // should show the settled chase view. The non-rendered stress test
    // still hits the gas as soon as it is available.
    if(raster)await page.waitForFunction(()=>window.__everwild.snapshot().frames>=12);
    const start=await sample();
    report.start=start;
    assert.equal(start.safe,safe||phone==='iPhone 13 landscape');
    assert.equal(start.backend,'WebGL2');
    const shot=name=>page.screenshot({path:folder+'/'+name+'.jpg',type:'jpeg',quality:89,scale:'css'});
    if(takeoff){report.initialMemory=await retained();save();}
    if(raster)await shot('start');
    assert(Math.hypot(points[0][0]-start.position[0],points[0][1]-start.position[2])<5);
    await send('touchStart',controls(.65,0));
    let captured=false,midway=false,current=0,prev=start,heading=0,progress=start.ms,distance=0,last=-2000;
    while(distance<goal){
      await page.waitForTimeout(100);
      const s=await sample();
      const [x,,z]=s.position;
      const dx=x-prev.position[0],dz=z-prev.position[2];
      const step=Math.hypot(dx,dz);
      if(step>.14){heading=Math.atan2(dz,dx);prev=s;progress=s.ms;distance+=step}
      assert(s.ms-progress<(raster?75000:8500),'vehicle stalled');
      assert(s.ms-start.ms<(raster?1200000:210000),'route timeout');
      assert.equal(s.recovery,0);
      if(start.safe)assert.deepEqual(s.storagePixels,start.storagePixels,'Stable viewport must retain its render targets');
      if(start.reduced)assert.equal(s.ratio,start.ratio,'Recovery must retain its pixel ratio');
      assert.deepEqual(report.errors,[]);
      const dist=i=>Math.hypot(points[i][0]-x,points[i][1]-z);
      while(current<points.length-2&&dist(current+1)<dist(current))current++;
      const speed=s.speed/3.6;
      let aim=current;
      while(aim<points.length-1&&dist(aim)<Math.max(13,speed*1.45))aim++;
      const angle=Math.atan2(points[aim][1]-z,points[aim][0]-x)-heading;
      const turn=clamp(Math.sin(angle)*2*speed*speed/(9*dist(aim))*1.25,-.83,.83);
      const power=clamp((65-s.speed)*.035,0,.75);
      await send('touchMove',controls(power,s.speed>6?turn:0));
      if(encounter&&s.hint&&s.rider==='waiting'&&!report.offer){
        const pixels=await page.evaluate(()=>{
          const map=document.querySelector('canvas.driving-map');
          if(!map||map.hidden)return 0;
          const data=map.getContext('2d').getImageData(0,0,map.width,map.height).data;
          let count=0;
          for(let i=0;i<data.length;i+=4)if(data[i]>data[i+2]+65&&data[i+3]>30)count++;
          return count;
        });
        if(pixels){
          report.offer={...s,distance,pixels,sinceThrottleMs:s.ms-start.ms};
          if(raster)await shot('photographer');
        }
      }
      if(raster&&!captured&&distance>110){captured=true;await shot('bend');}
      if(raster&&!midway&&distance>550){midway=true;await shot('coast');}
      if(s.ms-last>(raster?5500:2000)){
        last=s.ms;
        report.samples.push({...s,distance,current});
        console.log(s.frames,Math.round(distance),Math.round(s.speed),current,Math.round(s.heap/1e6),Math.round(s.scene/1e6));
        save();
      }
    }
    await send('touchEnd',[]);
    if(raster)await shot('exit');
    report.final=await sample();
    report.distance=distance;
    if(encounter){
      assert.equal(report.final.audio,'running');
      assert(report.offer,'No waiting photographer with a visible minimap hint on the opening drive');
      assert(report.offer.sinceThrottleMs>=45000,'Offered before 45 seconds of driving');
    }
    if(takeoff){
      report.finalMemory=await retained();
      report.peakScene=Math.max(...[start,...report.samples,report.final].map(s=>s.scene));
      report.peakSpeed=Math.max(...[...report.samples,report.final].map(s=>s.speed));
      assert(report.peakSpeed>45,'failed to leave first gear');
      if(start.safe&&!process.argv.includes('--measure-only')){
        assert(report.peakScene<140*1024*1024,'phone scene grew beyond its coastal takeoff budget');
        assert(report.finalMemory.usedSize<110*1024*1024,'excessive JS retained after first acceleration');
      }
    }
    assert(report.final.frames>start.frames+(takeoff?40:retry?65:raster?110:250));
    assert.equal(report.final.engine,'running');
    if(start.safe&&start.lateGroundUpdates!==undefined){
      assert.equal(report.final.lateGroundUpdates,start.lateGroundUpdates,'the car outran its detailed ground');
      assert([start,...report.samples,report.final].every(s=>s.detailedAtCar&&s.chunks<=49),'mobile tile reserve exceeded or local road missing');
    }
    assert(report.final.strokes>start.strokes);
    if(!takeoff&&!process.argv.includes('--drive-only')){
      // Trigger actual WebGL loss while the car still has set throttle.
      await disconnect();
      report.loss=await page.evaluate(()=>{
        const s=window.__everwild.snapshot();
        return {paused:s.paused,hidden:document.querySelector('.touch-drive').hidden,audio:s.audio.status,
          hint:document.querySelector('#error h1').textContent,
          saved:Object.keys(localStorage).some(k=>k.endsWith('elsewhere.position.v1'))};
      });
      assert.deepEqual(report.loss,{paused:true,hidden:true,audio:'disposed',hint:'Graphics connection lost',saved:true});
    }
    if(retry){
      await Promise.all([page.waitForEvent('domcontentloaded'),page.tap('#error button')]);
      const home=page.locator('.menu-navigation [data-menu-action=drive]');
      await page.waitForSelector('#loading',{state:'detached'});
      await home.waitFor({state:'visible'});
      report.label=(await home.textContent()).trim();
      assert.equal(report.label,'Continue');
      await home.tap();
      await page.waitForSelector('[data-touch-key=gas]',{state:'visible'});
      report.continued=await sample();
      assert.equal(report.continued.safe,true);
      assert.equal(report.continued.reduced,true);
      const [w,h]=report.continued.storagePixels;
      assert(w*h<=720*360+1000,'Retry did not switch to the recovery buffer');
      report.offset=Math.hypot(...report.continued.position.map((v,i)=>v-report.final.position[i]));
      assert(report.offset<10);
      assert(report.continued.speed<1);
      await send('touchStart',controls(.55,0));
      await page.waitForFunction(()=>window.__everwild.snapshot().speed>8,null,{polling:300});
      await send('touchEnd',[]);
      report.again=await sample();
      assert.equal(report.again.engine,'running');
      console.log('continued',report.label,report.offset,report.again.speed);
    }
    assert.deepEqual(report.errors,[]);
    report.passed=true;
  }finally{
    save();
    await browser.close();
    await new Promise(r=>local.httpServer.close(r));
  }
}
drive().catch(e=>{console.error(e);process.exitCode=1});
