const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const http=require('http'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const server=http.createServer((req,res)=>{const file={'/photo-library.js':'src/photo-library.js','/instant-film.js':'src/instant-film.js'}[req.url];res.setHeader('Content-Type',file?'text/javascript':'text/html');res.end(file?fs.readFileSync(file):'<!doctype html><title>Photo storage test</title>');});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const page=await browser.newPage();
 try{
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const first=await page.evaluate(async()=>{
   const {createPhotoLibrary,PHOTO_INDEX_KEY}=await import('/photo-library.js');const lib=createPhotoLibrary();
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=384;const c=canvas.getContext('2d');c.fillStyle='#284052';c.fillRect(0,0,512,384);
   const raw=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.97));const {developInstantFilm}=await import('/instant-film.js');const print=await developInstantFilm(raw,{createdAt:1700000000000,seed:123});
   const record={id:'one',createdAt:1700000000000,filename:'one.jpg',width:print.width,height:print.height,thumbnail:print.thumbnail};await lib.save(record,print.blob);
   let duplicate=false;try{await lib.save({...record,createdAt:999},new Blob(['bad']));}catch{duplicate=true;}
   const intact=await lib.get('one'),list=await lib.list();
   // A full localStorage must not prevent saving a full-resolution JPEG.
   const noCache=createPhotoLibrary({storage:()=>({setItem(){throw new DOMException('Full','QuotaExceededError');}})});
   await noCache.save({...record,id:'two',createdAt:1700000000001},new Blob([new Uint8Array(6*1024*1024)],{type:'image/jpeg'}));
   localStorage.setItem(PHOTO_INDEX_KEY,'corrupted index');
   const image=await createImageBitmap(print.blob);const inspect=document.createElement('canvas');inspect.width=image.width;inspect.height=image.height;const ctx=inspect.getContext('2d');ctx.drawImage(image,0,0);const paper=Array.from(ctx.getImageData(4,4,1,1).data),center=Array.from(ctx.getImageData(100,100,1,1).data);image.close();
   return{duplicate,bytes:intact.size,expected:print.blob.size,unchangedDate:list[0].createdAt,width:print.width,height:print.height,paper,center};
  });
  assert(first.duplicate);assert.equal(first.bytes,first.expected);assert.equal(first.unchangedDate,1700000000000);assert.equal(first.width,558);assert.equal(first.height,468);assert(first.paper[0]>225&&first.paper[2]<225);assert.notDeepEqual(first.center.slice(0,3),[40,64,82]);
  await page.reload();
  const reloaded=await page.evaluate(async()=>{const {createPhotoLibrary,PHOTO_INDEX_KEY}=await import('/photo-library.js');const lib=createPhotoLibrary(),list=await lib.list(),large=await lib.get('two');const cache=JSON.parse(localStorage.getItem(PHOTO_INDEX_KEY));await lib.remove('one');const removed=await lib.get('one');let blocked=false;try{await createPhotoLibrary({indexedDB:null}).save(list[0],large);}catch{blocked=true;}return{count:list.length,order:list.map(p=>p.id),large:large.size,cacheCount:cache.photos.length,remaining:(await lib.list()).map(p=>p.id),removed,blocked};});
  assert.equal(reloaded.count,2);assert.deepEqual(reloaded.order,['two','one']);assert.equal(reloaded.large,6*1024*1024);assert.equal(reloaded.cacheCount,2);assert.deepEqual(reloaded.remaining,['two']);assert.equal(reloaded.removed,null);assert(reloaded.blocked);
  fs.writeFileSync('artifacts/photo-storage-review.json',JSON.stringify({passed:true,first,reloaded},null,2));console.log('Photo storage passed: reload, original bytes, 6 MB print, full/corrupt localStorage, atomic duplicate rollback, deletion, unavailable storage, baked film border and colour.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
