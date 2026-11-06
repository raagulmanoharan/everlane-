const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function nativeChecks(page,output){
 const report={kind:'Native UI interaction in actual game; external HTTPS deliberately offline',backend:await page.evaluate(()=>__everwild.rendererInfo?.().backend||'WebGL2'),softwareAdapter:true,checks:[],passed:false};
 const save=()=>fs.writeFileSync(path.join(output,'native-ui.json'),JSON.stringify(report,null,2));
 const state=()=>page.evaluate(()=>{const s=__everwild.snapshot();return{paused:s.paused,camera:s.camera,look:s.look,radio:s.cockpit.radio,photo:s.photography,journal:s.journal};});
 const check=(name,data)=>{report.checks.push({name,passed:true,...data});save();console.log('NATIVE_UI_CHECK',name);};
 save();
 try{
  console.log('NATIVE_UI_BEGIN');
  if((await state()).paused)await page.locator('[data-menu-action="drive"]').click();
  await page.locator('#game canvas').focus();
  const first=await state();await page.keyboard.press('c');await page.evaluate(()=>__everwild.tick(0));const second=await state();assert.notEqual(second.camera.mode,first.camera.mode);await page.keyboard.press('c');check('native camera switching',{before:first.camera.mode,after:second.camera.mode});
  const canvas=page.locator('#game canvas'),r=await canvas.boundingBox();await page.mouse.move(r.x+r.width*.5,r.y+r.height*.5);await page.mouse.down();await page.mouse.move(r.x+r.width*.6,r.y+r.height*.45,{steps:4});await page.mouse.up();let changed=await state();assert.notDeepEqual(changed.look,second.look);const dragLook=changed.look;await page.mouse.wheel(30,-20);changed=await state();assert.notDeepEqual(changed.look,dragLook);check('existing native drag and trackpad look',{dragLook,wheelLook:changed.look});
  await page.keyboard.press('Escape');assert((await state()).paused);await page.locator('[data-menu-action="field-guide"]').click();await page.locator('.field-guide-host').waitFor({state:'visible'});await page.locator('.county-map > summary').click();await page.locator('.county-map canvas').waitFor({state:'visible'});await page.locator('.county-map canvas').screenshot({path:path.join(output,'native-map.png')});check('Escape pause, notebook and actual map');await page.keyboard.press('Escape');await page.locator('[data-menu-action="drive"]').click();
  await canvas.focus();let radio=(await state()).radio;await page.keyboard.press('m');await page.waitForFunction(value=>__everwild.snapshot().cockpit.radio.enabled!==value,radio.enabled);
  check('native radio power',{before:radio.enabled,after:(await state()).radio.enabled});
  report.externalServices=[{service:'Radio directory and streams',status:'unavailable_by_test_design',reason:'External HTTPS intentionally returns 503; this does not establish live service availability.'}];
  for(const [key,name] of [[']','next'],['[','previous']]){
   const before=(await state()).radio;await page.keyboard.press(key);
   // Failed stations are deliberately skipped. Returning to the original name
   // after next/previous is not a valid assertion with an offline directory.
   await page.waitForFunction(index=>{const r=__everwild.snapshot().cockpit.radio;return r.index!==index||['no-signal','blocked'].includes(r.status);},before.index,{timeout:20000});
   const after=(await state()).radio;
   if(after.index!==before.index)check('native radio '+name,{before:before.station.name,after:after.station.name,status:after.status,streamPlaybackVerified:false});
   else {report.externalServices.push({service:'Radio '+name,status:'not_verified',reason:after.status,input:key});save();}
  }
  radio=(await state()).radio;if(radio.enabled&&!['no-signal','blocked','suspended'].includes(radio.status))await page.keyboard.press('m');
  await page.keyboard.press('p');await page.locator('#photography').waitFor({state:'visible'});assert((await state()).photo.active);await page.evaluate(()=>__everwild.tick(0));await page.locator('.photo-shutter').click();
  await page.waitForFunction(()=>__everwild.snapshot().photography.lastCapture?.saved===true,{},{timeout:600000});const photo=(await state()).photo;assert(photo.lastCapture.width>=1280);check('native full-resolution shutter and local save',{capture:photo.lastCapture});
  await page.locator('.photo-gallery-button').click();await page.locator('.album-print').first().waitFor({state:'visible'});const photoId=await page.locator('.album-print').first().getAttribute('data-photo-id');await page.locator('.album-print').first().click();await page.waitForFunction(()=>document.querySelector('.album-full')?.naturalWidth>0);await page.locator('.photo-gallery').screenshot({path:path.join(output,'native-photo-gallery.png')});
  const read=()=>page.evaluate(async()=>{const {createPhotoLibrary}=await import('/src/photo-library.js'),l=createPhotoLibrary(),photos=await l.list(),bytes=await l.get(photos[0].id);return {photos,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await bytes.arrayBuffer()))).map(v=>v.toString(16).padStart(2,'0')).join(''),discoveries:localStorage.getItem('everwild-night-survey-v1')};});
  const before=await read();await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__everwild?.snapshot);await page.waitForSelector('#loading',{state:'detached'});await page.evaluate(()=>__everwild.stop());const after=await read();assert.deepEqual(after,before);if((await state()).paused)await page.locator('[data-menu-action="drive"]').click();await page.locator('#game canvas').focus();await page.keyboard.press('p');await page.locator('.photo-gallery-button').click();await page.locator(`[data-photo-id="${photoId}"]`).waitFor({state:'visible'});check('reload persistence through actual gallery',{photoId,sha256:after.hash,discoveriesUnchanged:true});
  report.passed=true;save();return report;
 }catch(error){report.failure=error.stack;save();throw error;}
};
