const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:5410';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__tree-reveal-test',route=>route.fulfill({contentType:'text/html',body:`<script type="module">
   import {Vegetation} from '/src/vegetation.js';
   import {BotanicalBatches} from '/src/botanical-runtime.js';
   import {createForestImpostors} from '/src/forest-impostors.js';
   import {botanicalAppearance} from '/src/botanical-plan.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(64,64);renderer.setPixelRatio(1);
   const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-7,7,7,-7,.1,100);camera.position.set(0,5,10);camera.lookAt(0,5,0);
   scene.add(new THREE.AmbientLight(0xffffff,3));
   const uniforms={vegTime:{value:0},vegRevealTime:{value:10},vegWind:{value:0},vegDaylight:{value:1},vegWetness:{value:0},vegVehicle:{value:new THREE.Vector3()},vegAnchor:{value:new THREE.Vector3(0,0,10)},vegLodRange:{value:new THREE.Vector2(70,100)},vegFadeRange:{value:new THREE.Vector2(130,190)},vegSeason:{value:new THREE.Color(0xffffff)},vegRetention:{value:1},vegAutumn:{value:0},vegSnow:{value:0}};
   const t={id:'probe',wx:0,wz:0,y:0,rotation:0,scale:1,conifers:0,forest:.5};
   const world={scene,seed:42,vegetation:{uniforms},*buildTreePlacements(x,z){return x===0&&z===0?[t]:[];},regionAt:()=>({grassland:1}),forestAt:()=>0,boundary(){return{offset:()=>9999};}};
   const load=THREE.TextureLoader.prototype.loadAsync;THREE.TextureLoader.prototype.loadAsync=async()=>{const tex=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);tex.needsUpdate=true;return tex;};
   const forest=createForestImpostors(world);await forest.ready;THREE.TextureLoader.prototype.loadAsync=load;forest.update(new THREE.Vector3(),true);forest.setReady(t.id,1,10,-1000000);
   const card=scene.children.find(o=>o.name==='Instanced four-view forest'&&o.visible),p=botanicalAppearance(t,world.seed);
   const geometry=new THREE.PlaneGeometry(12*p.height/10*p.width,12*p.height/10);geometry.translate(0,5*p.height/10,0);
   const data={position:geometry.attributes.position.array,normal:geometry.attributes.normal.array,uv:geometry.attributes.uv.array,index:geometry.index.array};
   const material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});Object.assign(Object.create(Vegetation.prototype),{uniforms}).shader(material,{leaves:false,high:true});
   const batches=new BotanicalBatches(scene);batches.add(data,material,new THREE.Matrix4(),false,10);const native=scene.children.find(o=>o.name==='Unique EZ Tree multi-draw');
   const farMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});Object.assign(Object.create(Vegetation.prototype),{uniforms}).shader(farMaterial,{leaves:false,high:false});
   batches.add(data,farMaterial,new THREE.Matrix4(),false,9.5);const far=scene.children.filter(o=>o.name==='Unique EZ Tree multi-draw').find(o=>o!==native);
   const controlMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});Object.assign(Object.create(Vegetation.prototype),{uniforms}).shader(controlMaterial,{leaves:false,high:true});
   batches.add(data,controlMaterial,new THREE.Matrix4(),false);const control=scene.children.filter(o=>o.name==='Unique EZ Tree multi-draw').find(o=>o!==native&&o!==far);control.visible=false;
   const target=new THREE.WebGLRenderTarget(64,64),pixels=new Uint8Array(64*64*4);
   const count=(nativeVisible,cardVisible,farVisible=false)=>{native.visible=nativeVisible;far.visible=farVisible;card.visible=cardVisible;control.visible=false;renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,64,64,pixels);let n=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]||pixels[i+1]||pixels[i+2])n++;return n;};
   const frames=[];for(const time of [10,10.325,10.65,11]){uniforms.vegRevealTime.value=time;frames.push({time,native:count(true,false),card:count(false,true)});}
   uniforms.vegAnchor.value.set(0,0,120);forest.setReady(t.id,2,-1000000,9.5);
   const farFrames=[];for(const time of [9.5,9.825,10.15]){uniforms.vegRevealTime.value=time;farFrames.push({time,native:count(false,false,true),card:count(false,true)});}
   uniforms.vegAnchor.value.set(0,0,85);forest.setReady(t.id,3,10,9.5);uniforms.vegRevealTime.value=10.2;
   const mixed={full:count(true,false),far:count(false,false,true),card:count(false,true)};
   uniforms.vegAnchor.value.set(0,0,10);uniforms.vegRevealTime.value=11;
   native.visible=true;far.visible=false;card.visible=false;control.visible=false;renderer.render(scene,camera);const coloured=new Uint8Array(pixels.length);renderer.readRenderTargetPixels(target,0,0,64,64,coloured);
   native.visible=false;control.visible=true;renderer.render(scene,camera);const original=new Uint8Array(pixels.length);renderer.readRenderTargetPixels(target,0,0,64,64,original);
   let colourChanges=0;for(let i=0;i<original.length;i++)if(original[i]!==coloured[i])colourChanges++;
   window.revealResult={frames,farFrames,mixed,colourChanges,gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  </script>`}));
  await page.goto(base+'/__tree-reveal-test');await page.waitForFunction(()=>window.revealResult,null,{timeout:120000});
  const r=await page.evaluate(()=>window.revealResult);assert.equal(errors.length,0,errors.join('\n'));assert.equal(r.gl,0);assert(r.programs.every(Boolean));assert.equal(r.colourChanges,0,'timestamp texture must not tint fully revealed trees');
  const [first,middle,last,stable]=r.frames;
  assert.equal(first.native,0,'newly uploaded mesh should start hidden');
  assert(first.card>100,'the placeholder must cover the tree initially');
  assert(middle.native>0&&middle.card>0,'both representations should participate during the handoff');
  assert(Math.abs((middle.native+middle.card)-first.card)<first.card*.04,'the complementary transition must not create gaps');
  assert.equal(last.card,0,'the placeholder should disappear after the transition');
  assert(last.native>100&&stable.native===last.native,'the full tree must remain visible after the transition');
  const [farFirst,farMiddle,farLast]=r.farFrames;
  assert.equal(farFirst.native,0);assert(farFirst.card>100);
  assert(farMiddle.native>0&&farMiddle.card>0);
  assert(Math.abs(farMiddle.native+farMiddle.card-farFirst.card)<farFirst.card*.04,'far detail must retain coverage');
  assert.equal(farLast.card,0);assert(farLast.native>100);
  assert(r.mixed.full>0&&r.mixed.far>0&&r.mixed.card>0,'overlapping LODs must all contribute');
  assert(Math.abs(r.mixed.full+r.mixed.far+r.mixed.card-first.card)<first.card*.04,'mixed LOD handoff must retain coverage');
  console.log(JSON.stringify({passed:true,frames:r.frames,farFrames:r.farFrames,mixed:r.mixed}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
