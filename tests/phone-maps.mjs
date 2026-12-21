// Replay a surveyed bend with the real discovery, menu and canvas code.
// No vehicle, 3D renderer or hardware timing. Set WEBKIT_BIN for WebKit.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld} from '../tools/narrative/bench-v3-page.mjs';

const {chromium,webkit,devices}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const host=await openMapHost();
let browser;
try{
  browser=process.env.WEBKIT_BIN?await webkit.launch({executablePath:process.env.WEBKIT_BIN})
    :await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  // Let the screen follow viewport changes. The preset's fixed portrait
  // screen otherwise leaves WebKit's orientation query stale on rotation.
  const page=await browser.newPage({...devices['iPhone 13 landscape'],screen:undefined,viewport:{width:844,height:390},
    deviceScaleFactor:3,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.url);
  await page.evaluate(loadMapWorld,true);
  await page.evaluate(async()=>{
    document.documentElement.dataset.device='mobile';
    await import('/src/phone-layout.css');
    const [{createCountyMap},{createGameUI},{createKnowledge}]=await Promise.all(
      ['county-map','game-ui','narrative/knowledge'].map(name=>import('/src/'+name+'.js')));
    const {world,position}=window.mapWorld;
    const memory=createKnowledge({world});
    document.getElementById('app').hidden=false;
    const ui=createGameUI();
    const map=createCountyMap({world,position,menu:ui.menu,showMap:ui.showMap,
      hud:document.getElementById('game-hud'),knowledge:memory,heading:()=>position.yaw+Math.PI});
    ui.connect({onPanel:p=>map.setPanel(p)});
    ui.ready({autoStart:true});
    window.study={ui,map,memory};
  });
  await page.locator('#loading').waitFor({state:'detached'});
  const drive=await page.evaluate(()=>{
    const {county,position}=window.mapWorld,{memory,map}=window.study;
    const road=county.roads.get(position.roadId),p=county.points;
    let k=(road.start+position.index)*8,s=p[k+3];
    const pose={position,dt:.05,speed:15},peaks=[];
    const mini=document.querySelector('.driving-map'),ctx=mini.getContext('2d');
    let now=performance.now();
    const clock=performance.now;
    performance.now=()=>now;
    try{
      for(let i=0;i<300;i++){
        if(i)s-=pose.speed*pose.dt;
        while(k>road.start*8&&p[k+3]>s)k-=8;
        const t=(s-p[k+3])/(p[k+11]-p[k+3]),dx=p[k+8]-p[k],dz=p[k+10]-p[k+2];
        position.x=p[k]+t*dx;position.y=p[k+1]+t*(p[k+9]-p[k+1])+.055;position.z=p[k+2]+t*dz;
        pose.heading=position.yaw=Math.atan2(dx,dz);
        memory.update(pose);
        now+=50;map.update(false,pose.speed);
        // A scan line 100 m ahead stays in the preview for this entire
        // stretch. The broken stroke dropped to alpha 47 every fourth tick.
        const line=ctx.getImageData(0,100,mini.width,1).data;
        let peak=0;
        for(let j=3;j<line.length;j+=4)peak=Math.max(peak,line[j]);
        peaks.push(peak);
      }
      const revision=memory.revision;
      function mark(offset){
        const a=position.yaw+Math.PI+offset;
        const target=offset===null?null:{x:position.x+360*Math.sin(a),z:position.z+360*Math.cos(a)};
        map.update(false,0,target);
        const data=ctx.getImageData(0,0,mini.width,mini.height).data;
        let x=0,count=0;
        for(let j=0;j<data.length;j+=4)if(data[j]-data[j+2]>60&&data[j+3]>150){
          x+=(j/4)%mini.width;count++;
        }
        return count?x/count:null;
      }
      return {samples:peaks.length,min:Math.min(...peaks),max:Math.max(...peaks),
        switches:peaks.filter((a,i)=>i&&(a>80)!==(peaks[i-1]>80)).length,
        marks:[-1.4,0,1.4,Math.PI,null].map(mark),route:map.state.route,changed:memory.revision!==revision};
    }finally{performance.now=clock;}
  });
  assert.equal(drive.switches,0);assert(drive.min>120&&drive.max-drive.min<6);
  const [left,ahead,right,behind,cleared]=drive.marks;
  assert(left>0&&left<140&&Math.abs(ahead-180)<12&&right>220);
  assert.deepEqual([behind,cleared,drive.route,drive.changed],[null,null,null,false]);

  await page.evaluate(()=>window.study.ui.open('pause'));
  await page.locator('.chart-driver').waitFor({state:'visible'});
  const canvas=page.locator('.chart-area canvas');
  const pixels=()=>canvas.evaluate(c=>[c.width,c.height]);
  const native=[2532,1026];
  assert.deepEqual(await pixels(),native);
  const quick=await canvas.evaluate(async c=>{
    const frame=()=>new Promise(requestAnimationFrame);
    const {ui}=window.study;
    let writes=0,blanks=0;
    const observer=new MutationObserver(list=>writes+=list.length);
    observer.observe(c,{attributeFilter:['width','height']});
    for(let i=0;i<4;i++){
      // Resume/reopen within one turn, even on a slow software renderer.
      ui.resume();ui.open('pause');await frame();
      if(document.querySelector('.chart-driver').hidden||c.width<2)blanks++;
    }
    observer.disconnect();
    return {writes,blanks};
  });
  assert.deepEqual(quick,{writes:0,blanks:0});
  for(const [width,height] of [[844,342],[390,844],[844,390]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(({width,height})=>{
      const c=document.querySelector('.chart-area canvas');
      const r=c.getBoundingClientRect();
      return Math.abs(Math.max(r.width,r.height)-844)<.5&&c.height===(Math.min(width,height)-48)*3&&
        matchMedia('(orientation:portrait)').matches===(width<height);
    },{width,height});
    assert.deepEqual(await pixels(),[2532,(Math.min(width,height)-48)*3]);
  }
  await page.evaluate(()=>window.study.ui.resume());
  await page.waitForFunction(()=>document.querySelector('.chart-area canvas').width===1);
  assert.deepEqual(await pixels(),[1,1]);
  await page.evaluate(()=>window.study.ui.open('pause'));
  await page.locator('.chart-driver').waitFor({state:'visible'});
  assert.deepEqual(await pixels(),native);
  await page.evaluate(()=>window.study.map.dispose());
  assert.deepEqual(errors,[]);
  console.log(browser.browserType().name(),browser.version(),{drive,quick,native});
}finally{
  await browser?.close();
  await host.close();
}
