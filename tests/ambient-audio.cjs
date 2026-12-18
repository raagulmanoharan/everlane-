const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
  const {createServer}=await import('vite');
  const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
  let browser;
  try{
    await server.listen();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
    const page=await browser.newPage(),errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url().includes('/assets/ambience/'))requests.push(r.url());});
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/credits.html');
    const report=await page.evaluate(async()=>{
      const {createAmbientAudio}=await import('/src/ambient-audio.js');
      const {createRiverField}=await import('/src/county-rivers.js');
      const context=new AudioContext();await context.resume();
      const meter=context.createAnalyser();meter.fftSize=4096;meter.connect(context.destination);
      const manifest={lakes:[{x:400,z:0,rx:100,rz:100,level:0}],crosstown:{works:{x:900,z:-64,angle:0}}};
      const riverField=createRiverField([{points:[{x:0,z:-50,width:10,y:0},{x:0,z:50,width:10,y:0}]}]);
      const county={riverField,manifest};
      const a=createAmbientAudio(context,meter,{county});
      const initial=a.state,buf=new Float32Array(4096),samples=[];
      let peak=0,maxLayers=0,maxTakes=0;
      async function run(seconds,x,canopy=0,speed=0,cockpit=false,dir=-1){
        const spatial={position:{x,y:2,z:0},forward:{x:0,z:dir},cockpit,canopy};
        const end=context.currentTime+seconds;
        const rms=[];
        // Deliberately provide a single game frame for each parked interval.
        a.update(speed,{wind:.6},spatial);
        while(context.currentTime<end){
          await new Promise(r=>setTimeout(r,90));
          const s=a.state;maxLayers=Math.max(maxLayers,s.layers.length);
          maxTakes=Math.max(maxTakes,s.layers.reduce((n,l)=>n+l.takes,0));
          meter.getFloatTimeDomainData(buf);
          let energy=0;
          for(const v of buf){peak=Math.max(peak,Math.abs(v));energy+=v*v;}
          if(context.currentTime>end-seconds*.5)rms.push(Math.sqrt(energy/buf.length));
        }
        samples.push({layers:a.state.layers,rms:rms.reduce((a,b)=>a+b,0)/rms.length,min:Math.min(...rms)});
      }
      await run(13,14);await run(2,14,0,0,true,1);await run(2,14,0,85);
      await run(3,510,1);await run(3,900);
      manifest.coast={level:0};
      const {coastX}=await import('/src/county-coast.js');
      await run(4,coastX(0)+35);await run(3,14);
      const final=a.state;a.dispose();await context.close();
      return {initial,samples,final,disposed:a.state,peak,maxLayers,maxTakes};
    });
    console.log(JSON.stringify(report));
    const {initial,samples,final,disposed,peak,maxLayers,maxTakes}=report;
    const layer=(i,k)=>samples[i].layers.find(l=>l.kind===k&&l.level>0);
    assert.equal(initial.bytes,0);assert.equal(requests.length,6);
    assert.equal(new Set(requests).size,6);assert.deepEqual(errors,[]);
    assert(layer(0,'river').pan<-.4&&layer(1,'river').pan>.25);
    assert(layer(1,'river').level<layer(0,'river').level);
    assert(layer(2,'river').level<.32*layer(0,'river').level);
    assert(layer(3,'lake')&&layer(3,'leaves')&&layer(4,'works')&&layer(5,'surf'));
    assert(!layer(5,'river')&&layer(5,'wind'));
    assert(layer(6,"river")&&!layer(6,"surf"));
    assert(samples.every(s=>s.min>.0001)&&peak<.8);
    assert(maxLayers<=3&&maxTakes<=6&&final.starts>=9&&final.bytes<10000000);
    assert.equal(disposed.layers.length,0);assert.equal(disposed.bytes,0);
  }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
