// Opt-in continuation of the normal cold launch benchmark. Use Playwright
// inputs only. Read storage in the same browser to compare across navigations.
import assert from 'node:assert/strict';

export async function verifyModeJourney(page){
  const click=action=>page.locator('[data-menu-action="'+action+'"]:visible').first().click();
  const stored=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage)
    .filter(k=>/^elsewhere\.(main-session|geography|position|recollection)\./.test(k))
    .sort().map(k=>[k,localStorage.getItem(k)])));
  const map=async (mode)=>{
    await page.keyboard.press('Escape');
    await page.locator('.chart-driver:visible').waitFor();
    assert.equal(await page.locator('.chart-browser').isVisible(),mode==='free');
    await click('field-guide');
    const places=await page.locator('[data-map-place]').count();
    if(mode==='free')assert(places>=12);else assert.equal(places,0);
    await click('game');
    await click('title');
    assert.equal(await page.locator('.menu-navigation [data-menu-action="drive"]').innerText(),'Continue');
    return places;
  };
  async function enter(action,mode){
    await click(action);
    await page.waitForFunction(target=>window.__everwild?.snapshot().mode===target&&
      document.body.dataset.uiState==='playing'&&window.__everwild.snapshot().frames>=2,mode,{polling:500});
    assert(!await page.locator('#app.recollecting').count(),'Unexpected repeat opening');
  }
  const start=await map('elsewhere');
  await click('new-journey');
  await click('cancel');
  const before=await stored();
  assert(before['elsewhere.geography.v1']);
  assert(before['elsewhere.position.v1']);
  assert.equal(before['elsewhere.recollection.v1'],'seen');
  assert(before['elsewhere.main-session.v1']);
  await enter('free','free');
  const free=await map('free');
  assert.deepEqual(await stored(),before,'Free Drive wrote to the narrative journey');
  await enter('drive','elsewhere');
  const position=await page.evaluate(()=>window.__everwild.snapshot().position);
  const after=await stored();
  assert.equal(after['elsewhere.recollection.v1'],'seen');
  const a=JSON.parse(before['elsewhere.position.v1']),b=JSON.parse(after['elsewhere.position.v1']);
  assert(a.road===b.road&&Math.abs(a.index-b.index)<=3&&a.direction===b.direction);
  assert(JSON.parse(after['elsewhere.main-session.v1']).elapsed>=JSON.parse(before['elsewhere.main-session.v1']).elapsed);
  const returned=await map('elsewhere');
  return {start,free,returned,road:a.road,direction:a.direction,position,storyUnchangedInFreeDrive:true};
}
