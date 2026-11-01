const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:5410';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__streetlight-pixel-test',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {createNightLighting} from '/src/night-lighting.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());
   const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.1,100),renderer=new THREE.WebGLRenderer({antialias:false});
   renderer.setSize(96,96);renderer.setPixelRatio(1);camera.position.set(0,1,6);camera.lookAt(0,0,0);
   scene.add(new THREE.HemisphereLight(0x909090,0x404040,.2));
   const lighting=createNightLighting(scene,{chunks:new Map()}),lights=scene.children.filter(o=>o.isLight);
   const spots=lights.filter(l=>l.isSpotLight),points=lights.filter(l=>l.isPointLight);
   spots[0].position.set(2,3,3);spots[0].target.position.set(0,0,0);spots[0].distance=12;spots[0].angle=.9;spots[0].penumbra=.4;spots[0].decay=2;
   points[0].position.set(-2,1,3);points[0].distance=10;
   const geometry=new THREE.SphereGeometry(1.2,32,20),mesh=new THREE.Mesh(geometry);scene.add(mesh);
   const target=new THREE.WebGLRenderTarget(96,96),guarded=THREE.ShaderChunk.lights_fragment_begin;
   const call='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
   const unguarded=guarded.replace('if(directLight.visible){'+call+'}',call).replace('if(directLight.visible){\\n  vec3 practicalBounceSpecular','{\\n  vec3 practicalBounceSpecular');
   if(unguarded===guarded||unguarded.includes('if(directLight.visible)'))throw new Error('Could not restore the original BRDF evaluation');
   const pixels=()=>{const data=new Uint8Array(96*96*4);renderer.readRenderTargetPixels(target,0,0,96,96,data);return data;};
   const result=[];
   for(const kind of ['standard','physical'])for(const mode of ['off','spot','point','both','bounce']){
    spots[0].intensity=['spot','both','bounce'].includes(mode)?300:0;spots[0].decay=mode==='bounce'?0:2;points[0].intensity=['point','both'].includes(mode)?100:0;
    const variants=[];
    for(const [name,chunk] of [['original',unguarded],['guarded',guarded]]){
     THREE.ShaderChunk.lights_fragment_begin=chunk;
     const material=kind==='physical'?new THREE.MeshPhysicalMaterial({color:0x9e9e88,roughness:.35,metalness:.2,clearcoat:.7}):new THREE.MeshStandardMaterial({color:0x9e9e88,roughness:.6});
     material.customProgramCacheKey=()=>name+'-'+kind+'-'+mode;mesh.material=material;
     renderer.setRenderTarget(target);renderer.render(scene,camera);variants.push(pixels());material.dispose();
    }
    let changed=0,maxDelta=0;for(let i=0;i<variants[0].length;i++){const delta=Math.abs(variants[0][i]-variants[1][i]);if(delta)changed++;maxDelta=Math.max(maxDelta,delta);}
    result.push({kind,mode,changed,maxDelta});
   }
   window.pixelResult={result,gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  </script>`}));
  await page.goto(base+'/__streetlight-pixel-test');await page.waitForFunction(()=>window.pixelResult,null,{timeout:120000});
  const result=await page.evaluate(()=>window.pixelResult);assert.equal(errors.length,0,errors.join('\n'));assert.equal(result.gl,0);assert(result.programs.every(Boolean));
  for(const row of result.result)assert.equal(row.changed,0,`${row.kind}/${row.mode} changed ${row.changed} components (maximum ${row.maxDelta})`);
  console.log(JSON.stringify({passed:true,cases:result.result.length,unchangedPixels:true}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
