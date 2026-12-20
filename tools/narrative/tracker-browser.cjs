const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const pageHTML=fs.readFileSync("docs/elsewhere-narrative/progress/Elsewhere-Chapters.html","utf8");
const {rows,cues:quotes,sections,chapters}=JSON.parse(pageHTML.match(/const \{rows,cues,sections,chapters\}=(.+);/)[1]);
const base=Object.fromEntries(rows.map(r=>[r.id,r]));
const count=(fn)=>rows.filter(fn).length;
const open=r=>r.state!=='Closed';
(async()=>{
 const browser=await chromium.launch({executablePath:"/usr/bin/chromium",headless:true,args:['--disable-gpu','--disable-dev-shm-usage','--disable-breakpad','--disable-crash-reporter']});
 try{
 for(const width of [1360,390,768]){
  let error=[];
  const page=await browser.newPage({viewport:{width,height:width===390?830:970}});
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>error.push(e.message));
  await page.setContent(pageHTML);
  const select=(id,value)=>page.locator('#'+id).selectOption(value);
  const click=sel=>page.locator(sel).first().click();
  const checkSize=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,'viewport '+width);
  const ch=async code=>width>960?click('#chapterside button[data-ch="'+code+'"]'):select('chapterMobile',code);
  await checkSize();
  assert.equal(await page.locator('#chapterside button').count(),chapters.length);
  const seen=[],heard=[],cases=[];
  for(let i=0;i<chapters.length;i++){
   const code=('0'+i).slice(-2); await ch(code);
   let keys=await page.locator('#chapterBody details').evaluateAll(l=>l.map(n=>n.dataset.row));
   seen.push(...keys);
   cases.push(...await page.locator('#chapterBody [data-case]').evaluateAll(l=>l.map(n=>n.dataset.case)));
   await click('#toggleChapter');await checkSize();
   assert.equal(await page.locator('#chapterBody details[open]').count(),keys.length);
   await click('#toggleChapter');
   if(await page.locator('[data-lines]').count()){
    await click('[data-lines]');
    await checkSize();
    assert.equal(await page.locator('#chapter').inputValue(),code);
    const lines=await page.locator('#list .id').allTextContents();
    if(code==='12')assert.deepEqual(lines,['F06','F07']);
    if(code==='05')assert.deepEqual(lines,['F01','F02','F03','F04','F05']);
    heard.push(...lines);
    await click('#note button');
   }
  }
  assert.equal(new Set(cases).size,39);
  assert.deepEqual(cases.sort(),rows.flatMap(r=>r.cases).sort());
  assert.deepEqual(seen.sort(),Object.keys(base).sort());
  assert.deepEqual(heard.sort(),quotes.map(o=>o.id).sort());
  await ch('12');await click('[data-lines]');await click('#list summary');
  await click('#list details[open] button[data-task="VO04"]');
  assert.equal(await page.locator('#chapterBody details[open]').getAttribute('data-row'),'VO04');
  await click('#chapterBody .switch [data-ch="06"]');await click('#chapterBody [data-row="RIDE07"] summary');
  await click('#chapterBody details[open] [data-task="RIDE10"]');
  assert.equal(await page.locator('#chapterBody details[open]').getAttribute('data-row'),'RIDE10');
  await click('[data-tab=work]');
  await select('chapter','03');assert.equal(await page.locator('#list details').count(),count(r=>r.chapter==='03'));
  await click('#reset');await select('status','Verify');assert.equal(await page.locator('#list details').count(),count(r=>r.state==='Verify'));
  await click('#stats button:nth-child(1)');assert.equal(await page.locator('#list details').count(),count(open));
  await select('chapter','00');assert.equal(await page.locator('#list details').count(),count(r=>open(r)&&r.chapter==='00'));
  await select('status','Closed');assert.equal(await page.locator('#list details').count(),count(r=>r.state==='Closed'&&r.chapter==='00'));
  await click('#stats button:nth-child(2)');assert.equal(await page.locator('#list details').count(),count(r=>open(r)&&r.priority==='P0'));
  await click('#stats button:nth-child(4)');assert.equal(await page.locator('#list details').count(),quotes.filter(line=>!line.recorded).length);
  await page.fill('#q','Someone remembered');assert.equal(await page.locator('#list details').count(),1);
  await click('[data-tab=brief]');assert.equal(await page.locator('#list button').count(),Object.keys(sections).length);await checkSize();
  await click('[data-tab=work]');
  await click('#reset');await select('section','V3.06');
  assert.equal(await page.locator('#list details').count(),count(r=>r.sections.includes('V3.06')));
  await page.fill('#q','Navigation03');
  assert.equal(await page.locator('#list details').first().getAttribute('data-row'),'MAP04');
  assert.deepEqual(error,[]);
  console.log(width,seen.length,heard.length,'placement, links, filters OK');
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
