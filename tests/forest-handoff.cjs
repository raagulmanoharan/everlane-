const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:5414';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__forest-handoff-test',route=>route.fulfill({contentType:'text/html',body:`<script type="module">
   import {createForestImpostors,FOREST_LIMITS} from '/src/forest-impostors.js';
   import {installHeightFog} from '/src/atmosphere.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(128,96);renderer.setPixelRatio(1);
   installHeightFog();const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-12,12,9,-3,.1,100);scene.fog=new THREE.FogExp2(0x202927,.001);camera.position.set(0,3,25);camera.lookAt(0,3,0);
   const uniforms={vegTime:{value:0},vegRevealTime:{value:10},vegWind:{value:0},vegDaylight:{value:1},vegWetness:{value:0},vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(70,100)},vegFadeRange:{value:new THREE.Vector2(130,190)},vegSnow:{value:0},vegAutumn:{value:0}};
   const tree=(id,x)=>({id,x:0,z:0,wx:x,wz:0,y:0,rotation:0,scale:.35,conifers:0,forest:.5});
   const common=tree('common',-8),old=tree('old',0),next=tree('next',8);
   const world={scene,seed:42,vegetation:{uniforms},*buildTreePlacements(x,z){if(z!==0)return [];return x===0?[common]:x===-10?[old]:x===11?[next]:[];},regionAt:()=>({grassland:1}),forestAt:()=>0,boundary(){return{offset:()=>9999};}};
   const load=THREE.TextureLoader.prototype.loadAsync;THREE.TextureLoader.prototype.loadAsync=async()=>{const t=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);t.needsUpdate=true;return t;};
   const forest=createForestImpostors(world);await forest.ready;THREE.TextureLoader.prototype.loadAsync=load;
   const realNow=performance.now;let now=1000;performance.now=()=>now;
   forest.update(new THREE.Vector3(),true);
   const meshes=scene.children.filter(o=>o.name==='Instanced four-view forest');
   const target=new THREE.WebGLRenderTarget(128,96),pixels=new Uint8Array(128*96*4);
   const capture=()=>{renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,128,96,pixels);const totals=[0,0,0];for(let y=0;y<96;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;if(pixels[i]||pixels[i+1]||pixels[i+2])totals[Math.min(2,Math.floor(x/43))]++;}return {totals,visible:meshes.filter(m=>m.visible).length,blend:meshes[0].material.uniforms.forestBlend.value,state:forest.state};};
   const initial=capture();forest.update(new THREE.Vector3(128,0,0));const start=capture();
   now+=FOREST_LIMITS.handoffSeconds*500;forest.update(new THREE.Vector3(128,0,0));const middle=capture();
   forest.update(new THREE.Vector3(256,0,0));const moved=capture();
   now+=FOREST_LIMITS.handoffSeconds*500+1;forest.update(new THREE.Vector3(256,0,0));const end=capture();
   forest.update(new THREE.Vector3(),false);const reverse=capture();
   forest.update(new THREE.Vector3(),true);const preload=capture();
   // Move away and back while the replacement is being built. The completed
   // reserve must satisfy the latest request instead of rebuilding it twice.
   performance.now=()=>++now;
   forest.update(new THREE.Vector3(128,0,0));forest.update(new THREE.Vector3(256,0,0));forest.update(new THREE.Vector3(128,0,0));
   for(let i=0;i<10000&&!forest.state.handoff;i++)forest.update(new THREE.Vector3(128,0,0));
   const reversal=forest.state;
   performance.now=realNow;window.result={initial,start,middle,moved,end,reverse,preload,reversal,gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  </script>`}));
  await page.goto(base+'/__forest-handoff-test');await page.waitForFunction(()=>window.result,null,{timeout:120000});
  const r=await page.evaluate(()=>window.result);assert.equal(errors.length,0,errors.join('\n'));assert.equal(r.gl,0);assert(r.programs.every(Boolean));
  const [common,old,missing]=r.initial.totals;assert(common>50&&old>50&&missing===0,'initial reserve should contain common and old trees');
  assert.deepEqual(r.start.totals,r.initial.totals,'the first replacement frame must match the previous reserve');
  assert.equal(r.start.visible,2);assert.equal(r.start.blend,0);
  assert.equal(r.middle.totals[0],common,'retained trees must not flicker or double draw');
  assert(r.middle.totals[1]>0&&r.middle.totals[1]<old,'departing trees must fade out');
  assert(r.middle.totals[2]>0,'arriving trees must fade in');
  assert.deepEqual(r.moved.totals,r.middle.totals,'moving during a handoff must not overwrite a visible buffer');
  assert(r.moved.state.pending,'the latest reserve must remain queued until handoff finishes');
  assert.equal(r.end.totals[0],common);assert.equal(r.end.totals[1],0);assert(r.end.totals[2]>r.middle.totals[2]);
  assert.equal(r.end.visible,1);assert.equal(r.end.blend,1);
  assert.equal(r.reverse.visible,2);assert.deepEqual(r.preload.totals,r.initial.totals,'preloading must complete an in-flight handoff');assert.equal(r.preload.visible,1);
  assert(r.reversal.handoff);assert(!r.reversal.pending,'a completed reserve must clear a duplicate latest request');
  console.log(JSON.stringify({passed:true,initial:r.initial.totals,start:r.start.totals,middle:r.middle.totals,end:r.end.totals}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
