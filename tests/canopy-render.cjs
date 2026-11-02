// Native EZ Tree coverage at matched views, including real leaf alpha and LOD.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:5421',stage=process.env.CANOPY_STAGE||'after';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],folder='artifacts/full-canopy/'+stage;fs.mkdirSync(folder,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:640,height:640}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__canopy-probe',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0;background:#76818a}canvas{display:block}</style><script type="module">
   import {Vegetation} from '/src/vegetation.js';
   import {variation} from '/src/botanical-plan.js';
   import {generateBotanical} from '/src/botanical-geometry.js';
   import {botanicalGeometry} from '/src/botanical-runtime.js';
   const entry=await fetch('/src/vegetation.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true});renderer.setSize(640,640);renderer.setClearColor(0,0);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;document.body.append(renderer.domElement);
   const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-6.5,6.5,6.5,-6.5,.1,100);camera.position.set(14,6,22);camera.lookAt(0,4.7,0);
   scene.add(new THREE.HemisphereLight(0xe2e6eb,0x323b30,2));const sun=new THREE.DirectionalLight(0xd8e2ef,1.4);sun.position.set(-8,15,12);scene.add(sun);
   const veg=new Vegetation(scene);await veg.ready;veg.generator.dispose();veg.uniforms.vegWind.value=0;veg.uniforms.vegFadeRange.value.set(10000,11000);
   let group;const target=new THREE.WebGLRenderTarget(640,640),pixels=new Uint8Array(640*640*4);
   function specimen(preset,seed){if(group){scene.remove(group);group.traverse(o=>o.geometry?.dispose());}group=new THREE.Group();scene.add(group);const pair=generateBotanical(variation(preset,seed),'both');
    for(const detail of ['full','far']){const level=new THREE.Group();level.name=detail;group.add(level);for(const part of ['bark','foliage'])level.add(new THREE.Mesh(botanicalGeometry(pair[detail][part]),veg.material(pair[detail],part==='foliage',detail==='full')));}
    return {fullTriangles:(pair.full.bark.index.length+pair.full.foliage.index.length)/3,farTriangles:(pair.far.bark.index.length+pair.far.foliage.index.length)/3,leafSprays:pair.full.leafCount,fullLeafVertices:pair.full.foliage.position.length/3};
   }
   function render(detail,angle=0){const full=detail==='full';veg.uniforms.vegLodRange.value.set(full?10000:-2,full?11000:-1);group.rotation.y=angle;for(const level of group.children)level.visible=level.name===detail;
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,640,640,pixels);let covered=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>127)covered++;renderer.setRenderTarget(null);renderer.render(scene,camera);return covered;
   }
   window.probe={specimen,render,renderer,veg};window.ready=true;
  </script>`}));
  await page.goto(base+'/__canopy-probe');await page.waitForFunction(()=>window.ready);
  const samples=[];
  for(const [preset,seed]of [['Oak Medium',41],['Ash Medium',36330],['Aspen Large',22],['Pine Medium',37]]){
   const stats=await page.evaluate(([p,s])=>probe.specimen(p,s),[preset,seed]),views=[];
   for(const angle of [0,Math.PI/2]){
    const full=await page.evaluate(a=>probe.render('full',a),angle);
    if(angle===0)await page.screenshot({path:folder+'/'+preset.replace(' ','-')+'-full.png'});
    const far=await page.evaluate(a=>probe.render('far',a),angle);
    if(angle===0)await page.screenshot({path:folder+'/'+preset.replace(' ','-')+'-far.png'});
    views.push({angle,full,far,retainedCoverage:far/full});
   }
   samples.push({preset,seed,...stats,views});
  }
  const state=await page.evaluate(()=>({gl:probe.renderer.getContext().getError(),programs:probe.renderer.info.programs.map(p=>p.diagnostics?.runnable??true),lod:[probe.veg.highStart,probe.veg.highEnd]}));
  fs.writeFileSync(folder+'/render.json',JSON.stringify({errors,samples,...state},null,2));assert.deepEqual(errors,[]);assert.equal(state.gl,0);assert(state.programs.every(Boolean));
  if(stage!=='before')for(const sample of samples)for(const v of sample.views){assert(v.retainedCoverage>.90,sample.preset+' must retain a full-looking reduced canopy');assert(v.retainedCoverage<1.15,sample.preset+' must not balloon when detail changes');}
  console.log(JSON.stringify({passed:true,...state,samples}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
