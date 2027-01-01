export const CONTACT_MATERIALS = ['terrain','asphalt','concrete','metal','rock','wood','dirt','gravel','grass','mud','snow'];

/** A fixed-size event queue. Normal approach speed excites impacts; tangential
 * speed excites sustained friction. Persistent contact and streamed mesh swaps
 * cannot trigger one hit per triangle. Teleports suppress landing/reset thumps. */
export function createVehicleContacts() {
  let time=0,suppressUntil=.65,epoch=0,serial=0,scrapeUntil=0;
  const cooldown=new Map(),pending=[],scrape={material:'metal',speed:0,pan:0};
  return {
    // Preserve a one-step scrape across a render with several physics
    // substeps. The mixer samples contact at 30 Hz and fades after release.
    beginStep(dt){time+=dt;if(time>=scrapeUntil)scrape.speed=0;},
    observe({material='concrete',normalSpeed=0,tangentSpeed=0,pan=0,normalY=0,kind='body'}) {
      if(time<suppressUntil)return;
      if(Math.abs(normalY)<.75&&tangentSpeed>scrape.speed&&tangentSpeed>.35){
        Object.assign(scrape,{material,speed:Math.min(25,tangentSpeed),pan});
        scrapeUntil=time+.085;
      }
      if(normalSpeed<.85||time-(cooldown.get(material)??-Infinity)<.18)return;
      cooldown.set(material,time);
      if(pending.length===6)pending.shift();
      pending.push({id:++serial,time,material,kind:kind==='tyre'?'tyre':'body',normalSpeed,tangentSpeed,strength:Math.min(1,Math.pow((normalSpeed-.5)/12,.65)),pan});
    },
    reset(){epoch++;suppressUntil=time+.65;pending.length=0;cooldown.clear();scrape.speed=0;scrapeUntil=0;},
    drain(){const events=pending.filter(e=>time-e.time<.18);pending.length=0;return events;},
    get suppressed(){return time<suppressUntil;},
    get state(){return {epoch,time,scrape:{...scrape},suppressed:time<suppressUntil};},
  };
}
