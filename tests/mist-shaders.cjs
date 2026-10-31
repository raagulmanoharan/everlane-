const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__mist-probe',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {installHeightFog,updateHeightFog} from '/src/atmosphere.js';
   // Resolve Vite's exact Three module: a second unbundled copy would silently
   // test the stock fog chunks rather than the application's patched chunks.
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());
   const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   installHeightFog();
   const renderer=new THREE.WebGLRenderer(),scene=new THREE.Scene();renderer.setSize(32,32);
   scene.fog=new THREE.FogExp2(0x647181,.011);scene.background=new THREE.Color(0);
   const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,48000),target=new THREE.WebGLRenderTarget(32,32);
   const materials=[new THREE.MeshBasicMaterial({color:0}),new THREE.MeshStandardMaterial({color:0,defines:{PERSISTENT_SCENERY:1}}),new THREE.ShaderMaterial({fog:true,defines:{PERSISTENT_SCENERY:1},uniforms:THREE.UniformsUtils.clone(THREE.UniformsLib.fog),vertexShader:
   '#include <fog_pars_vertex>\\nvoid main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\\n#include <fog_vertex>\\n}',fragmentShader:
   '#include <fog_pars_fragment>\\nvoid main(){gl_FragColor=vec4(0.,0.,0.,1.);\\n#include <fog_fragment>\\n}'})];
   for(const material of materials)material.defines={...material.defines,PERSISTENT_SCENERY:1};
   const mesh=new THREE.Mesh(new THREE.PlaneGeometry(8,8),materials[0]);scene.add(mesh);
   const pixels=new Uint8Array(32*32*4);
   function sample(distance,height=70,index=0,origin=0){
    mesh.material=materials[index];camera.position.set(origin,70,0);mesh.position.set(origin,height,-distance);camera.lookAt(mesh.position);mesh.quaternion.copy(camera.quaternion);
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,32,32,pixels);
    const rgb=[0,0,0];for(let i=0;i<pixels.length;i+=4)for(let j=0;j<3;j++)rgb[j]+=pixels[i+j]/1024;return rgb;
   }
   const distances=[10,50,100,139,140,141,189,190,191,219,220,221,249,250,251,300,500,1000,3000,10000];
   const profile=distances.map(d=>({distance:d,rgb:sample(d)}));
   const variants=materials.map((_,i)=>sample(190,70,i));
   const heights=[70,120,220,500,1200].map(h=>({height:h,rgb:sample(2200,h)}));
   const horizontal=[69.99,70,70.01].map(h=>sample(300,h));
   const translated=[0,1,2,3,4].map(x=>sample(1000,70,0,500+x));
   const motion=[0,30,60,90,120].map(time=>{updateHeightFog(time);return sample(300);});
   updateHeightFog(60);const motionVariants=materials.map((_,i)=>sample(190,70,i));
   updateHeightFog(0);const persistent=sample(300);materials[0].defines={};materials[0].needsUpdate=true;const streamed=sample(300);
   window.result={profile,variants,heights,horizontal,translated,motion,motionVariants,persistent,streamed,gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  </script>`}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5403')+'/__mist-probe');await page.waitForFunction(()=>window.result,null,{timeout:120000});const r=await page.evaluate(()=>window.result);
  fs.writeFileSync('artifacts/mist-shaders.json',JSON.stringify({passed:false,errors,...r},null,2));
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(r.gl,0);assert(r.programs.every(Boolean));
  for(let i=0;i<r.profile.length;i++){
   const p=r.profile[i];assert(p.rgb[2]>=p.rgb[1]&&p.rgb[1]>=p.rgb[0],'Fog must be neutral/cool, never green');
   if(i){const prev=r.profile[i-1];assert(p.rgb[2]>=prev.rgb[2],'Extinction must increase smoothly with distance');if(p.distance-prev.distance===1)assert(Math.abs(p.rgb[2]-prev.rgb[2])<=1,'No former LOD/fog threshold may form a step');}
  }
  for(const v of r.variants)for(let c=0;c<3;c++)assert(Math.abs(v[c]-r.variants[0][c])<=1,'Standard and custom tree/terrain shader paths must agree');
  assert(new Set(r.motion.map(v=>v[2])).size>1,'Stationary mist must drift over time');
  for(let i=1;i<r.motion.length;i++)assert(Math.abs(r.motion[i][2]-r.motion[i-1][2])<5,'Mist motion must be subtle rather than flashing');
  for(const v of r.motionVariants)for(let c=0;c<3;c++)assert(Math.abs(v[c]-r.motionVariants[0][c])<=1,'Cloned standard and custom uniforms must share the same moving air');
  // The dense low valley can saturate the 8-bit target; raised ridges must
  // darken monotonically and preserve a material amount of contrast overall.
  for(let i=1;i<r.heights.length;i++)assert(r.heights[i].rgb[2]<=r.heights[i-1].rgb[2],'Higher ridges retain more contrast than valleys');
  assert(r.heights.at(-1).rgb[2]<r.heights[0].rgb[2]*.7,'Upper ridges must remain visible above the valley mist');
  for(const v of r.horizontal)assert(Math.abs(v[2]-r.horizontal[1][2])<=1,'Horizontal sightline integral must be stable');
  for(let i=1;i<r.translated.length;i++)assert(Math.abs(r.translated[i][2]-r.translated[i-1][2])<=1,'World-space fog banks must not form moving edges');
  assert(r.persistent[2]>0&&r.streamed.every(v=>v===0),'Streamed props dissolve into the background without brightening it');
  fs.writeFileSync('artifacts/mist-shaders.json',JSON.stringify({passed:true,errors,...r},null,2));console.log('PASS: neutral fog, continuous rolloff, matched shader paths, height layering and independent streaming coverage.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
