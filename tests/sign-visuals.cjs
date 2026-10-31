const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');fs.mkdirSync('artifacts/signs',{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
const page=await browser.newPage({viewport:{width:1200,height:800}});page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' @ '+m.location().url)});
await page.route('**/favicon.ico',r=>r.fulfill({status:204,body:''}));
await page.goto(`${process.env.TEST_BASE_URL||'http://127.0.0.1:5402'}/credits.html`);
await page.evaluate(async()=>{
 const T=await import('/node_modules/.vite/deps/three.js'),{World}=await import('/src/world.js'),{createAuthoredDiscoveryRenderer}=await import('/src/authored-discovery-renderer.js'),{createAuthoredWayfinding}=await import('/src/authored-approaches.js'),{createRoadSignRenderer}=await import('/src/strange-road-signs.js'),{createDiscoveryArt,posterGeometry}=await import('/src/discovery-atlas.js');
 document.body.innerHTML='';document.body.style.margin='0';
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(1200,800);renderer.setPixelRatio(1);renderer.setClearColor(0x616c64);document.body.appendChild(renderer.domElement);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1.5,.1,1000);scene.add(new T.HemisphereLight(0xdbe4d4,0x687064,2.3));const sun=new T.DirectionalLight(0xfff2d1,1.6);sun.position.set(-10,25,20);scene.add(sun);
 const texture=new T.DataTexture(new Uint8Array([160,164,154,255]),1,1);texture.needsUpdate=true;
 const world=Object.assign(Object.create(World.prototype),{seed:42,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}},roadsideMetal:new T.MeshStandardMaterial({color:0x535d58,roughness:.8}),pavements:{asphalt:new T.MeshStandardMaterial({color:0x424c45,roughness:.9})}});
 world.authoredRenderer=createAuthoredDiscoveryRenderer(world);const wayfinding=createAuthoredWayfinding(world),signRenderer=createRoadSignRenderer(world),content=new T.Group();scene.add(content);
 const plane=new T.Mesh(new T.PlaneGeometry(200,200),world.pavements.asphalt);plane.rotation.x=-Math.PI/2;plane.position.y=-.03;scene.add(plane);
 const posterTexture=await new T.TextureLoader().loadAsync('/assets/mere-county-atlas.png'),posterMaterial=createDiscoveryArt(posterTexture);
 const clue=world.authored().clues().find(c=>c.siteId==='keeper_pier'&&c.kind==='billboard');
 window.capture=(kind,back=false)=>{
  content.clear();
  if(kind==='billboard'){const b=world.authoredRenderer.buildBillboard(clue);b.position.set(0,0,0);b.rotation.set(0,0,0);content.add(b);camera.position.set(back?4:-4,10,back?56:-56);camera.lookAt(0,12,0);}
  if(kind==='map'){const c=world.authored().clues().find(c=>c.siteId==='keeper_pier'&&c.kind==='map'),ox=Math.round(c.x/64)*64,oz=Math.round(c.z/64)*64,g=new T.Group();g.userData.ownedGeometries=[];wayfinding.populate(g,ox,oz);const x=c.x+c.side*5.2-ox,z=c.z-5-oz,y=world.groundHeightAt(c.x+c.side*5.2,c.z-5);g.position.set(-x,-y,-z);content.add(g);camera.position.set(back?-1:1,2.5,back?-7:7);camera.lookAt(0,2.4,0);}
  if(kind==='poster'){const g=posterGeometry(3.2,1.6,1);for(const reverse of [false,true]){const face=new T.Mesh(g,posterMaterial);face.rotation.y=reverse?Math.PI:0;face.position.set(0,1.8,reverse?-.02:.02);content.add(face);}camera.position.set(0,1.8,back?-5:5);camera.lookAt(0,1.8,0);}
  if(kind==='strange'){for(let i=0;i<8;i++){world.roadSigns=()=>({near:()=>[{x:0,y:0,z:0,index:i}]});const g=new T.Group();signRenderer.populate(g,0,0);g.position.set((i%4-1.5)*3.1,0,Math.floor(i/4)*5);content.add(g);}camera.position.set(back?0:0,back?6:7,back?-15:21);camera.lookAt(0,2.2,2.5);}
  renderer.render(scene,camera);
  if(kind==='map')return content.children[0].children.find(c=>c.geometry?.parameters?.width===3.4).material.map.image.toDataURL();
  return null;
 };
});
for(const kind of ['billboard','map','strange','poster'])for(const back of [false,true]){const canvas=await page.evaluate(([kind,back])=>capture(kind,back),[kind,back]);await page.screenshot({path:`artifacts/signs/mesh-${kind}-${back?'back':'front'}.png`,timeout:120000});if(canvas)fs.writeFileSync('artifacts/signs/map-print.png',Buffer.from(canvas.split(',')[1],'base64'));console.log('captured '+kind+' '+back);}
console.log(JSON.stringify({errors}));assert.equal(errors.length,0);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
