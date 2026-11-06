// Browser storage/DOM check only. This is not a rendered driving acceptance run.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const {createServer}=await import('vite'),atlas=path.resolve(process.env.COUNTY_ATLAS_ROOT),output=path.resolve(process.env.RELOCATION_OUTPUT||'artifacts/regional-relocation-2026-11-06/checks');
 const server=await createServer({server:{host:'127.0.0.1',port:5419,strictPort:true,hmr:false,watch:null,fs:{allow:[process.cwd(),atlas]}},plugins:[{name:'regional-fixture',enforce:'pre',transform(code,id){if(id.endsWith('/src/county-release.js'))return 'export const COUNTY_ASSET_ROOT='+JSON.stringify('/@fs/'+atlas)+';';},configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url!='/__relocation')return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><section id="pause"></section>');});}}]});
 let browser;
 try{
  await server.listen();browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});const page=await browser.newPage();await page.goto('http://127.0.0.1:5419/__relocation');
  const expected=await page.evaluate(async()=>{
   const {createPhotoLibrary}=await import('/src/photo-library.js');
   const ids=['keeper_pier','north_observatory','last_mile_overlook','reservoir_steps','orchard_screen','departure_court','relay_garden','blue_hour_lido','echo_underpass','winter_conservatory','hollow_grove','sad_hill'];
   const journal=JSON.stringify({'mere-county-v1':{ids,time:1700000000000}});localStorage.setItem('everwild-night-survey-v1',journal);
   const canvas=document.createElement('canvas');canvas.width=48;canvas.height=64;const ctx=canvas.getContext('2d');ctx.fillStyle='#29383d';ctx.fillRect(0,0,48,64);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg'));
   const meta={id:'pre-relocation-photo',createdAt:1700000000000,filename:'historic-photo.jpg',width:48,height:64,thumbnail:canvas.toDataURL('image/jpeg'),seed:'evergreen',position:{x:82.74539621877682,y:40,z:-1944},destination:'keeper_pier'};
   await createPhotoLibrary().save(meta,blob);
   const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('');
   return{journal,ids,photos:await createPhotoLibrary().list(),hash:await digest(blob)};
  });
  async function inspect(){return page.evaluate(async()=>{
   const [{loadCountyAtlas},{World},{createCountyRoute},{createDiscoveryJournal},{createPhotoLibrary}]=await Promise.all([import('/src/county-atlas.js'),import('/src/world.js'),import('/src/county-route.js'),import('/src/discovery-journal.js'),import('/src/photo-library.js')]);
   const county=await loadCountyAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county)});
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text},configurable:true});
   window.journal=createDiscoveryJournal({world,seed:'evergreen',pauseMenu:document.querySelector('#pause'),origin:'https://example.test/?old=1'});
   const library=createPhotoLibrary(),photos=await library.list(),blob=await library.get('pre-relocation-photo'),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('');
   return{found:journal.state.found,photos,hash,storage:localStorage.getItem('everwild-night-survey-v1')};
  });}
  for(let reload=0;reload<2;reload++){
   if(reload)await page.reload();const result=await inspect();assert.deepEqual(result.found,expected.ids);assert.deepEqual(result.photos,expected.photos);assert.equal(result.hash,expected.hash);assert.equal(result.storage,expected.journal);
   assert.equal(await page.locator('.guide-entry').count(),12);await page.locator('.guide-copy').first().click();const directions=await page.evaluate(()=>copied);assert(directions.includes('Greywater Coast'));assert(directions.includes('destination=keeper_pier'));assert(!directions.includes('old=1'));
  }
  fs.mkdirSync(output,{recursive:true});const report={passed:true,kind:'Browser DOM and actual photo-library fixture; no private player data or rendered-world claim',discoveries:12,reloads:2,photoSha256:expected.hash,historicalPhotoMetadataUnchanged:true,updatedSharedDirections:true};fs.writeFileSync(path.join(output,'persistence.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
