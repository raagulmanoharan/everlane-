// Offline travel audit. Universal coverage over the whole atlas is reported
// separately from travel on uninterrupted rural alignments. A physical change
// is a proxy for driver workload, not a judgement of the view's quality.
import fs from 'node:fs';
import {readAtlas} from '../read-atlas.mjs';
import {roadCurvature} from '../../../src/road-guardrails.js';

const out='artifacts/peninsula';
fs.mkdirSync(out,{recursive:true});
const current=readAtlas(),m=current.manifest;
const old=readAtlas('public'+m.peninsula.base);
const rural=r=>!r.urban&&!['ramp','bend','fork'].includes(r.kind);
const round=v=>Math.round(v*100)/100;

function scan(atlas){
  const {points:p,manifest:meta}=atlas;
  let urban=0,approaches=0,junctions=0,decks=0,runs=0,through=0;
  const data=[];
  const bins=[0,0,0,0];
  for(const r of meta.roads){
    if(r.kind==='fork')junctions+=r.length;
    else if(r.urban)urban+=r.length;
    else if(rural(r))through+=r.length;
    else approaches+=r.length;
    let bridge=false;
    for(let i=r.start;i<r.start+r.count-1;i++){
      const elevated=!!(p[8*i+6]&4);
      if(elevated){
        decks+=p[8*i+11]-p[8*i+3];
        if(!bridge)runs++;
      }
      bridge=elevated;
    }
    if(!rural(r)||r.length<400)continue;
    const start=8*r.start,end=8*(r.start+r.count-1);
    // Fixed distance units, not a fixed count of vertices. Road density
    // varies from 2 m on measured hills to 8 m on long country roads.
    let k=start;
    for(let s=0;s+400<=r.length;s+=400){
      while(k+8<end&&p[k+11]<s)k+=8;
      let yaw=0,min=0,max=0,lo=Infinity,hi=-Infinity,deck=false;
      const id=k;
      for(;k<=end;k+=8){
        const y=p[k+1];
        lo=Math.min(y,lo);hi=Math.max(y,hi);
        if(k>id){
          yaw+=Math.atan2(p[k-4]*p[k+5]-p[k-3]*p[k+4],p[k-4]*p[k+4]+p[k-3]*p[k+5]);
          min=Math.min(min,yaw);max=Math.max(max,yaw);
        }
        if(p[k+6]&4)deck=true;
        if(p[k+3]>=s+400)break;
      }
      if(k>end)k=end;
      const bend=(max-min)*180/Math.PI,climb=hi-lo;
      const events=Number(bend>=12)+Number(climb>=6)+Number(deck);
      bins[events]++;
      data.push({road:r.id,s,bend,climb,deck,events});
    }
  }
  const percentile=key=>round(data.map(row=>row[key]).sort((a,b)=>a-b)[Math.floor(data.length/2)]);
  return {metrics:{roads:meta.roads.length,nodes:meta.nodes.length,graphEdges:meta.graph.length,
    categoriesKm:{rural:round(through/1000),streets:round(urban/1000),junctionMovements:round(junctions/1000),rampsAndBends:round(approaches/1000)},
    parcels:meta.districtLots.length,deckRuns:runs,deckKm:round(decks/1000),windows:data.length,
    medianHeadingRangeDeg:percentile('bend'),medianElevationRangeM:percentile('climb'),
    cuesPerWindow:bins,withCuePct:round((1-bins[0]/data.length)*100)},data};
}
const before=scan(old),after=scan(current);
const changed=new Set(m.peninsula.changed);
const summary={base:m.peninsula.base,measurement:'Every complete 400 m interval on each non-urban road except ramps and junction movements. About 24 s at 60 km/h. A cue means heading range >=12 degrees, height range >=6 m or deck presence. Individual shorter streets and partial intervals excluded. The separate trunk is outside this measure.',
  before:before.metrics,after:after.metrics,realignedSections:changed.size,
  realignedCorridorKm:round(m.roads.reduce((v,r)=>v+(changed.has(r.id)?r.length:0),0)/1000),
  newRoads:m.peninsula.links.map(({id})=>{
    const r=current.roads.get(id),p=current.points;
    let low=Infinity,high=-Infinity,grade=0,radius=Infinity;
    const at=i=>({x:p[8*i],z:p[8*i+2]});
    for(let i=r.start+1;i<r.start+r.count-1;i++){
      low=Math.min(low,p[8*i+1]);high=Math.max(high,p[8*i+1]);
      grade=Math.max(grade,Math.abs(p[8*i+1]-p[8*i-7])/(p[8*i+3]-p[8*i-5]));
      radius=Math.min(radius,1/roadCurvature(at(i-1),at(i),at(i+1)));
    }
    const rows=after.data.filter(q=>q.road===id);
    return {id,name:r.name,metres:round(r.length),lowM:round(low),highM:round(high),gradePct:round(100*grade),
      minimumRadiusM:round(radius),windows:rows.length,withCue:rows.filter(s=>s.events>0).length,
      spansM:r.engineeredSpans.map(span=>round(span.to-span.from))};
  })};
fs.writeFileSync(out+'/audit.json',JSON.stringify(summary,null,2)+'\n');
fs.writeFileSync(out+'/quiet.json',JSON.stringify(after.data.filter(d=>!d.events)));
console.log(JSON.stringify(summary));
