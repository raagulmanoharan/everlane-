// Exercise the actual glTF loader and image decoder, including the phone
// URLs. This checks asset lifetimes, not iOS memory pressure or GPU timing.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');

async function check(){
  const {createServer}=await import('vite');
  const app=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
  await app.listen();
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const ids=fs.readdirSync('public/assets/narrative/people').filter(f=>f.endsWith('.glb')).sort().map(f=>f.slice(0,-4));
  const report={passes:[],errors:[]};
  try{
    const page=await browser.newPage();
    page.on('pageerror',e=>report.errors.push(e.message));
    await page.route('**/actor.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Resident passenger</title>'}));
    await page.goto('http://127.0.0.1:'+app.httpServer.address().port+'/actor.html');
    for(const mobile of [false,true,true]){
      const result=await page.evaluate(async({mobile,ids})=>{
        const {loadCharacter}=await import('/src/narrative/character.js');
        const records=[];
        for(const id of ids){
          const actor=await loadCharacter(id,undefined,mobile);
          const images=new Set(),resources=new Set();
          actor.man.traverse(mesh=>{
            if(!mesh.isMesh)return;
            resources.add(mesh.geometry);
            for(const m of [mesh.material].flat()){
              resources.add(m);
              for(const map of Object.values(m))if(map?.isTexture){
                resources.add(map);
                images.add(map.image);
              }
            }
          });
          const pixels=[...images].reduce((sum,i)=>sum+i.width*i.height,0);
          const pending=new Set(resources);
          let duplicates=0;
          for(const r of resources)r.addEventListener('dispose',()=>{if(!pending.delete(r))duplicates++;});
          actor.dispose();
          actor.dispose();
          const open=[...images].filter(i=>i.width||i.height).length;
          records.push({id,images:images.size,pixels,open,resources:resources.size,pending:pending.size,duplicates});
        }
        return records;
      },{mobile,ids});
      report.passes.push({mobile,result});
      for(const row of result){
        assert(row.resources>0&&row.pixels>0);
        assert.equal(row.pending+row.open+row.duplicates,0,row.id);
        if(mobile)assert(row.pixels<=1024*1024,row.id);
      }
    }
    assert.deepEqual(report.passes[1],report.passes[2]);
    assert.deepEqual(report.errors,[]);
    report.passed=true;
    console.log('Passenger cycles',ids.length*report.passes.length);
  }finally{
    fs.mkdirSync('artifacts/phone-passengers',{recursive:true});
    fs.writeFileSync('artifacts/phone-passengers/run.json',JSON.stringify(report,null,2)+'\n');
    await browser.close();
    await app.close();
  }
}
check().catch(e=>{console.error(e);process.exitCode=1;});
