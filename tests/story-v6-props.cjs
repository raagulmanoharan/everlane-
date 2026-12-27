// VITE_STORY_QA=1 build. Readable detail plates from the in-game renderer.
// This uses a disposable QA save and relocation. Continuous drives are in
// story-v6-browser.cjs and establish whether each cue can actually occur.
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const desktop=process.argv.includes('--desktop');
const names=process.argv.slice(2).filter(s=>s!=='--desktop');

(async()=>{
  const out=process.env.OUT||'artifacts/v6/props';
  fs.mkdirSync(out,{recursive:true});
  const {readAtlas}=await import('../tools/world/read-atlas.mjs');
  const county=readAtlas(),a=county.points;
  const {storyPrints,printAddress}=await import('../src/narrative/v6-clues.js');
  const {TOWN_ROAD,townAddresses,SHELTER,MERIDIAN,FIELD,cinemaParking}=await import('../src/narrative/v6-route.js');
  const {roadStation}=await import('../src/narrative/turnouts.js');
  const town=townAddresses(county);
  const {readNarrativeState,STORY_KEY}=await import('../src/narrative/v6-director.js');
  const save=readNarrativeState();
  save.started=true;save.elapsed=1530;save.drivingSeconds=1480;
  save.completed.opening=save.completed.house='done';
  save.variants.house=true;
  const {preview}=await import('vite');
  const local=await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
      env:desktop?{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'}:{...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'},
      args:desktop?['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader',
        '--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader']:
        ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader',
        '--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
    const width=Number(process.env.PLATE_WIDTH||1600);
    const page=await browser.newPage(desktop?{viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1}:{...devices['iPhone 13 landscape'],viewport:{width:844,height:390},deviceScaleFactor:2});
    // Shared CPU-only Chromium workers can take minutes to compile the
    // first terrain shaders. The in-game clock starts after this load.
    page.setDefaultTimeout(desktop?900000:420000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,220));});
    page.on('console',m=>{if(m.type()==='error'||(desktop&&m.type()==='warning'))console.error(m.text().slice(0,350));});
    await page.addInitScript(([key,state])=>localStorage.setItem(key,JSON.stringify(state)),['v6.'+STORY_KEY+'.qa',save]);
    await page.goto('http://127.0.0.1:'+local.httpServer.address().port+'/?qa=1&opening=0&view=chase');
    console.log('Loading '+page.url());
    await page.waitForFunction(()=>window.__everwild?.narrative&&!document.querySelector('#loading'));
    if(await page.locator('.menu-navigation [data-menu-action=drive]').isVisible())
      await page[desktop?'click':'tap']('.menu-navigation [data-menu-action=drive]');
    await page.waitForFunction(()=>!__everwild.snapshot().paused);
    assert.ok(await page.evaluate(()=>{__everwild.stopNativeLoop();return __everwild.narrative.inspect().variants.house;}));
    console.log('Loaded QA story with a restored house.');
    const plates={};
    if(desktop){
      plates.profile=await page.evaluate(()=>{
        const t=__everwild.snapshot(),c=document.querySelector('#game canvas');
        return {device:t.renderProfile,safe:t.safeGraphics,backend:t.post.backend,canvas:[c.width,c.height]};
      });
      assert.equal(plates.profile.device,'desktop');
      assert.equal(plates.profile.backend,'WebGPU');
      assert.equal(plates.profile.safe,false);
      console.log(plates.profile);
    }
    async function frame(name,road,index,p,range,skew,eyeY,aimY,aim){
      if(names.length&&!names.includes(name))return;
      const r=county.roads.get(road),i=(r.start+index)*8;
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw),x=p.x-a[i],y=p.y-a[i+1],z=p.z-a[i+2];
      const shot={x:x+s*range+c*skew,y:y+eyeY,z:z+c*range-s*skew,targetX:x,targetY:y+aimY,targetZ:z};
      if(aim){
        shot.targetX+=c*aim.x+s*aim.z;
        shot.targetZ+=c*aim.z-s*aim.x;
      }
      const station=index/(r.count-1);
      console.log('Rendering',name);
      const result=await page.evaluate(({name,road,station})=>{
        const e=__everwild;
        if(name==='empty')e.narrative.reset();
        const key=road+'/'+station;
        const state=name.startsWith('cinema-')&&window.lastSurvey===key?e.snapshot():e.relocateCounty(road,station);
        window.lastSurvey=key;
        return {position:state.position,road:e.narrative.context().where?.road,house:e.narrative.inspect().variants.house};
      },{name,road,station});
      const models=await page.evaluate(()=>__everwild.siteDetailsReady());
      const detailId=name.startsWith('cinema')||name==='booth'?'cinema':
        name.startsWith('cottage')?'house':name.startsWith('meridian')?'meridian':name.replace(/-drive$/,'');
      if(name==='empty')assert.ok(!models.includes('house'));
      else assert.ok(models.includes(detailId),'Missing streamed mesh at '+name);
      console.log('Resident details',models);
      // Let the two local image decoders finish before submitting the frame.
      const src=name==='tourism'?'/assets/headlands/light.webp':name==='photograph'?'/assets/story/greywater.webp':null;
      if(src)await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();},src);
      const {picture,cost}=await page.evaluate(({road,station,shot,desktop})=>{
        __everwild.countyFrame(road,station,shot);
        const {chunks,render}=__everwild.snapshot();
        return {picture:document.querySelector('#game > canvas').toDataURL('image/jpeg',.94).split(',')[1],
          cost:{chunks,render,gpu:desktop?__everwild.rendererInfo():undefined}};
      },{road,station,shot,desktop});
      const file=out+'/'+name+'.jpg';
      fs.writeFileSync(file,Buffer.from(picture,'base64'));
      plates[name]={...result,chunks:cost.chunks,draws:cost.render.calls,triangles:cost.render.triangles};
      console.log(name,result,cost);
      assert.ok(fs.statSync(file).size>(desktop?24000:10000),'Empty picture at '+name);
      assert.deepEqual(errors,[]);
    }
    // Same road eye height and offset in either lane. As in the other
    // plates the camera is aimed at the frontage, without changing FOV.
    function lane(name,road,index,direction,p,aimY){
      const eye=roadStation(county,road,index,direction,1.8);
      const dx=eye.x-p.x,dz=eye.z-p.z,s=Math.sin(p.yaw),c=Math.cos(p.yaw);
      return frame(name,road,index,p,dx*s+dz*c,dx*c-dz*s,eye.y-p.y+1.55,aimY);
    }
    for(const ad of storyPrints)await frame(ad.id,ad.road,ad.index+5,printAddress(county,ad),14,1,2.65,4.1);
    await frame('photograph','greywater-coast/part-84-1',64,town.photograph,3.35,-.5,1.45,1.45);
    // A fixed roadside eye, separate from actual in-motion cue tests.
    await lane('cinema-lane',TOWN_ROAD,FIELD.index-6,1,
      {...town.cinema,x:town.cinema.x+Math.sin(town.cinema.yaw)*FIELD.z,
        z:town.cinema.z+Math.cos(town.cinema.yaw)*FIELD.z},FIELD.y);
    const bay=cinemaParking(county);
    const bx=town.cinema.x+Math.sin(town.cinema.yaw)*FIELD.z-bay.x;
    const bz=town.cinema.z+Math.cos(town.cinema.yaw)*FIELD.z-bay.z;
    await frame('cinema-bay',TOWN_ROAD,bay.index,bay,0,0,1.31,FIELD.y+town.cinema.y-bay.y,{
      x:bx*Math.cos(bay.yaw)-bz*Math.sin(bay.yaw),z:bx*Math.sin(bay.yaw)+bz*Math.cos(bay.yaw)
    });
    await frame('cinema-approach',TOWN_ROAD,bay.index-5,town.cinema,11.8,91,4.5,2.3,{x:18,z:FIELD.z});
    await frame('cinema',TOWN_ROAD,FIELD.index-4,town.cinema,9.6,32,1.57,3.7,{x:8,z:FIELD.z});
    await frame('cinema-sign',TOWN_ROAD,FIELD.index-4,town.cinema,7.7,20,2.92,3.6,{x:5,z:-6.45});
    await frame('cinema-gate',TOWN_ROAD,FIELD.index-6,town.cinema,9.9,25,2.68,2.14,{x:FIELD.gateOffset,z:-2.9});
    await frame('booth',TOWN_ROAD,FIELD.index-5,town.cinema,-11,11,3.98,5.15,{x:24,z:-28.4});
    // Park beyond the reverse camera. At +4 the car itself filled the frame.
    await frame('cinema-back',TOWN_ROAD,FIELD.index+10,town.cinema,9.6,-32,1.85,4.2,FIELD);
    await frame('recruitment',SHELTER.road,SHELTER.index,town.recruitment,3.2,.24,1.69,1.42);
    await frame('meridian',MERIDIAN.road,MERIDIAN.index,town.meridian,12,3,2.39,2.52);
    await lane('meridian-lane',MERIDIAN.road,135,1,town.meridian,2.52);
    await lane('meridian-return',MERIDIAN.road,141,-1,town.meridian,2.52);
    await frame('cottage',TOWN_ROAD,459,town.house,16,-4,2.35,3.2);
    await lane('cottage-return',TOWN_ROAD,465,-1,town.house,3.2);
    await frame('empty',TOWN_ROAD,459,town.house,16,-4,2.35,3.2);
    const {ROAD_SITE_ANCHORS}=await import('../src/road-site-anchors.js');
    // Leave the parked car on the parent road. A high survey shows the
    // fork and its island, a low one shows the turn from the driver's eye.
    const {arrivalPlans}=await import('../src/site-arrivals.js');
    for(const plan of arrivalPlans({county})){
      const cinema=plan.id==='greyhaven_field',key=cinema?'cinema':plan.id;
      const [from,to,offset,height]={
        cinema:[606,618,-19,27], sound:[18,31,-24,41],
        'high-pass':[116,119,7.5,2.3],crescent:[39,42,6.8,2.4],'west-reach':[155,151,1.8,2.2]
      }[key];
      const station=plan.stations[Math.max(0,from-plan.start)],target=plan.stations[to-plan.start];
      const i=(county.roads.get(plan.road).start+from)*8;
      const eye=plan.gravel&&height<5?{x:station.left[0]+station.nx*.75,y:station.y+height,z:station.left[2]+station.nz*.75,yaw:0}:
          {x:a[i]+station.nx*offset,y:a[i+1]+height,z:a[i+2]+station.nz*offset,yaw:0};
      const aim=ROAD_SITE_ANCHORS.find(q=>q.id===key);
      const focus=height>10?target:aim;
      await frame(key+'-drive',plan.road,cinema?622:to,eye,0,0,0,focus.y-eye.y+2,{x:focus.x-eye.x,z:focus.z-eye.z});
      if(cinema){
        const junction=roadStation(county,plan.road,608,1,1.8);
        const lead=plan.stations[4];
        await frame('cinema-fork',plan.road,622,{...junction,yaw:0},0,0,1.55,
          lead.y-junction.y+1.8,{x:lead.x-junction.x,z:lead.z-junction.z});
        const court=plan.stations[623-plan.start],yaw=town.cinema.yaw;
        await frame('cinema-court',plan.road,622,{...court,yaw:0},0,0,1.6,FIELD.y+town.cinema.y-court.y,{
          x:town.cinema.x+Math.sin(yaw)*FIELD.z-court.x,z:town.cinema.z+Math.cos(yaw)*FIELD.z-court.z
        });
      }
    }
    const roads={'west-reach':['cross-4-5/part-1-2',150,-18,-14,3.4,4.1],
      'high-pass':['regional-148/part-1-1',119,-15,9.1,3,2.8],
      dunwich:['dunwich:east:8/part-8-2',13,-7.4,-9,3.1,5.8],
      sound:['peninsula-sound',33,-17,-10,2.5,4.8],
      crescent:['peninsula-crescent',29,-14,5,2.8,2.3],
      crosstown:['mere-city:east:8/part-11-2',0,-19,14,3.6,5.5]};
    for(const p of ROAD_SITE_ANCHORS){
      if(!names.includes(p.id))continue;
      const [road,index,dx,dz,eye,aim]=roads[p.id];
      await frame(p.id,road,index,p,dz,dx,eye,aim);
    }
    // A regular forecourt arrival using the same survey hook as the site tests.
    for(const site of county.sites.filter(p=>names.includes(p.id))){
      const origin=county.roads.get(TOWN_ROAD).start*8;
      const saved=await page.evaluate(async ({id,road,offset})=>{
        const game=window.__everwild;
        const {site:p}=await game.surveyAuthored(id,'arrival');
        const models=await game.siteDetailsReady();
        // Aim across the quay after the optional models have arrived.
        if(id==='keeper_pier'){
          const at=(x,y,z)=>[p.x+x*p.c+z*p.s-offset[0],p.y+y-offset[1],p.z-x*p.s+z*p.c-offset[2]];
          const [x,y,z]=at(6,4,-80),[targetX,targetY,targetZ]=at(-22,14,-12);
          game.countyFrame(road,0,{x,y,z,targetX,targetY,targetZ});
        }
        if(id==='echo_underpass'){
          const [dx,dy,dz]=offset;
          game.countyFrame(road,0,{x:-3528-dx,y:61-dy,z:-21373-dz,targetX:-3505-dx,targetY:59-dy,targetZ:-21382-dz});
        }
        return {models,picture:document.querySelector('#game > canvas').toDataURL('image/jpeg',.94).split(',')[1]};
      },{id:site.id,road:TOWN_ROAD,offset:Array.from(a.slice(origin,origin+3))});
      assert.ok(saved.models.includes(site.id));
      assert.deepEqual(errors,[]);
      fs.writeFileSync(out+'/'+site.id+'.jpg',Buffer.from(saved.picture,'base64'));
      plates[site.id]={models:saved.models};
      console.log('Surveyed',site.id);
    }
    if(process.argv.includes('trees')){
      // Fixed road eye. Compare silhouettes at two sampled view scales,
      // in the same weather pair, without reallocating the scene targets.
      const road='greywater-coast/part-85-1',index=27;
      const station=index/(county.roads.get(road).count-1);
      const aim=roadStation(county,road,index,-1,0);
      const s=Math.sin(aim.yaw),c=Math.cos(aim.yaw);
      await page.evaluate(([road,t])=>{__everwild.relocateCounty(road,t);},[road,station]);
      for(const wet of [false,true]){
        await page.evaluate(wet=>{__everwild.climate({solarElapsed:13320,elapsed:13320,
          weatherAmount:wet?.87:.12,wetness:wet?.92:.14,snowBlend:0,mist:.68,wind:.15});},wet);
        for(const back of [0,42])for(const pan of [-.26,-.15,-.04]){
          const label=['trees',wet?'rain':'dry',back,Math.round(100*pan)].join('-');
          const shot={x:s*back,y:3.6+back*.15,z:c*back,targetX:-Math.sin(aim.yaw+pan)*110,
            targetY:13,targetZ:-Math.cos(aim.yaw+pan)*110};
          const result=await page.evaluate(({road,station,shot})=>{
            const e=__everwild,{weather}=e.countyFrame(road,station,shot);
            const {chunks,render}=e.snapshot();
            const image=document.querySelector('#game canvas').toDataURL('image/jpeg',.95).split(',')[1];
            return {image,rain:weather.rainIntensity,weather:weather.weather,chunks,draws:render.calls,triangles:render.triangles};
          },{road,station,shot});
          const {image,...metrics}=result;
          assert.ok(image.length>10000);
          assert.deepEqual(errors,[]);
          plates[label]=metrics;
          fs.writeFileSync(out+'/'+label+'.jpg',Buffer.from(image,'base64'));
          console.log(label,metrics);
        }
      }
    }
    fs.writeFileSync(out+'/plates.json',JSON.stringify(plates,null,2)+'\n');
  }finally{
    await browser?.close();await new Promise(r=>local.httpServer.close(r));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
