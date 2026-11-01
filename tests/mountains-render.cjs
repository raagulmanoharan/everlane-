const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],stage=process.env.MOUNTAIN_BASELINE?'before':'after';fs.mkdirSync('artifacts/mountains',{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:650}});page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,5000));});
  await page.route('**/__mountain-probe',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}canvas{display:block}</style><script type="module">
   import {createWorldBoundary} from '${process.env.MOUNTAIN_BASELINE?'/artifacts/mountains/boundary-before.js':'/src/world-boundary.js'}';
   import {createWorldBackdrop} from '${process.env.MOUNTAIN_BASELINE?'/artifacts/mountains/backdrop-before.js':'/src/world-backdrop.js'}';
   import {installHeightFog,setFogGroundHeight,updateHeightFog} from '/src/atmosphere.js';
   const entry=await fetch('/src/world-backdrop.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   installHeightFog();setFogGroundHeight(40);updateHeightFog(13320);
   const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1000,650);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;document.body.append(renderer.domElement);
   const scene=new THREE.Scene();scene.background=new THREE.Color('#697987');scene.fog=new THREE.FogExp2('#697987',.008);
   const hemi=new THREE.HemisphereLight(0xb6c6d4,0x293026,2.1);scene.add(hemi);const sun=new THREE.DirectionalLight(0xd0d5d8,2.6);sun.position.set(-4000,8000,3000);scene.add(sun);
   const loader=new THREE.TextureLoader(),rock=await loader.loadAsync('/assets/rock-face.jpg'),grass=await loader.loadAsync('/assets/meadow-turf.jpg');
   for(const t of [rock,grass]){t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;}
   const boundary=createWorldBoundary(42),world={scene,boundary:()=>boundary,heightAt:boundary.heightAt,rockTexture:rock,grassTexture:grass,surfaceUniforms:{surfaceSnow:{value:0}}};
   const started=performance.now(),backdrop=createWorldBackdrop(world);backdrop.update(new THREE.Vector3(0,100,0),{},true);const buildMs=performance.now()-started;
   const camera=new THREE.PerspectiveCamera(65,1000/650,.1,48000);
   const poses={road:[0,105,180,-5000,850,-7500],ridge:[-5400,1800,7500,-11000,2100,-6000],alpine:[-12000,3200,14000,-18000,3600,-5000]};
   function view(name,snow=0){const p=poses[name];world.surfaceUniforms.surfaceSnow.value=snow;backdrop.update(new THREE.Vector3(...p.slice(0,3)),{},true);camera.position.set(...p.slice(0,3));camera.lookAt(...p.slice(3));renderer.render(scene,camera);}
   view('road');window.probe={renderer,scene,camera,backdrop,world,view,buildMs};window.ready=true;
  </script>`}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/__mountain-probe');await page.waitForFunction(()=>window.ready);
  const views=[];
  for(const name of ['road','ridge','alpine']){
   const stats=await page.evaluate(name=>{probe.view(name,name==='alpine'?.65:0);return {backdrop:probe.backdrop.state,render:probe.renderer.info.render,memory:probe.renderer.info.memory,buildMs:probe.buildMs,gl:probe.renderer.getContext().getError(),programs:probe.renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};},name);
   await page.screenshot({path:`artifacts/mountains/${stage}-probe-${name}.png`});views.push({name,...stats});console.log('Captured',stage,name);
  }
  fs.writeFileSync(`artifacts/mountains/${stage}-probe.json`,JSON.stringify({errors,views},null,2));assert.deepEqual(errors,[]);for(const v of views){assert.equal(v.gl,0);assert(v.programs.every(Boolean));}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
