// Bounded WebGL regression: production wet reflection shader against known
// ground/wall geometry. This is a component diagnostic, never gameplay evidence.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const sourceDir='artifacts/fidelity-closeout-2026-11-05/materials';
const label=process.env.MATERIAL_PROBE_LABEL||'r2-component';
if(!/^[\w-]+$/.test(label))throw Error('Unsafe component label');
const out=sourceDir+'/'+label;fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}});page.on('pageerror',e=>{errors.push(e.message);console.error('PROBE PAGE',e.message);});page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error('PROBE CONSOLE',m.text());}});
  await page.route('**/__reflection-before.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(sourceDir+'/wet-reflections-before.js','utf8').replaceAll("'./wet-surface.js'","'/src/wet-surface.js'").replaceAll("'./wet-road-mask.js'","'/src/wet-road-mask.js'").replace("from 'three'","from '/node_modules/three/build/three.module.js'").replace("from 'three/addons/postprocessing/Pass.js'","from '/node_modules/three/examples/jsm/postprocessing/Pass.js'")}));
  await page.route('**/__material-closeout',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0;background:#080b0e}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module">
  import * as THREE from 'three';import {WetReflectionPass} from '/src/wet-reflections.js';import {WetReflectionPass as Before} from '/__reflection-before.js';
  import {gradeShader} from '/src/postprocessing-shaders.js';import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
  const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(800,500);document.body.append(renderer.domElement);renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
  const scene=new THREE.Scene();scene.background=new THREE.Color(.05,.08,.12);const camera=new THREE.PerspectiveCamera(55,1.6,.05,200);camera.position.set(0,3.8,13);camera.lookAt(0,1,-15);camera.updateMatrixWorld();
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(16.2,100),new THREE.MeshBasicMaterial({color:0x20282a}));floor.rotation.x=-Math.PI/2;scene.add(floor);
  const wall=new THREE.Mesh(new THREE.BoxGeometry(12,9,.5),new THREE.MeshBasicMaterial({color:0xcc5522}));wall.position.set(0,4.5,-13);scene.add(wall);
  const rt=new THREE.WebGLRenderTarget(800,500,{type:THREE.HalfFloatType});rt.depthTexture=new THREE.DepthTexture(800,500,THREE.UnsignedIntType);renderer.setRenderTarget(rt);renderer.render(scene,camera);
  const world={roadCenter:()=>0,roadHeight:()=>-.055,roadHalfWidth:()=>8.1};
  // Diagnostic variants force candidate confidence only; the scene, depth,
  // material film, projection and ray intersection logic stay identical.
  const cases=[['before',Before],['after',WetReflectionPass],['uncapped',WetReflectionPass],['first-rejected',WetReflectionPass],['uncapped-first-rejected',WetReflectionPass],['all-rejected',WetReflectionPass]];
  const results={};for(const [name,Type]of cases){const pass=new Type(camera);
   if(name.includes('uncapped'))pass.material.fragmentShader=pass.material.fragmentShader.replace('if(refinedHits>=2)return;','');
   if(name.includes('first-rejected'))pass.material.fragmentShader=pass.material.fragmentShader.replace('if(confidence<.025){','if(refinedHits==1)confidence=0.;if(confidence<.025){');
   if(name==='all-rejected')pass.material.fragmentShader=pass.material.fragmentShader.replace('if(confidence<.025){','confidence=0.;if(confidence<.025){');
   pass.setSource(world);pass.setSize(800,500);pass.update({wetness:1,snowBlend:0},{density:0});pass.render(renderer,null,rt);const bytes=new Uint16Array(pass.target.width*pass.target.height*4);renderer.readRenderTargetPixels(pass.target,0,0,pass.target.width,pass.target.height,bytes);let visible=0,alpha=0,red=0,max=0;for(let i=0;i<bytes.length;i+=4){const a=THREE.DataUtils.fromHalfFloat(bytes[i+3]);alpha+=a;max=Math.max(max,a);if(a>.005){visible++;red+=THREE.DataUtils.fromHalfFloat(bytes[i])>THREE.DataUtils.fromHalfFloat(bytes[i+2])*2?1:0;}}
   results[name]={visible,red,alpha,max,resolution:[pass.target.width,pass.target.height],steps:pass.state.steps};
   const display=new THREE.ShaderMaterial({uniforms:{map:{value:pass.target.texture}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D map;varying vec2 vUv;void main(){vec4 r=texture2D(map,vUv);gl_FragColor=vec4(r.rgb*r.a*4.,1.);}'});const quad=new FullScreenQuad(display);renderer.setRenderTarget(null);quad.render(renderer);results[name].image=renderer.domElement.toDataURL();quad.dispose();display.dispose();pass.dispose();
  }
  // Evaluate the actual grade shader across dark toe and midtones, using a
  // texture ramp. Pure luminance gain must remain neutral and monotonic.
  const ramp=new Float32Array(256*4);for(let i=0;i<256;i++)ramp.set([i/255,i/255,i/255,1],i*4);const tex=new THREE.DataTexture(ramp,256,1,THREE.RGBAFormat,THREE.FloatType);tex.needsUpdate=true;
  const m=new THREE.ShaderMaterial({...gradeShader,uniforms:THREE.UniformsUtils.clone(gradeShader.uniforms)});Object.assign(m.uniforms.tDiffuse,{value:tex});m.uniforms.contrast.value=1.155;m.uniforms.saturation.value=1;m.uniforms.exposure.value=1;m.uniforms.mood.value=0;m.uniforms.warmth.value=0;
  const target=new THREE.WebGLRenderTarget(256,1,{type:THREE.FloatType});const quad=new FullScreenQuad(m);renderer.setRenderTarget(target);quad.render(renderer);const graded=new Float32Array(1024);renderer.readRenderTargetPixels(target,0,0,256,1,graded);let monotonic=true,neutral=true;for(let i=1;i<256;i++){monotonic&&=graded[i*4]>=graded[(i-1)*4];neutral&&=Math.abs(graded[i*4]-graded[i*4+1])<1e-6&&Math.abs(graded[i*4]-graded[i*4+2])<1e-6;}results.grade={monotonic,neutral,black:graded[0],toe:graded[4],middle:graded[32*4],inputMiddle:32/255};results.glError=renderer.getContext().getError();window.result=results;
  </script>`}));
  await page.goto('http://127.0.0.1:5443/__material-closeout');await page.waitForFunction(()=>window.result,null,{timeout:120000});const result=await page.evaluate(()=>window.result);
  for(const [name,value]of Object.entries(result))if(value?.image){fs.writeFileSync(out+'/ssr-component-'+name+'.png',Buffer.from(value.image.split(',')[1],'base64'));delete value.image;}
  fs.writeFileSync(out+'/ssr-component.json',JSON.stringify({kind:'Isolated production-shader diagnostic; not gameplay',errors,...result},null,2));assert.deepEqual(errors,[]);assert.equal(result.glError,0);assert(result.grade.monotonic&&result.grade.neutral);assert(result.grade.middle<result.grade.inputMiddle);assert(result.after.red>result.before.red,'Thin film must retain known-wall contribution');assert(result['first-rejected'].red>0,'Rejecting the first candidate must still permit a valid later wall hit');assert.equal(result['all-rejected'].visible,0,'Rejected intersections must not contribute a reflection');console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
