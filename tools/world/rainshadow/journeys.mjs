// Compare whole trips using the same six place addresses and the game's
// shortest legal routes. Timings here are estimated. See timing.mjs for Jolt.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../read-atlas.mjs';
import {createRoutePlanner} from '../../../src/county-route-planner.js';

function session(atlas){
  const index=atlas.manifest.roads.map(r=>{
    const bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(let i=r.start*8;i<(r.start+r.count)*8;i+=8){
      const x=atlas.points[i],z=atlas.points[i+2];
      bounds[0]=Math.min(x,bounds[0]);bounds[2]=Math.max(x,bounds[2]);
      bounds[1]=Math.min(z,bounds[1]);bounds[3]=Math.max(z,bounds[3]);
    }
    return {r,bounds};
  });
  const plan=createRoutePlanner(atlas,index);
  return (a,b)=>{
    const route=plan(a,b);
    assert(route,'disconnected '+a.name+' / '+b.name);
    let time=0,heading=0,last,windows=0,active=0,quiet=0,longestQuiet=0;
    let min=0,max=0,low=Infinity,high=-Infinity,deck=false;
    let run=[],longest=[];
    for(const {arc,from,to} of route.legs){
      const {points:p,start,end,id}=arc.section;
      const road=atlas.roads.get(id);
      const speed=(id==='trunk'?90:road.urban?40:road.kind==='fork'?30:60)/3.6;
      for(let k=arc.reverse?end-8:start;k>=start&&k<end;k+=arc.reverse?-8:8){
        const s0=p[k+3],s1=p[k+11];
        const begin=Math.max(s0,Math.min(from.s,to.s)),stop=Math.min(s1,Math.max(from.s,to.s));
        if(begin>=stop)continue;
        const angle=Math.atan2(p[k+10]-p[k+2],p[k+8]-p[k])+(arc.reverse?Math.PI:0);
        if(last!==undefined)heading+=Math.atan2(Math.sin(angle-last),Math.cos(angle-last));
        last=angle;
        const duration=(stop-begin)/speed;
        const yAt=t=>{
          const s=arc.reverse?stop-t*speed:begin+t*speed;
          return p[k+1]+(p[k+9]-p[k+1])*(s-s0)/(s1-s0);
        };
        const elevated=id==='trunk'?atlas.manifest.bridges.some(b=>p[k+2]>=b.start&&p[k+2]<=b.end):!!(p[k+6]&4);
        let t=0;
        while(t<duration){
          const dt=Math.min(duration-t,25-time);
          if(!time)min=max=heading;
          min=Math.min(min,heading);max=Math.max(max,heading);
          low=Math.min(low,yAt(t),yAt(t+dt));high=Math.max(high,yAt(t),yAt(t+dt));
          deck||=elevated;
          time+=dt;t+=dt;
          if(time>25-1e-8){
            windows++;
            if((max-min)*180/Math.PI>=12||high-low>=6||deck){active++;quiet=0;run=[];}
            else{
              run.push({id,x:Math.round(p[k]),z:Math.round(p[k+2])});
              if(++quiet>longestQuiet){longestQuiet=quiet;longest=run.slice();}
            }
            time=0;low=Infinity;high=-Infinity;deck=false;
          }
        }
      }
    }
    return {km:Math.round(route.metres/10)/100,windows,active,longestQuietSeconds:longestQuiet*25,quietStart:longest[0],quietEnd:longest.at(-1)};
  };
}
const current=readAtlas(),baseline=readAtlas('public'+current.manifest.peninsula.base);
const before=session(baseline),after=session(current);
const places=current.manifest.districts.filter(p=>['city','village'].includes(p.kind)),trips=[];
assert.equal(places.length,6);
for(const [i,a] of places.entries())for(const b of places.slice(i+1))
  trips.push({from:a.name,to:b.name,before:before(a,b),after:after(a,b)});
function total(version){
  const sum=key=>trips.reduce((s,r)=>s+r[version][key],0);
  return {km:+sum('km').toFixed(2),windows:sum('windows'),active:sum('active'),percent:+(100*sum('active')/sum('windows')).toFixed(2)};
}
const data={measurement:'15 shortest legal routes between the six settlements. Same 25 s turn, height or bridge rule. Estimated at 40 km/h urban, 30 on non-urban junction arcs, 60 rural and 90 on the highway. Shared sections count on each trip.',before:total('before'),after:total('after'),trips};
fs.mkdirSync('artifacts/peninsula',{recursive:true});
fs.writeFileSync('artifacts/peninsula/journeys.json',JSON.stringify(data,null,2)+'\n');
console.log(data.before,data.after);
