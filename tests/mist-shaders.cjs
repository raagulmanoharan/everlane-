const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__mist-probe',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {installHeightFog,updateHeightFog,setSurfaceFogEnabled,setFogGroundHeight} from '/src/atmosphere.js';
   // Resolve Vite's exact Three module: a second unbundled copy would silently
   // test the stock fog chunks rather than the application's patched chunks.
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());
   const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   installHeightFog();setFogGroundHeight(70);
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
   // Mountain layers at the same apparent slope must retain material contrast
   // and acquire more haze with depth, not collapse into one grey silhouette.
   const ridges=[900,2200,5500,12000].map(d=>({distance:d,rgb:sample(d,70+d*.22)}));
   const horizontal=[69.99,70,70.01].map(h=>sample(300,h));
   const translated=[0,1,2,3,4].map(x=>sample(1000,70,0,500+x));
   const motion=[0,30,60,90,120].map(time=>{updateHeightFog(time);return sample(300);});
   // A six-second parked view must reveal spatial drift, not just a barely
   // measurable change over two minutes or a uniform whole-scene pulse.
   const wispSamples=[-90,-60,-30,0,30,60,90].map(x=>{
    const values=[0,1/60,6,12].map(t=>{updateHeightFog(13320+t);return sample(90,70,0,x)[2];});
    return {x,values};
   });
   updateHeightFog(60);const motionVariants=materials.map((_,i)=>sample(190,70,i));
   updateHeightFog(0);const persistent=sample(300);materials[0].defines={};materials[0].needsUpdate=true;const streamed=sample(300);
   // Compare actual BatchedMesh transforms and the native/custom material paths.
   updateHeightFog(0);materials[0].defines={PERSISTENT_SCENERY:1};materials[0].needsUpdate=true;
   const batchGeometry=new THREE.PlaneGeometry(8,8),batch=new THREE.BatchedMesh(1,4,6,materials[0]);
   batch.frustumCulled=false;batch.perObjectFrustumCulled=false;
   const geometryId=batch.addGeometry(batchGeometry),instanceId=batch.addInstance(geometryId);
   batch.setMatrixAt(instanceId,new THREE.Matrix4().makeTranslation(0,70,-190));scene.add(batch);mesh.visible=false;
   camera.position.set(0,70,0);camera.lookAt(0,70,-190);renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,32,32,pixels);
   const batchedRGB=[0,0,0];for(let i=0;i<pixels.length;i+=4)for(let j=0;j<3;j++)batchedRGB[j]+=pixels[i+j]/1024;
   batch.visible=false;mesh.visible=true;const batchControl=sample(190,70,0);
   const posePosition=new THREE.Vector3(430,58,-790);camera.position.set(400,44,-600);camera.lookAt(posePosition);
   mesh.position.copy(posePosition);mesh.quaternion.copy(camera.quaternion);batch.setMatrixAt(instanceId,new THREE.Matrix4().compose(posePosition,camera.quaternion,new THREE.Vector3(1,1,1)));
   const readPose=()=>{renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,32,32,pixels);const rgb=[0,0,0];for(let i=0;i<pixels.length;i+=4)for(let c=0;c<3;c++)rgb[c]+=pixels[i+c]/1024;return rgb;};
   mesh.visible=false;batch.visible=true;const posedBatchedRGB=readPose();mesh.visible=true;batch.visible=false;const poseControl=readPose();
   // Ground-hugging mist must cover terrain and plant bases consistently,
   // fade above the roots, and leave the immediate driving space untouched.
   mesh.geometry=new THREE.PlaneGeometry(8,8);mesh.geometry.rotateX(-Math.PI/2);mesh.position.set(0,70,0);mesh.quaternion.identity();
   camera.left=camera.bottom=-.05;camera.right=camera.top=.05;camera.updateProjectionMatrix();camera.position.set(0,74,100);camera.lookAt(0,70,0);
   mesh.material=materials[0];materials[0].defines={PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};materials[0].needsUpdate=true;
   setSurfaceFogEnabled(false);const groundWithout=readPose();setSurfaceFogEnabled(true);const groundWith=readPose();
   materials[0].defines={PERSISTENT_SCENERY:1,SURFACE_FOG_PLANT:1};materials[0].needsUpdate=true;const rootWith=readPose();
   materials[2].vertexShader=materials[2].vertexShader.replace('void main(){','attribute vec3 treeRoot;void main(){');materials[2].defines={PERSISTENT_SCENERY:1,SURFACE_FOG_CARD:1};materials[2].needsUpdate=true;
   mesh.geometry.setAttribute('treeRoot',new THREE.Float32BufferAttribute(Array.from({length:4},()=>[0,70,0]).flat(),3));mesh.material=materials[2];const rootCard=readPose();mesh.material=materials[0];
   batch.setGeometryAt(geometryId,mesh.geometry);batch.setMatrixAt(instanceId,new THREE.Matrix4().makeTranslation(0,70,0));batch.material=materials[0];mesh.visible=false;batch.visible=true;const rootBatch=readPose();batch.visible=false;mesh.visible=true;
   mesh.geometry.translate(0,10,0);camera.position.y=84;camera.lookAt(0,80,0);setSurfaceFogEnabled(false);const crownWithout=readPose();setSurfaceFogEnabled(true);const crownWith=readPose();
   mesh.geometry.translate(0,-10,0);camera.position.set(0,74,4);camera.lookAt(0,70,0);setSurfaceFogEnabled(false);const nearWithout=readPose();setSurfaceFogEnabled(true);const nearWith=readPose();
   // A rock face crossing eye height must not acquire a bright fog stripe.
   // This catches destination elevation being reused as the viewer's ground.
   mesh.geometry=new THREE.PlaneGeometry(8,8);materials[0].defines={PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};materials[0].needsUpdate=true;
   const slopeProfile=[50,60,68,72,74,76,80,88,98].map(height=>{
    camera.position.set(0,74,100);mesh.position.set(0,height,0);camera.lookAt(mesh.position);mesh.quaternion.copy(camera.quaternion);
    setSurfaceFogEnabled(false);const clear=readPose();setSurfaceFogEnabled(true);const mist=readPose();
    return {height,clear,mist,added:mist[2]-clear[2]};
   });
   window.result={slopeProfile,surface:{groundWithout,groundWith,rootWith,rootBatch,rootCard,crownWithout,crownWith,nearWithout,nearWith},posedBatchedRGB,poseControl,batchedRGB,batchControl,profile,variants,heights,ridges,horizontal,translated,motion,wispSamples,motionVariants,persistent,streamed,gl:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  </script>`}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5403')+'/__mist-probe');await page.waitForFunction(()=>window.result,null,{timeout:120000});const r=await page.evaluate(()=>window.result);
  fs.writeFileSync('artifacts/mist-shaders.json',JSON.stringify({passed:false,errors,...r},null,2));
  for(let c=0;c<3;c++)assert(Math.abs(r.posedBatchedRGB[c]-r.poseControl[c])<=1,'fog must match after camera translation, pitch and a batched world transform');
  for(let c=0;c<3;c++)assert(Math.abs(r.batchedRGB[c]-r.batchControl[c])<=1,'batched trees must fog at their transformed world position');
  const surface=r.surface;assert(surface.groundWith[2]>surface.groundWithout[2]+3,'surface mist must hide ground detail');
  const slope=r.slopeProfile,eye=slope.find(p=>p.height===74);
  assert(eye.added<=Math.max(slope[0].added,slope.at(-1).added)+1,'crossing camera height must not create a bright horizontal mist shelf on slopes');
  for(let i=1;i<slope.length;i++)assert(Math.abs(slope[i].added-slope[i-1].added)<=1,'surface mist must blend gradually across a rock face');
  for(let c=0;c<3;c++){assert(Math.abs(surface.groundWith[c]-surface.rootWith[c])<=1,'ground and native roots share the surface layer');assert(Math.abs(surface.rootBatch[c]-surface.rootWith[c])<=1,'batched roots share the surface layer');assert(Math.abs(surface.rootCard[c]-surface.rootWith[c])<=1,'distant tree cards share the surface layer');assert(Math.abs(surface.nearWith[c]-surface.nearWithout[c])<=1,'keep the immediate driving space clear');}
  assert(surface.crownWith[2]-surface.crownWithout[2]<(surface.groundWith[2]-surface.groundWithout[2])*.35,'mist must fade above the tree bases');
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(r.gl,0);assert(r.programs.every(Boolean));
  assert(r.profile[0].rgb[2]<=1,'near driving space must not acquire a pale fog veil');
  const fogLimit=r.profile.at(-1).rgb[2];
  const midFog=r.profile.find(p=>p.distance===250).rgb[2];
  assert(midFog>fogLimit*.60&&midFog<fogLimit*.82,'the detail boundary must stay misty without saturating into an opaque wall');
  for(let i=1;i<r.ridges.length;i++)assert(r.ridges[i].rgb[2]>r.ridges[i-1].rgb[2]+1,'successive ridges must acquire distinct, gradual aerial haze');
  assert(r.ridges[0].rgb[2]<fogLimit*.65,'near ridges must retain dark material silhouettes');
  assert(r.ridges.at(-1).rgb[2]<fogLimit*.90,'far mountains must retain contrast instead of becoming a solid fog blob');
  assert(r.profile.find(p=>p.distance===50).rgb[2]<fogLimit*.25,'nearby driving detail must retain contrast');
  for(let i=0;i<r.profile.length;i++){
   const p=r.profile[i];assert(p.rgb[2]>=p.rgb[1]&&p.rgb[1]>=p.rgb[0],'Fog must be neutral/cool, never green');
   if(i){const prev=r.profile[i-1];assert(p.rgb[2]>=prev.rgb[2],'Extinction must increase smoothly with distance');if(p.distance-prev.distance===1)assert(Math.abs(p.rgb[2]-prev.rgb[2])<=1,'No former LOD/fog threshold may form a step');}
  }
  for(const v of r.variants)for(let c=0;c<3;c++)assert(Math.abs(v[c]-r.variants[0][c])<=1,'Standard and custom tree/terrain shader paths must agree');
  assert(new Set(r.motion.map(v=>v[2])).size>1,'Stationary mist must drift over time');
  const wispChanges=r.wispSamples.map(p=>p.values[2]-p.values[0]);
  assert(Math.max(...wispChanges)>1&&Math.min(...wispChanges)<-1,'Local mist banks must visibly arrive and leave in six seconds, not pulse together');
  for(const p of r.wispSamples)assert(Math.abs(p.values[1]-p.values[0])<=1,'Wind advection must remain smooth between animation frames');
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
