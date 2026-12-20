// Exercise the actual Three WebGPU render callback and depth query in
// an isolated profile. Test geometry only. The driving scene stays untouched.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld} from '../tools/narrative/bench-v3-page.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const host=await openMapHost();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    ...(existsSync('/usr/lib/chromium/vk_swiftshader_icd.json')?{
      env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'}}:{}),
    args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan',
      '--use-angle=vulkan','--use-vulkan=swiftshader','--disable-gpu-watchdog']});
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,256));});
  await page.goto(host.url);
  const draws=await page.evaluate(async()=>{
    const {createPresentation}=await import('/src/narrative/presentation.js');
    const T=await import('/node_modules/three/build/three.webgpu.js');
    const renderer=new T.WebGPURenderer();
    renderer.setSize(96,64);
    await renderer.init();
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1.5,.1,20);
    const mirror=camera.clone();
    const plane=new T.PlaneGeometry(1,1);
    const target=new T.Mesh(plane,new T.MeshBasicMaterial({transparent:true,opacity:.6,depthWrite:false}));
    const wall=new T.Mesh(plane,new T.MeshBasicMaterial());
    wall.position.z=-1;
    target.position.z=-3;
    scene.add(target,wall);
    const sensor=createPresentation(camera);
    const original=target.onAfterRender,query=target.occlusionTest,events=[];
    async function sample(view){
      for(let i=0;i<36&&!events.length;i++){
        sensor.observe(target,'sawPool',.04,name=>events.push(name));
        renderer.render(scene,view);
        // Only the test drains the GPU queue. The game never waits on it.
        await renderer.backend.device.queue.onSubmittedWorkDone();
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      // Dropped samples cannot survive a camera or focus change.
      sensor.interrupt();
      return events.length;
    }
    const obscured=await sample(camera);
    wall.visible=false;
    const mirrorOnly=await sample(mirror);
    target.position.x=20;
    const outsideView=await sample(camera);
    target.position.x=0;
    const visible=await sample(camera);
    const restored=target.occlusionTest===query&&target.onAfterRender===original;
    const webgpu=renderer.backend.isWebGPUBackend;
    target.material.dispose();wall.material.dispose();plane.dispose();renderer.dispose();
    return {webgpu,obscured,mirrorOnly,outsideView,visible,restored};
  });
  console.log('Visibility',draws);
  assert.deepEqual(draws,{webgpu:true,obscured:0,mirrorOnly:0,outsideView:0,visible:1,restored:true});
  await page.reload();
  await page.evaluate(loadMapWorld,true);
  const journal=await page.evaluate(async()=>{
    const {createDiscoveryJournal}=await import('/src/discovery-journal.js');
    const {sitePoint}=await import('/src/authored-sites.js');
    const {world}=window.mapWorld;
    const key='everwild-night-survey-v1', original=JSON.stringify({old:{ids:['orchard_screen']}});
    const pauseMenu=document.createElement('section');
    localStorage.setItem(key,original);
    const open=qa=>createDiscoveryJournal({world,seed:world.seed,pauseMenu,qa});
    let j=open(true);
    const initial=j.state.found;
    const site=world.authored().plan('blue_hour_lido'),v=site.arrivalVolumes?.[0]||site.forecourt;
    j.update(.6,sitePoint(site,v.x,v.z));
    j.dispose();
    j=open(true);
    const qa=j.state.found;
    j.dispose();
    j=open(false);
    const active=j.state.found;
    j.dispose();
    return {initial,qa,active,unchanged:localStorage.getItem(key)===original};
  });
  console.log('Survey',journal);
  assert.deepEqual(journal,{initial:[],qa:['blue_hour_lido'],active:['orchard_screen'],unchanged:true});
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  await host.close();
}
