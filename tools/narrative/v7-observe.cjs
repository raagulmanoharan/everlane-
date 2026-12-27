/* Unaccelerated acceptance run. Use an isolated Chromium context and the built game.
 * RECORDINGS=/tmp/runs node tools/narrative/v7-observe.cjs parked http://127.0.0.1:3000/
 * Substitute moving for the brief keyboard and camera exercise. No seek or injected save.
 * The screencast is sampled. Measure frame time separately. Instrumenting the audio graph
 * may affect load. The game still plays through its normal AudioContext destination.
 */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path');
const [tag,base='http://127.0.0.1:3000/']=process.argv.slice(2);
if(!['parked','moving'].includes(tag)||!base.endsWith('/'))throw Error('Expected parked or moving, then a URL ending in /');
const dir=path.resolve(process.env.RECORDINGS||'recordings',tag);
if(fs.existsSync(dir))throw Error('Choose a new RECORDINGS folder to preserve the previous run');
fs.mkdirSync(dir,{recursive:true});
const log=(...args)=>console.log(new Date().toISOString(),...args);
(async()=>{
 const software=process.platform==='linux'&&process.env.SOFTWARE!=='0';
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
 env:software?{...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}:process.env,
 args:software?['--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--enable-precise-memory-info']:['--enable-precise-memory-info']});
 const p=await browser.newPage({viewport:{width:512,height:288}});
 p.setDefaultTimeout(480000);
 p.on('pageerror',e=>log('ERROR',e.message));
 p.on('response',r=>{if(r.status()>=400)log('HTTP',r.status(),r.url())});
 p.on('console',m=>{if(m.type()==='error')log('console',m.text().slice(0,140))});
 p.on('crash',()=>log('ERROR crash'));
 await p.addInitScript(()=>{
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(out,...args){
    if(out===this.context.destination&&!window.output){
      window.output=this.context.createMediaStreamDestination();
      connect.call(this,output);
    }
    return connect.call(this,out,...args);
  };
  window.spoken=[];
  new MutationObserver(()=>{
    const line=document.querySelector('.story-voice');
    if(line&&!line.hidden&&line.textContent&&line.textContent!==spoken.at(-1)?.text){
      spoken.push({text:line.textContent,at:performance.now()});
    }
  }).observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 });
 const moving=tag==='moving';
 await p.goto(base+'?graphics=safe&story=v7&mode=elsewhere&view='+(moving?'chase':'cockpit'),{waitUntil:'domcontentloaded'});
 await p.locator('.menu-navigation [data-menu-action="drive"]').waitFor({state:'visible'});
 await p.screenshot({path:dir+'/menu.jpg'});
 log('ready');
 await p.locator('.menu-navigation [data-menu-action="drive"]').click();
 await p.waitForFunction(()=>document.body.dataset.uiState==='playing');
 const cd=await p.context().newCDPSession(p);
 const start=Date.now();let n=0;
 cd.on('Page.screencastFrame',e=>{
   cd.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
   const file='f'+String(n++).padStart(5,'0')+'.jpg';
   fs.writeFileSync(dir+'/'+file,Buffer.from(e.data,'base64'));
   fs.appendFileSync(dir+'/frames.log',file+' '+(e.metadata.timestamp||Date.now()/1000)+'\n');
 });
 await cd.send('Page.startScreencast',{format:'jpeg',quality:75,everyNthFrame:1});
 await p.exposeFunction('acceptRecording',s=>fs.appendFileSync(dir+'/audio.webm',Buffer.from(s,'base64')));
 await p.evaluate(()=>{
   if(!window.output)return;
   const rec=window.rec=new MediaRecorder(output.stream,{audioBitsPerSecond:48000});
   window.flush=Promise.resolve();
   rec.ondataavailable=e=>flush=flush.then(async()=>{
     const r=new FileReader();
     await new Promise(resolve=>{r.onload=resolve;r.readAsDataURL(e.data)});
     await acceptRecording(r.result.split(',')[1]);
   });
   rec.start(5000);
 });
 let done,last=-1,steps=0,wall=0,changed=0,post=false,phase=0;
 while(wall<15000){
   const q=await p.evaluate(()=>{
    const key=Object.keys(localStorage).find(k=>k.startsWith('v7.')&&k.endsWith('elsewhere.main-session.v1'));
    const s=JSON.parse(localStorage.getItem(key)||'null');
    return {time:performance.now(),state:document.body.dataset.uiState,heap:performance.memory?.usedJSHeapSize,heard:spoken.length,
      continuous:window.output?.context.state,story:s,position:localStorage.getItem('v7.elsewhere.position.v1')};
   });
   wall=(Date.now()-start)/1000;
   const t=q.story?.elapsed||0;
   fs.appendFileSync(dir+'/trace.jsonl',JSON.stringify({wall,n,...q})+'\n');
   if(steps%20===0)fs.writeFileSync(dir+"/captions-partial.json",JSON.stringify(await p.evaluate(()=>spoken)));
   if(t!==last){last=t;changed=wall;}
   if(steps++%10===0)log('wall',Math.round(wall),'story',t,'frames',n,'lines',q.heard,q.state,q.story?.phase,q.story?.camera,q.continuous);
   if(!done&&wall-changed>150){
     await p.screenshot({path:dir+'/stopped.jpg'});throw Error('Clock did not advance');
   }
   if(moving){
     if(t>50&&phase===0){await p.keyboard.down('w');phase=1;}
     if(t>94&&phase===1){await p.keyboard.up('w');await p.keyboard.down('Space');phase=2;}
     if(t>120&&phase===2){await p.keyboard.up('Space');phase=3;}
     if(t>256&&phase===3){await p.keyboard.press('c');phase=4;}
     if(t>560&&phase===4){await p.keyboard.press('c');phase=5;}
     if(t>900&&phase===5){await p.keyboard.down('s');phase=6;}
     if(t>910&&phase===6){await p.keyboard.up('s');await p.keyboard.down('b');phase=7;}
     if(t>940&&phase===7){await p.keyboard.up('b');phase=8;}
   }
   if(t>=3600)done??=wall;
   if(done&&wall-done>45&&!post){post=true;await p.keyboard.down('w');}
   if(done&&wall-done>54)await p.keyboard.up('w');
   if(done&&wall-done>=122)break;
   await p.waitForTimeout(3300);
 }
 await cd.send('Page.stopScreencast');
 const captions=await p.evaluate(async()=>{
   if(window.rec){await new Promise(resolve=>{rec.onstop=resolve;rec.stop()});await flush;}
   return spoken;
 });
 fs.writeFileSync(dir+'/captions.json',JSON.stringify(captions));
 await p.screenshot({path:dir+'/last.jpg'});
 log('finish',wall,n,done,captions.length);
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
