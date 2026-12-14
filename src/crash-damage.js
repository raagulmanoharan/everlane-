const clamp = x => Math.max(0, Math.min(1, x));

// Car axes in metres, +x right, -z forward. Energy is an estimate of the
// component absorbed by a rigid obstacle, not the car's total kinetic energy.
// Off-centre hits also turn the car. A sliding rail shouldn't crush the bonnet.
export function createCrashDamage(mass, half) {
  const [width, , length] = half;
  const yawRadius2 = (width * width + length * length) / 3;
  const panels = [];
  const state = {revision:0, repairs:0, panels, lamps:0, glass:0, engine:0, pull:0,
    wrecked:false, absorbedKJ:0, last:null};
  let lastHit=-Infinity, lastScrape=-Infinity;

  function repair() {
    panels.length=0;
    Object.assign(state,{revision:state.revision+1,repairs:state.repairs+1,
      lamps:0,glass:0,engine:0,pull:0,wrecked:false,absorbedKJ:0,last:null});
    lastScrape=lastHit=-Infinity;
  }

  function apply(hit) {
    const {x,y,z,nx,ny,nz,normalSpeed,speed,time,material}=hit;
    if (ny < -.65 || !Number.isFinite(normalSpeed)) return;
    const roof=ny>.65, end=!roof && Math.abs(nz)>=Math.abs(nx);
    const face=roof?'roof':end?(nz<0?'front':'rear'):(nx<0?'left':'right');
    const lever=x*nz-z*nx;
    const hard=material==='wood'?.78:material==='grass'||material==='dirt'||material==='mud'?.48:1;
    const energy=mass*.0005*normalSpeed**2*hard/(1+lever*lever/yawRadius2);
    const graze=!roof && speed>3 && normalSpeed<1.8;
    if (graze) {
      if (time-lastScrape<.33 || time-lastHit<.18) return;
      lastScrape=time;
    } else {
      if (energy<1.55 || time-lastHit<.16) return;
      lastHit=time;
    }
    const centre=roof||end?x:z;
    // Keep one persistent fold per section. Repeated low energy contact
    // burnishes an existing scrape instead of eating through the entire panel.
    let panel=panels.find(p=>p.face===face && Math.abs(p.offset-centre)<(end?.46:.78));
    if (graze && panel?.scuffed) return;
    if (!panel) {
      panel={face,offset:centre,depth:0,scuffed:false,x,y,z};
      panels.push(panel);
    }
    panel.scuffed ||= graze || speed>2;
    const amount=graze?0:clamp(Math.sqrt(energy/265)-.05);
    const previous=panel.depth;
    panel.depth=clamp(previous + amount*(1-previous*.78));
    if (amount>previous) Object.assign(panel,{x,y,z});
    const front=face==='front', side=face==='left'||face==='right';
    const before=state.lamps, glass=state.glass;
    if (!graze) {
      state.absorbedKJ+=energy;
      for (const s of [-1,1]) {
        if (end && panel.depth>.20+Math.abs(s*.64-x)*.62) state.lamps|=1<<((front?0:2)+(s>0?1:0));
        if (side && s*x>0 && Math.abs(z)>1.63 && panel.depth>.38) state.lamps|=1<<((z<0?0:2)+(s>0?1:0));
      }
      if (front||roof||(side&&z<-.32)) {
        if (panel.depth>.41) state.glass|=x<0?1:2;
        if (panel.depth>.86 && Math.abs(x)<.44) state.glass=3;
      }
      if (front || (side && z<-.94)) {
        state.engine=clamp(state.engine+energy/(front?325:650));
        state.pull=Math.max(-.075,Math.min(.075,state.pull+x*Math.max(0,amount-.28)*.115));
      }
      state.wrecked ||= state.engine>=1 || state.absorbedKJ>=455 || (roof && energy>=165);
    }
    state.revision++;
    state.last={...hit,face,depth:panel.depth,energy:graze?0:energy,graze,
      brokenLights:state.lamps^before,brokenGlass:state.glass^glass};
  }
  return {state,apply,repair};
}
