const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const folder=process.env.AO_WORLD?'artifacts/world-occlusion':'artifacts/soft-occlusion';fs.mkdirSync(folder,{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}});page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__ao-probe',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}canvas{display:block}</style><script type="module">
   import {SoftOcclusionPass,softOcclusionGLSL} from '/src/soft-occlusion.js';
   import {FullScreenQuad} from '/node_modules/three/examples/jsm/postprocessing/Pass.js';
   import {createPostProcessing} from '/src/postprocessing.js';
   const entry=await fetch('/src/soft-occlusion.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/import \\* as THREE from (.*?);/)[1]));
   const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(800,500);document.body.append(renderer.domElement);
   const scene=new THREE.Scene();scene.background=new THREE.Color(.4,.45,.5);
   scene.add(new THREE.HemisphereLight(0xffffff,0xffffff,2));
   const material=new THREE.MeshStandardMaterial({color:0x999999,roughness:1});
   const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),material);floor.rotation.x=-Math.PI/2;scene.add(floor);
   for(const [x,y,z,w,h,d] of [[0,1,0,3,2,3],[-4,.35,1,2,.7,2],[3,1,-2,.25,2,.25]]){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);scene.add(mesh);}
   const camera=new THREE.PerspectiveCamera(60,1.6,.045,48000);camera.position.set(7,6,10);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
   const target=new THREE.WebGLRenderTarget(800,500,{type:THREE.HalfFloatType});target.depthTexture=new THREE.DepthTexture(800,500,THREE.UnsignedIntType);
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   const ao=new SoftOcclusionPass(camera);ao.setSize(800,500);ao.renderToScreen=true;
   const blend=new THREE.ShaderMaterial({uniforms:{tDiffuse:{value:target.texture},tDepth:{value:target.depthTexture},tAO:{value:ao.filtered.texture},aoSize:{value:new THREE.Vector2(400,250)},aoStrength:{value:.55}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;uniform sampler2D tDiffuse,tDepth;'+softOcclusionGLSL+'void main(){float depth=texture2D(tDepth,vUv).r;float z=.045*48000./max(.000001,48000.-depth*(48000.-.045));gl_FragColor=vec4(applySoftOcclusion(texture2D(tDiffuse,vUv).rgb,vUv,z),1.);}'});
   const quad=new FullScreenQuad(blend);
   function draw(on){ao.render(renderer,null,target);blend.uniforms.aoStrength.value=on?.55:0;renderer.setRenderTarget(null);quad.render(renderer);}
   function pixels(){const p=new Uint8Array(800*500*4);renderer.getContext().readPixels(0,0,800,500,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,p);return p;}
   draw(false);const before=pixels();draw(true);const after=pixels();
   let changed=0,delta=0,max=0,brightened=0,skyDelta=0;
   for(let i=0;i<before.length;i+=4){const d=before[i]-after[i];if(d>0)changed++;if(d<0)brightened++;delta+=d;max=Math.max(max,d);if(i>=800*450*4)skyDelta+=Math.abs(d);}
   const structures=scene.children.filter(o=>o.isMesh&&o!==floor);
   const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.28,.48,6,9),material,3);
   for(let i=0;i<3;i++)trunks.setMatrixAt(i,new THREE.Matrix4().makeTranslation((i-1)*2.5,3,i%2*2));
   trunks.visible=false;scene.add(trunks);
   const kerb=new THREE.Mesh(new THREE.BoxGeometry(9,.35,.5),material);kerb.position.set(0,.175,0);kerb.visible=false;scene.add(kerb);
   function contactMeasurement(){
    camera.updateMatrixWorld(true);renderer.setRenderTarget(target);renderer.render(scene,camera);
    draw(false);const a=pixels();draw(true);const b=pixels();let total=0,changed=0,center=0,centerCount=0;const cp=new THREE.Vector3(0,.5,0).project(camera),cx=(cp.x*.5+.5)*800,cy=(cp.y*.5+.5)*500;
    for(let i=0;i<a.length;i+=4){const d=Math.max(0,a[i]-b[i]);total+=d;if(d)changed++;const px=(i/4)%800,py=Math.floor(i/4/800);if(Math.abs(px-cx)<45&&Math.abs(py-cy)<35){center+=d;centerCount++;}}
    return {changed,mean:total/(800*500),centerMean:center/Math.max(1,centerCount)};
   }
   const coverage={};
   coverage.buildings=contactMeasurement();structures.forEach(o=>o.visible=false);coverage.openGround=contactMeasurement();
   trunks.visible=true;coverage.instancedTreeTrunks=contactMeasurement();trunks.visible=false;
   kerb.visible=true;coverage.roadAndKerb=contactMeasurement();kerb.visible=false;
   structures.forEach(o=>o.visible=true);camera.position.set(25,24,92);camera.lookAt(0,0,0);
   coverage.middleDistance=contactMeasurement();ao.occlusion.uniforms.fogDensity.value=.03;
   coverage.denseFog=contactMeasurement();ao.occlusion.uniforms.fogDensity.value=0;
   camera.position.set(7,6,10);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);renderer.setRenderTarget(target);renderer.render(scene,camera);
   const gl=renderer.getContext(),timings=[];gl.finish();
   for(let i=0;i<8;i++){const start=performance.now();draw(true);gl.finish();timings.push(performance.now()-start);}
   const post=createPostProcessing(renderer,scene,camera,{width:800,height:500});post.render(0);
   const focus=post.composer.passes.find(p=>p.material?.name==='EverwildDistantFocus');
   const sharedDepth=focus.uniforms.tDepth.value===post.ao.depthTexture;
   post.setPhoto({focusDistance:12});post.render(0);const optics=post.composer.passes.find(p=>p.material?.name==='WayfarerOptics');
   const photoDepth=optics.uniforms.tDepth.value===post.ao.depthTexture;
   post.setPhoto(null);renderer.info.autoReset=false;const drawCosts={};
   for(const enabled of [false,true]){post.setOcclusion(enabled);renderer.info.reset();post.render(0);drawCosts[enabled?'on':'off']={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
   const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),gpu={on:[],off:[]};
   if(ext)for(let i=0;i<8;i++){
    const enabled=i%2===1;post.setOcclusion(enabled);const q=gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT,q);post.render(0);gl.endQuery(ext.TIME_ELAPSED_EXT);
    const end=performance.now()+3000;
    while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&performance.now()<end)await new Promise(r=>setTimeout(r,20));
    if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu[enabled?'on':'off'].push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
    gl.deleteQuery(q);
   }
   const debug=gl.getExtension('WEBGL_debug_renderer_info');
   const programs=renderer.info.programs.map(p=>p.diagnostics?.runnable??true);
   window.probe={draw,ready:true,result:{changed,meanDelta:delta/(800*500),max,brightened,skyDelta,state:ao.state,coverage,drawCosts,gpu,sharedDepth,photoDepth,gl:gl.getError(),programs,timings,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),gpuTimerAvailable:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')}};
   draw(true);
  </script>`}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/__ao-probe');await page.waitForFunction(()=>window.probe?.ready);
  const result=await page.evaluate(()=>probe.result);
  await page.evaluate(()=>probe.draw(false));await page.screenshot({path:folder+'/probe-before.png'});
  await page.evaluate(()=>probe.draw(true));await page.screenshot({path:folder+'/probe-after.png'});
  fs.writeFileSync(folder+'/probe.json',JSON.stringify({errors,...result,note:'Synthetic contact geometry; SwiftShader timings include software GPU work and are not desktop GPU or game frame times.'},null,2));
  assert.deepEqual(errors,[]);assert.equal(result.gl,0);assert(result.programs.every(Boolean));
  for(const key of ['buildings','instancedTreeTrunks','roadAndKerb','middleDistance'])assert(result.coverage[key].changed>100,key+' participates in shared scene AO');
  assert(result.coverage.denseFog.centerMean<result.coverage.middleDistance.centerMean*.25,'dense fog must conceal middle-distance AO naturally');
  assert(result.coverage.openGround.mean<result.coverage.buildings.mean,'open ground stays lighter than contact-rich geometry');
  assert(result.changed>500,'contacts must gain measurable occlusion');assert(result.meanDelta<8,'AO must not darken the whole view');assert(result.max<65,'contact attenuation is bounded');assert.equal(result.brightened,0);assert.equal(result.skyDelta,0,'sky remains untouched');
  assert.equal(result.drawCosts.on.calls-result.drawCosts.off.calls,2,'exactly two extra half-resolution draws');assert.equal(result.drawCosts.on.triangles-result.drawCosts.off.triangles,2,'only two fullscreen triangles, no repeated world geometry');
  assert(result.sharedDepth&&result.photoDepth,'focus and photo optics retain the original scene depth with the non-swapping AO pass');
  console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
