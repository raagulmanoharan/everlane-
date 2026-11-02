const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:5410';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__tree-shadow-test',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {Vegetation} from '/src/vegetation.js';import {BotanicalBatches} from '/src/botanical-runtime.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const renderer=new THREE.WebGLRenderer();renderer.setSize(32,32);renderer.shadowMap.enabled=true;
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,1,.1,100);camera.position.set(0,3,8);camera.lookAt(0,1,0);
   scene.add(new THREE.AmbientLight(0xffffff,.2));const sun=new THREE.DirectionalLight(0xffffff,1);sun.position.set(2,6,4);sun.castShadow=true;sun.shadow.mapSize.set(32,32);scene.add(sun,sun.target);
   const uniforms={vegTime:{value:0},vegRevealTime:{value:11},vegWind:{value:0},vegDaylight:{value:1},vegWetness:{value:0},vegVehicle:{value:new THREE.Vector3()},vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(70,100)},vegFadeRange:{value:new THREE.Vector2(130,190)},vegSeason:{value:new THREE.Color(0xffffff)},vegRetention:{value:1},vegAutumn:{value:0},vegSnow:{value:0}};
   const veg=Object.assign(Object.create(Vegetation.prototype),{uniforms}),material=new THREE.MeshStandardMaterial(),depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
   veg.shader(material,{leaves:false,high:true});veg.shader(depth,{leaves:false,high:true});material.userData.windDepth=depth;
   const g=new THREE.BoxGeometry(1,2,1),data={position:g.attributes.position.array,normal:g.attributes.normal.array,uv:g.attributes.uv.array,index:g.index.array};
   const batches=new BotanicalBatches(scene);batches.add(data,material,new THREE.Matrix4().makeTranslation(0,1,0),true,10);
   const ground=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshStandardMaterial());ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
   renderer.render(scene,camera);window.shadowResult={gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true),shadowMap:!!sun.shadow.map};
  </script>`}));
  await page.goto(base+'/__tree-shadow-test');await page.waitForFunction(()=>window.shadowResult,null,{timeout:120000});
  const r=await page.evaluate(()=>window.shadowResult);assert.equal(errors.length,0,errors.join('\n'));assert.equal(r.gl,0);assert(r.shadowMap);assert(r.programs.every(Boolean));console.log(JSON.stringify({passed:true,...r}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
