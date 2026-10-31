const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:5410';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__dust-pixel-test',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {createLightDust} from '/src/light-dust.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(70,1,.1,100),renderer=new THREE.WebGLRenderer({antialias:false});
   renderer.setSize(128,128);renderer.setPixelRatio(1);camera.position.set(0,2,0);camera.lookAt(0,2,-20);
   const near=new THREE.PointLight(0xffcc88,800);near.position.set(0,3,-6);
   const far=new THREE.PointLight(0xffcc88,1200);far.position.set(0,2,-80);
   const dust=createLightDust(scene),points=scene.children[0],material=points.material,uniforms=material.uniforms;
   dust.update(camera,{elapsed:0,daylight:0,weatherAmount:0,fogDensity:.001},[near,far],new THREE.Vector3(),new THREE.Vector3(0,0,-1),0);
   if(uniforms.sourcePower.value[0]!==800||uniforms.sourcePower.value[1]!==0)throw new Error('Nearby/far source selection failed');
   const guarded=material.vertexShader,old=guarded
    .replace('if(sourcePower[i]<=0.)continue;','')
    .replace('float lightDistance=sqrt(d2);if(lightDistance>=26.)continue;float cone=1.;','float cone=1.;')
    .replace('smoothstep(18.,26.,lightDistance)','smoothstep(18.,26.,sqrt(d2))')
    .replace('if(headStrength>0.){vec3 q=p-headOrigin;','vec3 q=p-headOrigin;')
    .replace('smoothstep(18.,32.,axial));}','smoothstep(18.,32.,axial));');
   if(old===guarded||old.includes('lightDistance')||old.includes('if(headStrength>0.)'))throw new Error('Could not restore original dust shader');
   const target=new THREE.WebGLRenderTarget(128,128),pixels=()=>{const a=new Uint8Array(128*128*4);renderer.readRenderTargetPixels(target,0,0,128,128,a);return a;};
   // The old CPU selector included the distant source; its shader contribution
   // is zero because every visible particle is at least 26 metres away.
   uniforms.sourcePower.value[1]=far.intensity;uniforms.sourcePosition.value[1].copy(far.position);uniforms.sourceColor.value[1].copy(far.color);uniforms.sourceCone.value[1]=0;
   material.vertexShader=old;material.customProgramCacheKey=()=> 'dust-before';material.needsUpdate=true;renderer.setRenderTarget(target);renderer.render(scene,camera);const before=pixels();
   dust.update(camera,{elapsed:0,daylight:0,weatherAmount:0,fogDensity:.001},[near,far],new THREE.Vector3(),new THREE.Vector3(0,0,-1),0);
   material.vertexShader=guarded;material.customProgramCacheKey=()=> 'dust-after';material.needsUpdate=true;renderer.render(scene,camera);const after=pixels();
   let changed=0,lit=0,maxDelta=0;for(let i=0;i<before.length;i+=4){if(before[i]||before[i+1]||before[i+2])lit++;for(let c=0;c<3;c++){const d=Math.abs(before[i+c]-after[i+c]);if(d)changed++;maxDelta=Math.max(maxDelta,d);}}
   window.dustResult={changed,lit,maxDelta,gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  </script>`}));
  await page.goto(base+'/__dust-pixel-test');await page.waitForFunction(()=>window.dustResult,null,{timeout:120000});
  const r=await page.evaluate(()=>window.dustResult);assert.equal(errors.length,0,errors.join('\n'));assert.equal(r.gl,0);assert(r.programs.every(Boolean));assert(r.lit>0,'test must render illuminated particles');assert.equal(r.changed,0,`dust pixels changed, max delta ${r.maxDelta}`);console.log(JSON.stringify({passed:true,...r}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
