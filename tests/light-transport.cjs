// Optional pixel regression. Requires Playwright and Chromium with WebGPU.
// Serve only the local shader modules to a secure loopback origin.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const imports={
 'three':'/node_modules/three/build/three.webgpu.js',
 'three/webgpu':'/node_modules/three/build/three.webgpu.js',
 'three/tsl':'/node_modules/three/build/three.tsl.js'
};
async function fixture(){
  const T=await import('three/webgpu'), {vec2,vec4,float,uniform,uv,texture}=await import('three/tsl');
  const {SoftOcclusionPass}=await import('/src/soft-occlusion.js');
  const {createSoftOcclusion}=await import('/src/render/optical-compositors.js');
  const {BotanicalMaterial,configureBotanicalMaterial}=await import('/src/render/vegetation-nodes.js');
  const {configureGrassNodes}=await import('/src/render/grass-nodes.js');
  const W=512,H=288;
  const renderer=new T.WebGPURenderer({antialias:false});renderer.setSize(W,H);await renderer.init();
  const backend=renderer.backend.isWebGLBackend?'GL':'GPU';
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,W/H,.045,1800);
  scene.background=new T.Color(.33,.33,.33);
  const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshBasicNodeMaterial({color:0x999999}));floor.rotation.x=-Math.PI/2; scene.add(floor);
  const solids=new T.Group();scene.add(solids);
  for(const [x,y,z,w,h,d] of [[0,1.3,0,3,2.6,2.8],[-2.65,.38,1.4,2,.76,2],[0,.2,3,6,.4,.3],[3,1.3,1.2,.43,2.6,.43]]){
   const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicNodeMaterial({color:0xbdbdbd}));m.position.set(x,y,z);solids.add(m);
  }
  camera.position.set(4,3,9);camera.lookAt(0,.74,0);camera.updateMatrixWorld();
  const depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);
  const target=new T.RenderTarget(W,H,{type:T.HalfFloatType,depthTexture}),out=new T.RenderTarget(W,H,{type:T.UnsignedByteType,depthBuffer:false});
  const ao=new SoftOcclusionPass(camera,{depthTexture});ao.enabled=true;ao.setSize(W,H);
  const tAO=texture(ao.filtered.texture),aoStrength=uniform(.65),aoSize=vec2(W/2,H/2),apply=createSoftOcclusion({tAO,aoStrength,aoSize});
  const dist=float(camera.near*camera.far).div(float(camera.far).sub(texture(depthTexture).r.mul(camera.far-camera.near)));
  const material=new T.NodeMaterial();material.fragmentNode=vec4(apply(texture(target.texture).rgb,uv(),dist),1);
  const quad=new T.QuadMesh(material);
  const read=()=>renderer.readRenderTargetPixelsAsync(out,0,0,W,H);
  function compare(a,b,start=0,end=W){
   let changed=0,sum=0,brighter=0,darker=0,peak=0,total=0;
   for(let y=0;y<H;y++)for(let x=start;x<end;x++){const i=4*(y*W+x),d=b[i+1]-a[i+1];if(d!==0)changed++;if(d>0)brighter++;if(d<0)darker++;peak=Math.max(peak,Math.abs(d));sum+=d;total++;}
   return {changed,brighter,darker,peak,mean:sum/total};
  }
  const stats={};
  for(const mode of ['contacts','plain']){
   solids.visible=mode==='contacts';
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   const pre=renderer.info.render.drawCalls;
   ao.render(renderer,null,target);
   const draws=renderer.info.render.drawCalls-pre;
   renderer.setRenderTarget(out);
   aoStrength.value=0;quad.render(renderer);const a=await read();
   aoStrength.value=.65;quad.render(renderer);const b=await read();
   stats[mode]={...compare(a,b),draws};console.log(mode,JSON.stringify(stats[mode]));
  }
  // Compare otherwise identical front and backlit patches, with and without
  // transmission. The order is broadleaf, understory, conifer and grass.
  const V=o=>Object.fromEntries(Object.entries(o).map(([k,value])=>[k,{value}]));
  const u=V({vegTime:0,vegWind:0,vegAnchor:new T.Vector3(),vegLodRange:new T.Vector2(50,65),vegFadeRange:new T.Vector2(110,170),vegRevealTime:2,vegRetention:1,vegWetness:.3,vegSnow:0,vegAutumn:0,vegSeason:new T.Color(1,1,1)});
  const world={grassViewer:{value:new T.Vector3()},grassCemetery:{value:new T.Vector3()},surfaceUniforms:V({surfaceSnow:0,surfaceSummer:0,surfaceAutumn:0,surfaceWetness:.3})};
  const s=new T.Scene(),cam=new T.OrthographicCamera(-2,2,1.125,-1.125,.01,30);
  cam.position.set(0,.5,4);cam.lookAt(0,.5,0);cam.updateMatrixWorld();
  const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(0,0,-5);s.add(sun,sun.target,new T.AmbientLight(0xffffff,.18));
  const patches=[];
  for(let i=0;i<4;i++){
   const g=new T.PlaneGeometry(.83,1,6,12);g.translate(0,.5,0);
   g.setAttribute('canopy',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(.95),1));g.setAttribute('snowNormal',g.attributes.normal.clone());
   const pair=[false,true].map(on=>{
    const m=new BotanicalMaterial({color:new T.Color(.24,.38,.1),roughness:.8,side:T.DoubleSide});
    if(i<3)configureBotanicalMaterial(m,u,{high:null,leaves:true,plant:i===1,evergreen:i===2,plantHeight:1});
    else {m.userData.grassUniforms=V({time:0,windDirection:new T.Vector2(.92,.39),windStrength:0});configureGrassNodes(world,m);}
    if(!on)m.botanicalLighting.leafExposure=null;
    const base=m.customProgramCacheKey.bind(m);m.customProgramCacheKey=()=>base()+'_'+i+'_'+on;
    return m;
   });
   const mesh=new T.Mesh(g,pair[0]);mesh.position.x=i-1.5;s.add(mesh);patches.push({mesh,pair});
  }
  for(const mode of ['backlit','frontlit']){
   sun.position.z=mode==='backlit'?-5:5;
   const data=[];
   for(const on of [0,1]){
    for(const {mesh,pair} of patches)mesh.material=pair[on];
    renderer.setRenderTarget(out);
    renderer.render(s,cam);
    data.push(await read());
   }
   stats[mode]=patches.map((_,i)=>compare(...data,i*128,(i+1)*128));
  }
  renderer.setRenderTarget(null);
  ao.dispose();target.dispose();out.dispose();renderer.dispose();
  return {backend,stats};
}

(async()=>{
 const exe=process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
 const browser=await chromium.launch({headless:true,executablePath:exe,args:[
  '--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--enable-unsafe-webgpu',
  '--use-gl=angle','--use-angle=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface'
 ]});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{
   const {origin,pathname}=new URL(route.request().url());
   if(origin!=='http://127.0.0.1')return route.abort();
   if(pathname==='/')return route.fulfill({contentType:'text/html',body:
     '<!doctype html><meta charset="utf-8"><script type="importmap">'+JSON.stringify({imports})+'</script>'});
   if(!(pathname.startsWith('/src/')||pathname.startsWith('/node_modules/three/build/'))||!pathname.endsWith('.js'))
     return route.fulfill({status:204});
   return route.fulfill({contentType:'text/javascript',path:path.join(root,pathname)});
  });
  await page.goto('http://127.0.0.1/');
  const {backend,stats}=await page.evaluate(fixture);
  assert.equal(backend,'GPU');
  assert.deepEqual(errors,[]);
  const {contacts,plain,backlit,frontlit}=stats;
  assert.equal(contacts.draws,2);
  assert(contacts.darker>5000&&contacts.brighter===0);
  assert.equal(plain.changed,0,'a flat road must not darken itself');
  assert(backlit.every(x=>x.brighter>1000&&x.darker===0));
  assert(frontlit.every(x=>x.changed===0));
  console.log(JSON.stringify(stats));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
