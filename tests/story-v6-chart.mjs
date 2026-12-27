// Restore checkpoints written by CHARTS=1 in story-v6-browser.cjs. This
// reopens the desktop UI with its own relief, layout and rules, no game loop.
import assert from 'node:assert/strict';
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld} from '../tools/narrative/bench-v3-page.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const host=await openMapHost();
const path=process.env.OUT||'artifacts/wr4/desktop';
const out=process.env.MAP_OUT||'artifacts/wr4/chart';
mkdirSync(out,{recursive:true});
let browser;
const report={};
try{
  browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.url);
  await page.evaluate(loadMapWorld,true);
  const styles=await page.evaluate(async()=>{
    const {world,county,position}=window.mapWorld;
    const [{createCountyMap},{createGameUI},{createKnowledge},{destinations},{V6_START},{createFreeField},{roadStation}]=
      await Promise.all(['county-map','game-ui','narrative/knowledge','map-destinations','narrative/v6-route',
        'narrative/places','narrative/turnouts']
        .map(k=>import('/src/'+k+'.js')));
    await import('/src/narrative/cinema.css');
    document.documentElement.dataset.device='desktop';
    const app=document.getElementById('app');
    app.hidden=false;
    const cap=document.createElement('div');
    cap.className='story-voice memory-line';
    cap.innerHTML='<small></small><span>Because you could see the screen from the road.</span>';
    app.append(cap);
    const styles=[];
    for(const state of ['opening-active','boarding','playing']){
      app.classList.add(state);
      const {backgroundColor,backgroundImage,backdropFilter,color,fontSize}=getComputedStyle(cap);
      styles.push({state,backgroundColor,backgroundImage,backdropFilter,color,fontSize});
      app.classList.remove(state);
    }
    cap.remove();
    const ui=createGameUI(),hud=document.getElementById('game-hud');
    ui.ready({autoStart:true});
    let map,field;
    window.chart=async function(data){
      if(map){ui.resume();map.dispose();field?.dispose();field=null;}
      let knowledge;
      if(data){
        const store=new Map(data.keys);
        const storage={getItem:key=>store.get(key)??null};
        knowledge=createKnowledge({world,storage,qa:true,story:data.story});
        if(knowledge.persistenceError)throw Error(knowledge.persistenceError);
        Object.assign(position,data.position);
      }else{
        field=createFreeField(world);
        const {x,y,z}=roadStation(county,V6_START.road,V6_START.index);
        Object.assign(position,{x,y,z});
      }
      const labels=[];
      const original=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){
        if(this.canvas.closest('.county-map'))labels.push({text,x,y});
        return original.call(this,text,x,y,...args);
      };
      map=window.liveChart=createCountyMap({world,position,heading:()=>!data?null:Object.hasOwn(data,'bearing')?data.bearing:data.heading+Math.PI,menu:ui.menu,hud,
        showMap:ui.showMap,knowledge,discovered:()=>[]});
      ui.connect({journey:{free:!data},onPanel:panel=>map.setPanel(panel)});
      map.update(false);
      const start=performance.now();
      ui.open('pause');
      while(!map.state.surveyReady||document.querySelector('.chart-driver').hidden){
        if(performance.now()-start>40000)throw Error('No chart');
        await new Promise(requestAnimationFrame);
      }
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      CanvasRenderingContext2D.prototype.fillText=original;
      return {ms:performance.now()-start,labels,mode:map.state.mode,position:map.state.player,
        directory:knowledge?.chartPlaces(destinations(county,world.authored().all())).map(x=>x.name)};
    };
    return styles;
  });
  for(const s of styles){
    assert.equal(s.backgroundColor,'rgba(0, 0, 0, 0)');
    assert.equal(s.backgroundImage,'none');
    assert.equal(s.backdropFilter,'none');
    assert.equal(s.color,'rgb(255, 223, 105)');
    assert(parseFloat(s.fontSize)<=16);
  }
  report.styles=styles;
  const screenshot=async name=>page.screenshot({path:out+'/'+name+'.jpg',type:'jpeg',quality:92});
  const chosen=process.argv.slice(2);
  for(const name of chosen.length?chosen:['departure','coast','town','field','heights','loss','return','free']){
    const free=name==='free';
    const data=free?null:JSON.parse(readFileSync(path+'/chart-'+name+'.json'));
    const state=await page.evaluate(v=>window.chart(v),data);
    report[name]=state;
    assert.equal(state.mode,free?'county':'memory');
    if(free){
      await page.locator('.pause-tabs [data-menu-action=field-guide]').click();
      const field=page.locator('[data-map-place=greyhaven_field]');
      assert.equal(await field.count(),1);
      await field.click();
      await page.waitForFunction(()=>window.liveChart.state.route?.id==='greyhaven_field');
      state.route=await page.evaluate(()=>window.liveChart.state.route);
      assert.equal(state.route.name,'Greyhaven Picture Field');
      assert(Math.abs(state.route.metres-19669)<15);
      await page.waitForFunction(()=>!document.querySelector('.chart-driver').hidden);
    }else{
      assert.equal(await page.locator('[data-map], [data-map-place]').count(),0);
      assert.equal(await page.evaluate(()=>window.liveChart.state.route),null);
      assert.deepEqual([state.position.x,state.position.z],[data.position.x,data.position.z]);
      const text=state.labels.map(p=>p.text);
      assert(!text.includes('Orchard Picture Field'));
      if(name==='departure')assert(!text.includes('Greyhaven Picture Field')&&!text.includes('North Meridian'));
      if(name==='detour')assert(text.includes('Blue Hour Baths')&&text.includes('He’s stopped.'));
      if(name==='town')assert(text.includes('The red house'));
      if(name==='field'||name==='heights')assert(text.includes('Greyhaven Picture Field'));
      if(name==='return')assert(text.includes('Her window')&&!text.includes('Greyhaven Picture Field'));
      if(name==='heights')assert(text.includes('North Meridian'));
    }
    console.log(name,state.ms.toFixed(1),state.labels.map(p=>p.text).join(' / '));
    await screenshot(name);
    if(name==='field'){
      // A label is an address for a thought, never a story route. The
      // pointer must still be over the same text after an inspection.
      const anchor='The open window';
      const {x,y}=state.labels.find(p=>p.text===anchor);
      const canvas=page.locator('.county-map canvas').first();
      await page.evaluate(()=>{
        window.lastInk=[];
        const draw=CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){
          if(this.canvas.closest('.county-map'))window.lastInk.push({text,x,y});
          return draw.call(this,text,x,y,...args);
        };
      });
      await canvas.click({position:{x,y}});
      await page.waitForFunction(()=>window.lastInk.some(p=>p.text==='You could hear the sea'));
      const read=await page.evaluate(label=>window.lastInk.find(p=>p.text===label),anchor);
      assert.deepEqual(read,{x,y,text:anchor});
      assert.equal(await page.evaluate(()=>window.liveChart.state.route),null);
      await screenshot('inspect');
      await page.mouse.move(0,0);
    }
    assert.deepEqual(errors,[]);
  }
}finally{
  writeFileSync(out+'/summary.json',JSON.stringify(report,null,2)+'\n');
  await browser?.close();
  await host.close();
}
