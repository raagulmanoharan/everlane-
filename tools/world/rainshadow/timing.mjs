// Analyse actual fixed-step position traces. Include the approach, so a
// standing start and the highway merge count against the first interval.
import fs from 'node:fs';
import {readAtlas} from '../read-atlas.mjs';

const dir='artifacts/peninsula',county=readAtlas();
const times=[],round=n=>Math.round(n*100)/100;
for(const link of county.manifest.peninsula.links){
  const name=link.id.slice('peninsula-'.length);
  for(const direction of [1,-1]){
    const report=JSON.parse(fs.readFileSync(dir+'/'+name+'-'+direction+'.json'));
    const {trace,length,seconds,recoveries,maxFlight,maxError}=report;
    let bend=0,rise=0,bridge=0,change=0,windows=0;
    for(let i=0;i+25<trace.length;i+=25){
      const section=trace.slice(i,i+26);
      if(section.at(-1).step-section[0].step!==25*60)throw Error('Trace cadence changed');
      const y=section.map(v=>v.p.y);
      let deck=false,yaw=0,lo=0,hi=0,prior;
      for(let j=1;j<section.length;j++){
        const a=section[j-1].p,b=section[j].p;
        const heading=Math.atan2(b.z-a.z,b.x-a.x);
        if(prior!==undefined)yaw+=Math.atan2(Math.sin(heading-prior),Math.cos(heading-prior));
        prior=heading;lo=Math.min(lo,yaw);hi=Math.max(hi,yaw);
        if(!deck)deck=county.candidates(b.x,b.z).some(q=>q.edge===link.id&&q.structure==='deck');
      }
      const turn=hi-lo>=12*Math.PI/180,climb=Math.max(...y)-Math.min(...y)>=6;
      windows++;
      if(turn)bend++;
      if(climb)rise++;
      if(deck)bridge++;
      if(turn||climb||deck)change++;
    }
    times.push({road:name,direction,metres:round(length),seconds:round(seconds),recoveries,maxFlight,
      peakTrackingErrorM:round(maxError),windows,bend,rise,bridge,change});
  }
}
const total=k=>times.reduce((v,r)=>v+r[k],0);
const summary={measurement:'Complete 25 s intervals in fixed-step wet-road tests. Heading range of 12 degrees, height range of 6 m or a bridge. Includes through-road approaches. Counts overlap.',totalMetres:round(total('metres')),windows:total('windows'),change:total('change'),times};
fs.writeFileSync(dir+'/timing.json',JSON.stringify(summary,null,2)+'\n');
console.log(summary);
