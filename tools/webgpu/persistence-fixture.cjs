// Existing-save compatibility in an isolated browser profile. This uses the
// actual baseline storage/film code and a retained gameplay JPEG, not private
// player data. The host capture tool supplies the actual native game page.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
module.exports=function persistenceFixture({root,baseline,output}){
 const sources=['photo-library.js','instant-film.js','game-ui.js','ui-icons.js'];
 const before=execFileSync('git',['rev-parse','HEAD'],{cwd:baseline,encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
 assert.equal(before,'a341afaaceb6fed6ad8f4db5d96efed99eee59a3','Use the recoverable WebGL baseline, not another candidate');
 const source=new Map(sources.map(name=>[name,fs.readFileSync(path.join(baseline,'src',name))]));
 const frame=fs.readFileSync(path.join(root,'docs/plans/webgpu-port/evidence/review-02/keeper-view-day-webgl.jpg'));
 const report={kind:'Synthetic existing-save fixture created by frozen WebGL storage/film code; native full-game UI reload and baseline API rollback',baselineCommit:before,privatePlayerData:false,baselineFrameSha256:hash(frame),sourceHashes:Object.fromEntries([...source].map(([name,bytes])=>[name,{baseline:hash(bytes),candidate:hash(fs.readFileSync(path.join(root,'src',name)))}])),checks:[],passed:false};
 const save=()=>fs.writeFileSync(path.join(output,'persistence-fixture.json'),JSON.stringify(report,null,2));
 let expected;
 const read=async(page,prefix='/src/')=>page.evaluate(async prefix=>{
  const {createPhotoLibrary}=await import(prefix+'photo-library.js'),library=createPhotoLibrary(),photos=await library.list();
  const prints=[];for(const p of photos){const blob=await library.get(p.id);prints.push({id:p.id,size:blob.size,type:blob.type,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(v=>v.toString(16).padStart(2,'0')).join('')});}
  const {readUISettings}=await import(prefix+'game-ui.js');
  return{photos,prints,discoveries:localStorage.getItem('everwild-night-survey-v1'),preferences:localStorage.getItem('everwild.interface.v1'),settings:readUISettings()};
 },prefix);
 const check=(name,data={})=>{report.checks.push({name,passed:true,...data});save();console.log('PERSISTENCE_CHECK',name);};
 return{
  plugin:{name:'baseline-save-fixture',configureServer(server){server.middlewares.use((req,res,next)=>{
   const name=req.url?.split('?')[0]?.replace('/__legacy-save/','');if(!req.url?.startsWith('/__legacy-save/'))return next();
   if(name==='index.html'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>Isolated save compatibility fixture</title>');}
   if(name==='frame.jpg'){res.setHeader('Content-Type','image/jpeg');return res.end(frame);}
   if(source.has(name)){res.setHeader('Content-Type','text/javascript');return res.end(source.get(name));}next();
  });}},
  async seed(page,origin){
   save();await page.goto(origin+'/__legacy-save/index.html');
   await page.evaluate(async()=>{
    const {createPhotoLibrary}=await import('/__legacy-save/photo-library.js'),{developInstantFilm}=await import('/__legacy-save/instant-film.js'),{COUNTY}=await import('/src/county-config.js');
    const l=createPhotoLibrary();if((await l.list()).length)throw Error('Fixture requires a fresh browser profile; no existing album may be replaced');
    const frame=await(await fetch('/__legacy-save/frame.jpg')).blob(),print=await developInstantFilm(frame,{createdAt:1700000000000,seed:71});
    for(let i=0;i<2;i++)await l.save({id:'webgl-legacy-fixture-'+i,createdAt:1700000000000+i,filename:'legacy-fixture-'+i+'.jpg',width:print.width,height:print.height,thumbnail:print.thumbnail,focalLength:42,fStop:5.6,focusDistance:50,seed:'evergreen'},print.blob);
    localStorage.setItem('everwild-night-survey-v1',JSON.stringify({[COUNTY.id]:{ids:['keeper_pier','north_observatory'],time:1700000000000}}));
    localStorage.setItem('everwild.interface.v1',JSON.stringify({sensitivity:1.2,sound:23,radio:17,minimal:false,motion:true}));
   });
   expected=await read(page,'/__legacy-save/');
   report.fixture={ids:expected.photos.map(p=>p.id),prints:expected.prints,settings:expected.settings,discoveryIds:['keeper_pier','north_observatory']};
   check('Baseline API creates valid JPEG prints and nonempty notebook/settings');
  },
  async verify(page,gameUrl){
   try{
    assert.deepEqual(await read(page),expected);check('Native API reads unchanged baseline records and exact JPEG bytes');
    const found=await page.evaluate(()=>__everwild.snapshot().journal.found);assert.deepEqual([...found].sort(),['keeper_pier','north_observatory'].sort());
    if(!(await page.evaluate(()=>__everwild.snapshot().paused)))await page.keyboard.press('Escape');
    await page.locator('[data-menu-action="field-guide"]').click();await page.locator('.field-guide-host').waitFor({state:'visible'});
    const names=await page.locator('.guide-entry-name').allTextContents();assert.equal(names.length,2);check('Native notebook displays both preserved discoveries',{names});
    await page.keyboard.press('Escape');await page.locator('[data-menu-action="settings"]').click();
    assert.equal(await page.locator('[data-setting="sound"]').inputValue(),'23');assert.equal(await page.locator('[data-setting="radio"]').inputValue(),'17');assert.equal(await page.locator('[data-setting="sensitivity"]').inputValue(),'1.2');assert(await page.locator('[data-setting="motion"]').isChecked());check('Native settings UI retains saved values');
    await page.keyboard.press('Escape');await page.locator('[data-menu-action="drive"]').click();await page.locator('#game canvas').focus();await page.keyboard.press('p');await page.locator('.photo-gallery-button').click();
    await page.locator('[data-photo-id="webgl-legacy-fixture-0"]').click();await page.waitForFunction(()=>document.querySelector('.album-full')?.naturalWidth>0);
    const displayed=await page.locator('.album-full').evaluate(e=>({width:e.naturalWidth,height:e.naturalHeight}));assert.equal(displayed.width,expected.photos[0].width);assert.equal(displayed.height,expected.photos[0].height);
    await page.locator('.photo-gallery').screenshot({path:path.join(output,'legacy-photo-native-gallery.png')});check('Actual native gallery opens the old print',{...displayed});
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__everwild?.snapshot);await page.waitForSelector('#loading',{state:'detached'});await page.evaluate(()=>__everwild.stop());
    assert.deepEqual(await read(page),expected);assert.deepEqual((await page.evaluate(()=>__everwild.snapshot().journal.found)).sort(),['keeper_pier','north_observatory'].sort());check('Native game restart retains photos, notebook and settings');
    await page.goto(new URL('/__legacy-save/index.html',gameUrl).href);assert.deepEqual(await read(page,'/__legacy-save/'),expected);check('Frozen baseline API reads unchanged saves after native restart');
    report.passed=true;save();return report;
   }catch(error){report.failure=error.stack;save();throw error;}
  }
 };
};
