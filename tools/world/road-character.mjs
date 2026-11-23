// Offline, conservative re-alignment of the CURRENT baked county. No runtime
// generator, network replacement, moved junction or destination migration.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readAtlas} from './read-atlas.mjs';
import {candidatePaths} from './candidate-paths.mjs';
import {encodeCountyFloats,decodeCountyFloats} from '../../src/county-float-codec.js';
import {COUNTY} from '../../src/county-config.js';
import {coastDistance} from '../../src/county-coast.js';
import {roadCurvature} from '../../src/road-guardrails.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=t=>{t=clamp(t);return t*t*t*(10+t*(-15+6*t));};
const hash=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
const digest=b=>createHash('sha256').update(b).digest('hex');
export function roadMetrics(points){
 let length=0,straight=0,run=0,longest=0,minimumRadius=Infinity,maxGrade=0;
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1],ds=Math.hypot(b.x-a.x,b.z-a.z),k=roadCurvature(a,b,c);
  if(!ds)continue;length+=ds;maxGrade=Math.max(maxGrade,Math.abs(b.y-a.y)/ds);
  if(k>0)minimumRadius=Math.min(minimumRadius,1/k);
  if(k<1/6000){straight+=ds;run+=ds;longest=Math.max(longest,run);}else run=0;
 }
 // A bend on a county map can still look straight inside the 160 m misty view.
 // Measure the pavement's lateral departure from the driver's current heading.
 const stations=[0];for(let i=1;i<points.length;i++)stations.push(stations[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 let ahead=1,viewLength=0,curved=0,strong=0,totalDeparture=0,viewRun=0,longestViewStraight=0;
 for(let i=1;i<points.length-1;i++){
  while(ahead<points.length-1&&stations[ahead]<stations[i]+160)ahead++;
  if(stations[ahead]-stations[i]<158)break;
  const p=points[i],a=points[i-1],b=points[i+1],q=points[ahead],dx=b.x-a.x,dz=b.z-a.z,ds=stations[i]-stations[i-1];
  const departure=Math.abs(dx*(q.z-p.z)-dz*(q.x-p.x))/Math.hypot(dx,dz);viewLength+=ds;totalDeparture+=departure*ds;if(departure>=16)strong+=ds;
  if(departure>=6){curved+=ds;viewRun=0;}else{viewRun+=ds;longestViewStraight=Math.max(longestViewStraight,viewRun);}
 }
 return {metres:length,nearStraightPercent:straight/length*100,longestNearStraightMetres:longest,minimumRadius,maxGrade,driverView:{lookaheadM:160,minimumDepartureM:6,curvedPercent:curved/(viewLength||1)*100,strongBendPercent:strong/(viewLength||1)*100,meanDepartureM:totalDeparture/(viewLength||1),longestStraightM:longestViewStraight}};
}
class Reservations {
 constructor(){this.grid=new Map();}
 add(x,z,radius,id){const key=`${Math.floor(x/512)},${Math.floor(z/512)}`;if(!this.grid.has(key))this.grid.set(key,[]);this.grid.get(key).push({x,z,radius,id});}
 blocked(x,z,radius,id){for(let ix=Math.floor((x-radius-160)/512);ix<=Math.floor((x+radius+160)/512);ix++)for(let iz=Math.floor((z-radius-160)/512);iz<=Math.floor((z+radius+160)/512);iz++)for(const p of this.grid.get(`${ix},${iz}`)||[])if(p.id!==id&&Math.hypot(x-p.x,z-p.z)<radius+p.radius)return true;return false;}
}
const styles={
 highway:{span:1100,minimum:800,amplitude:95,radius:240},
 forest:{span:850,minimum:600,amplitude:75,radius:120},
 coast:{span:1000,minimum:650,amplitude:80,radius:170},
 country:{span:950,minimum:650,amplitude:80,radius:170},
};
function styleFor(road){if(road.kind==='highway'||road.id==='trunk')return 'highway';if(/coast|shore|headland|ridge/i.test(road.name))return 'coast';if(/forest|pine|blackwater|wood|reach/i.test(road.name))return 'forest';return 'country';}
function fromRoad(atlas,r){return Array.from({length:r.count},(_,j)=>{const i=(r.start+j)*8;return {x:atlas.points[i],y:atlas.points[i+1],z:atlas.points[i+2],s:atlas.points[i+3],nx:atlas.points[i+5],nz:-atlas.points[i+4],flags:atlas.points[i+6],index:r.start+j};});}
function readFloats(file){const b=fs.readFileSync(file);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
export function reengineerRoads(workspace){
 const p=candidatePaths(['--workspace',workspace]),atlas=readAtlas(p.atlas),m=structuredClone(atlas.manifest);
 if(m.roadCharacter)throw Error('Already re-aligned: begin with a fresh candidate baseline');
 const origin=JSON.parse(fs.readFileSync(path.join(p.root,'origin.json'))),prior=readAtlas('public'+origin.assetRoot);
 const priorChanges=new Map((prior.manifest.roadCharacter?.changed||[]).map(r=>[r.id,r]));
 const original=atlas.points,points=new Float32Array(original),trunk=readFloats(path.join(p.atlas,'trunk.bin')),reservations=new Reservations();
 const baselineFiles=Object.fromEntries(fs.readdirSync(p.atlas).filter(f=>fs.statSync(path.join(p.atlas,f)).isFile()).map(f=>[f,digest(fs.readFileSync(path.join(p.atlas,f)))]));
 for(const road of m.roads){let station=-Infinity;for(let j=0;j<road.count;j++){const i=(road.start+j)*8;if(original[i+3]-station<24&&j<road.count-1)continue;station=original[i+3];reservations.add(original[i],original[i+2],road.width/2+18,road.id);}}
 for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=24){const t=atlas.trunkAt(z);reservations.add(t.x,z,t.halfWidth+18,'trunk');}
 for(const lot of m.districtLots)reservations.add(lot.x,lot.z,Math.min(150,Math.hypot(lot.width,lot.depth)/2+45),'parcel');
 for(const clue of m.clues||[])reservations.add(clue.x??clue.center?.x,clue.z??clue.center?.z,120,'clue');
 for(const works of m.roadworks||[]){
  for(const q of works.path||[])reservations.add(q.x,q.z,150,'roadworks');
  for(const q of works.signs||[])reservations.add(q.x,q.z,150,'roadworks');
 }
 const reservedSites=atlas.sites.map(s=>s.journey.worldBounds);
 const inSite=(x,z,pad)=>reservedSites.some(b=>x>b.minX-pad&&x<b.maxX+pad&&z>b.minZ-pad&&z<b.maxZ+pad);
 const changed=[],rejected={},paths=[];
 const reject=reason=>{rejected[reason]=(rejected[reason]||0)+1;};
 const trunkPath=[];let s=0;
 for(let i=0;i<trunk.length/3;i++){const z=COUNTY.trunk.minZ+i*4,x=trunk[i*3],y=trunk[i*3+1];if(i)s+=Math.hypot(x-trunk[(i-1)*3],4);trunkPath.push({x,y,z,s,nx:1,nz:0,index:i,flags:m.bridges.some(b=>z>=b.start-180&&z<=b.end+180)?4:0});}
 paths.push({road:{id:'trunk',name:'A7 · Old Mere Valley Road',kind:'highway',speed:24,width:15.2},path:trunkPath});
 // Their station metadata anchors frontage and authored diversion controls.
 // Preserve those entire roads rather than moving only the drawn centreline.
 const anchoredRoads=new Set([...m.districtLots.map(l=>l.countyRoad),...(m.roadworks||[]).map(w=>w.road)]);
 for(const r of m.roads)if(!r.urban&&!r.junction&&!r.elevatedDistrict&&!anchoredRoads.has(r.id)&&['highway','county','arterial','coast','track'].includes(r.kind)&&r.length>1250&&r.id!==m.riverOfHills?.roadId)paths.push({road:r,path:fromRoad(atlas,r)});
 for(const {road,path:base} of paths){
  const character=styleFor(road),style=styles[character],eligible=[];let result=base.map(p=>({...p}));
  for(let i=0;i<base.length;i++){
   const q=base[i],margin=style.amplitude*2+45;
   let safe=q.s>220&&base.at(-1).s-q.s>220&&!(q.flags&60)&&!inSite(q.x,q.z,margin+180);
   if(road.id==='trunk')safe&&=!m.interchanges.some(z=>Math.abs(q.z-z)<500)&&!m.access.some(a=>q.z>a.minZ-260&&q.z<a.maxZ+260);
   else safe&&=!(m.pavementOffsets[q.index]!==undefined)&&!(road.connections||[]).some(c=>Math.abs(q.s-c.s)<240)&&!(road.engineeredSpans||[]).some(span=>q.s>span.from-220&&q.s<span.to+220);
   // Keep the surveyed recreation and its surrounding terrain exactly intact.
   if(m.measuredTerrain){const a=m.measuredTerrain.worldAnchor;safe&&=Math.hypot(q.x-a[0],q.z-a[1])>9000;}
   if(safe)safe=!reservations.blocked(q.x,q.z,margin,road.id);
   eligible.push(safe);
  }
  const windows=[];let start=-1;
  for(let i=0;i<=base.length;i++){
   if(eligible[i]){if(start<0)start=i;continue;}
   if(start>=0){const end=i-1,length=base[end].s-base[start].s;if(length>=style.minimum){
    let from=start,sequence=0;
    while(base[end].s-base[from].s>=style.minimum){
     const remaining=base[end].s-base[from].s,u=hash(road.id+':'+sequence++)/4294967296,desired=style.span*(.82+u*.4);
     // Do not swallow a 4 km remainder into one almost-invisible sweep. Fit
     // two unequal bend sequences when both retain their design length.
     const span=remaining>=style.minimum*2+60&&remaining<desired+style.minimum
      ? (remaining-60)*(.46+u*.07)
      : remaining<desired+style.minimum?remaining:desired;
     let to=from+1;while(to<end&&base[to].s-base[from].s<span)to++;
     windows.push([from,to]);from=to+Math.round(60/Math.max(1,base[to].s-base[to-1].s));if(from>=end)break;
    }
   }start=-1;}
  }
  let accepted=[],retainedPrevious=false;
  for(const [from,to] of windows){
   const length=base[to].s-base[from].s,seed=hash(road.id+':'+Math.round(base[from].s)),asym=.26+(seed%19)/100,ratio=.55+((seed>>>8)%35)/100;
   let best=null;
   for(const sign of [-1,1])for(const scale of [1,.72,.48]){
    const amplitude=Math.min(style.amplitude,length*.075)*scale,candidate=[];
    for(let j=from;j<=to;j++){
     const q=base[j],t=(q.s-base[from].s)/length;
     // Unequal, terrain-selected bends with C2 joins. No periodic world sine.
     let offset=t<asym?ease(t/asym):t<.72?1-(1+ratio)*ease((t-asym)/(.72-asym)):-ratio*(1-ease((t-.72)/.28));
     offset*=sign*amplitude;const x=q.x+q.nx*offset,z=q.z+q.nz*offset;
     candidate.push({...q,x,z,terrainDelta:Math.abs(offset)>.001?atlas.terrainAt(x,z)-atlas.terrainAt(q.x,q.z):0});
    }
    // Terrain-led vertical fit; symmetric smoothing and C2 sleeves preserve
    // grades at the untouched interfaces rather than inserting little ramps.
    for(let j=0;j<candidate.length;j++){
     let sum=0,weight=0;for(let k=Math.max(0,j-14);k<=Math.min(candidate.length-1,j+14);k++){const d=Math.abs(candidate[j].s-candidate[k].s);if(d>100)continue;const w=1-d/100;sum+=candidate[k].terrainDelta*w;weight+=w;}
     const q=candidate[j],distance=q.s-base[from].s;
     q.y+=clamp(sum/(weight||1),-24,24)*ease(distance/180)*ease((length-distance)/180);
    }
    const metrics=roadMetrics(candidate),before=roadMetrics(base.slice(from,to+1));
    if(metrics.minimumRadius<style.radius||metrics.maxGrade>Math.max(.058,before.maxGrade+.002)){reject('radius-or-grade');continue;}
    let cost=0,safe=true;
    for(let j=0;j<candidate.length;j+=3){const q=candidate[j],old=base[from+j],ground=atlas.terrainAt(q.x,q.z),earth=ground-q.y;
     if(coastDistance(q.x,q.z)<road.width/2+35||atlas.waterLevelAt(q.x,q.z)!==null){safe=false;reject('water');break;}
     if(earth>Math.max(22,atlas.terrainAt(old.x,old.z)-old.y+2)||earth<Math.min(-8,atlas.terrainAt(old.x,old.z)-old.y-2)){safe=false;reject('earthworks');break;}
     cost+=Math.abs(earth)+Math.abs(q.terrainDelta)*.8;
    }
    if(!safe)continue;
    const gain=before.nearStraightPercent-metrics.nearStraightPercent;
    if(gain<15){reject('insufficient-driving-difference');continue;}
    // Reward a bend that actually fills the mist-limited driving view.
    // Earthworks/radius are hard gates above, not traded for excitement.
    cost=cost/candidate.length-gain*.045-metrics.driverView.strongBendPercent*.14-metrics.driverView.meanDepartureM*.18;
    if(!best||cost<best.cost)best={candidate,metrics,cost,amplitude:sign*amplitude,before};
   }
   if(!best)continue;
   best.candidate.forEach((q,j)=>{result[from+j]=q;});
   accepted.push({from:base[from].s,to:base[to].s,fromIndex:from,toIndex:to,amplitude:best.amplitude,before:best.before,after:best.metrics});
  }
  // Shorter bend sequences can fail terrain/radius checks where the previous
  // release's broader curve worked. Never turn those existing roads straight.
  const previous=priorChanges.get(road.id);
  if(previous){
   const previousPath=road.id==='trunk'?base.map(q=>({...q,...prior.trunkAt(q.z)})):fromRoad(prior,prior.roads.get(road.id));
   if(!accepted.length||roadMetrics(result).driverView.curvedPercent<roadMetrics(previousPath).driverView.curvedPercent){
    result=previousPath;accepted=structuredClone(previous.windows);retainedPrevious=true;
   }
  }
  if(!accepted.length)continue;
  let length=0;for(let i=0;i<result.length;i++){if(i)length+=Math.hypot(result[i].x-result[i-1].x,result[i].z-result[i-1].z);result[i].newS=length;}
  if(road.id==='trunk'){
   for(let i=0;i<result.length;i++){trunk[i*3]=result[i].x;trunk[i*3+1]=result[i].y;}
   m.statistics.roadKilometres+=(length-base.at(-1).s)/1000;
  }
  else{
   const stationMap=s=>{let lo=0,hi=base.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(base[mid].s<s)lo=mid;else hi=mid;}const t=clamp((s-base[lo].s)/(base[hi].s-base[lo].s));return result[lo].newS+(result[hi].newS-result[lo].newS)*t;};
   for(let j=0;j<result.length;j++){
    const q=result[j],a=result[Math.max(0,j-1)],b=result[Math.min(result.length-1,j+1)],i=q.index*8,run=Math.hypot(b.x-a.x,b.z-a.z)||1;
    points[i]=q.x;points[i+1]=q.y;points[i+2]=q.z;points[i+3]=q.newS;if(retainedPrevious)points[i+6]=q.flags;
    // Outside changed windows retain exact existing tangent and pavement data.
    if(accepted.some(w=>j>w.fromIndex&&j<w.toIndex)){points[i+4]=(b.x-a.x)/run;points[i+5]=(b.z-a.z)/run;if(roadCurvature(a,q,b)>1/900)points[i+6]|=3;}
   }
   const oldLength=road.length;road.length=length;for(const c of road.connections)c.s=stationMap(c.s);
   for(const span of road.engineeredSpans||[]){span.from=stationMap(span.from);span.to=stationMap(span.to);}
   for(const edge of m.graph)if(edge.road===road.id)edge.length*=length/oldLength;
   m.statistics.roadKilometres+=(length-oldLength)/1000;
  }
  changed.push({id:road.id,name:road.name,character,retainedPrevious,before:roadMetrics(base),after:roadMetrics(result),windows:accepted});
 }
 if(!changed.some(r=>r.id==='trunk'))throw Error('No feasible valley highway changes; do not publish a cosmetic-only revision');
 let offset=0;for(const name of m.buffers.roads){const file=path.join(p.atlas,name),raw=decodeCountyFloats(gunzipSync(fs.readFileSync(file)),{packed:name.endsWith('.df32.gz')}),count=raw.length,part=points.subarray(offset,offset+count);fs.writeFileSync(file,gzipSync(name.endsWith('.df32.gz')?encodeCountyFloats(part,8):new Uint8Array(part.buffer,part.byteOffset,part.byteLength),{level:9}));offset+=count;}
 fs.writeFileSync(path.join(p.atlas,'trunk.bin'),Buffer.from(trunk.buffer));m.sha256=digest(new Uint8Array(points.buffer));
 m.roadCharacter={version:3,designRadii:styles,baseline:origin.sourceAssetRoot||origin.assetRoot,algorithm:'terrain-constrained-C2-driver-sightline-refit',changed,protected:'All graph nodes, junctions, structures, clipped pavement, parcels, clues, destinations and measured terrain.'};
 fs.writeFileSync(path.join(p.atlas,'manifest.json.gz'),gzipSync(JSON.stringify(m),{level:9}));
 fs.rmSync(path.join(p.root,'validated.json'),{force:true});
 const report={baselineFiles,changedRoads:changed.length,windows:changed.reduce((n,r)=>n+r.windows.length,0),changedKilometres:changed.reduce((n,r)=>n+r.windows.reduce((s,w)=>s+w.to-w.from,0),0)/1000,rejected,trunk:changed.find(r=>r.id==='trunk'),changed};
 fs.writeFileSync(path.join(p.root,'road-character.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,baselineFiles:undefined,changed:undefined,trunk:report.trunk?{before:report.trunk.before,after:report.trunk.after}:null}));return report;
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)reengineerRoads(candidatePaths().root);
