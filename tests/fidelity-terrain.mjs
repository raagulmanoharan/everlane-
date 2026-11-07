import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyAtlas} from '../src/county-atlas.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {countyProfileWeight,countyCrossSectionRise,countyRoadSurfaceAt,profileCountyPavement} from '../src/county-road-profile.js';
import {gradedRoadBank,createCountyTerrainDetail,COUNTY_ROAD_SUPPORT_MARGIN} from '../src/county-terrain-detail.js';
import {polygonArea,roadPolygon} from '../src/road-paving.js';
import {fitTerrainRoadProfile,terrainBridgeSpans} from '../tools/world/terrain-road-profile.mjs';
import {correctedRegionalPoint} from '../tools/world/terrain-route-corrections.mjs';
import {highwayCrossSection,highwaySurfaceAt} from '../src/road-profile.js';

const close=(a,b,tolerance,message)=>assert(Math.abs(a-b)<=tolerance,`${message}: ${a} vs ${b}`);
const cross=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);
function triangleHeight(triangle,x,z){
 const [a,b,c]=triangle,den=cross(a,b,c);if(Math.abs(den)<1e-9)return null;
 const p=[x,0,z],u=cross(p,b,c)/den,v=cross(a,p,c)/den,w=1-u-v;
 return Math.min(u,v,w)>=-1e-6?a[1]*u+b[1]*v+c[1]*w:null;
}
function surfaceTriangles(cell){return (cell.pavement||[cell.points]).flatMap(p=>p.length===3?[p]:[[p[0],p[1],p[2]],[p[1],p[3],p[2]]]);}
function meshHeight(cell,x,z){for(const t of surfaceTriangles(cell)){const y=triangleHeight(t,x,z);if(y!==null)return y;}return null;}
const area=cell=>surfaceTriangles(cell).reduce((sum,p)=>sum+Math.abs(polygonArea(p)),0);

// Exact footprint, crown and cross-section contracts independently of an atlas.
const flat={width:10,surface:'asphalt',points:[[5,12,0],[-5,12,0],[5,12,8],[-5,12,8]],centers:[[0,12,0],[0,12,8]],profileWeight:[1,1]};
const shaped={...flat,pavement:profileCountyPavement(flat,[flat.points])};
const apron={...flat,profileWeight:[0,0]};
const apronTriangles=profileCountyPavement(apron,[apron.points]);
assert(apronTriangles.every(p=>p.length===3),'flat shared aprons publish ordered triangles, never a bow-tie quad');
close(apronTriangles.reduce((n,p)=>n+Math.abs(polygonArea(p)),0),80,1e-8,'flat shared apron retains complete pavement');
close(area(shaped),80,1e-8,'crown preserves owned pavement area');
assert(shaped.pavement.length<=12,'bounded six-band physical section');
for(const z of [.1,2,4,7.9])for(const x of [-5,-4.9,-3,-.1,0,1,4.99,5])close(meshHeight(shaped,x,z),countyRoadSurfaceAt(flat,x,z),1e-9,'render/physics triangle height');
close(countyRoadSurfaceAt(flat,0,4),12.13,1e-9,'asphalt crown is measured in metres');
close(countyRoadSurfaceAt(flat,5,4),12,1e-9,'edge datum stays grounded');
close(countyCrossSectionRise(6.4,'gravel',0),.072,1e-9,'unpaved crown is subtle');
assert.equal(countyProfileWeight({length:200,junction:'j'},100),0);
assert.equal(countyProfileWeight({length:600,kind:'ramp'},0),0);
assert.equal(countyProfileWeight({length:600,kind:'ramp'},600),0);
assert.equal(countyProfileWeight({length:600,connections:[{s:200}]},200),0);
assert(countyProfileWeight({length:600},300)>.99);
const wideCorner={...flat,points:[[5.03,12,0],[-5.03,12,0],[4.98,12,8],[-4.98,12,8]]};
close(area({...wideCorner,pavement:profileCountyPavement(wideCorner,[wideCorner.points])}),Math.abs(polygonArea(roadPolygon(wideCorner))),1e-7,'curved tangent corners retain their area');
const clipped={...flat,pavement:[[[-5,12,0],[1,12,0],[-5,12,8]],[[1,12,0],[1,12,8],[-5,12,8]]]};
close(area({...clipped,pavement:profileCountyPavement(clipped,clipped.pavement)}),48,1e-7,'already clipped junction ownership is preserved');

// A long rising landform should no longer be arbitrarily capped at +/-18 m.
const profile=Array.from({length:501},(_,i)=>({s:i*8,naturalY:100+80*Math.sin(Math.PI*i/500),y:100}));
fitTerrainRoadProfile(profile,{index:0,s:0,y:100},{index:500,s:4000,y:100});
assert(profile[250].y>175,'road follows feasible terrain instead of a deep trench');
assert.equal(profile[0].y,100);assert.equal(profile[500].y,100);
for(let i=1;i<profile.length;i++)assert(Math.abs(profile[i].y-profile[i-1].y)<=.058*8+1e-8,'all longitudinal grades remain feasible');
const engineered=profile.map(p=>({...p,y:100}));
fitTerrainRoadProfile(engineered,{index:0,s:0,y:100},{index:500,s:4000,y:100},{engineered:true});
assert(engineered.every(p=>p.y===100),'authored engineered span keeps its vertical datum');
const ravine=[0,1,4,15,80,150,70,18,3,1,0].map((depth,i)=>({s:i*8,y:180,naturalY:180-depth}));
const spans=terrainBridgeSpans(ravine);
assert.equal(spans.length,1);assert.equal(spans[0].maxClearance,150);
assert(ravine.slice(2,9).every(p=>p.terrainBridge),'deep fill is replaced by a continuous supported deck to natural landings');
assert(!ravine[0].terrainBridge&&!ravine.at(-1).terrainBridge,'span terminates on supported ground');
const crossing=Array.from({length:101},(_,i)=>({s:i*8,y:120,naturalY:120-95*Math.sin(Math.PI*i/100),alignmentY:120}));
fitTerrainRoadProfile(crossing,{index:0,s:0,y:120},{index:100,s:800,y:120});
assert(crossing.every(p=>Math.abs(p.y-120)<1e-9),'bridge alignment follows bank datum without diving into the water bed');
for(const cut of [-90,-12,-1,0,4,30,150])for(const width of [6.4,10,15.4,23]){
 for(let d=0;d<=width/2+COUNTY_ROAD_SUPPORT_MARGIN;d+=.2)assert(gradedRoadBank(100+cut,100,d,width,{x:20123,z:-60710})<=100+1e-9,'4m triangle support bed stays below pavement');
 close(gradedRoadBank(100+cut,100,100,width,{x:20123,z:-60710}),100+cut,1e-9,'bank has returned to natural terrain before spatial query expires');
 const boundary=width/2+COUNTY_ROAD_SUPPORT_MARGIN;
 close(gradedRoadBank(100+cut,100,boundary-.0001,width),gradedRoadBank(100+cut,100,boundary+.0001,width),.002,'support bed joins its bank continuously');
}
const detail=createCountyTerrainDetail(9101);
assert.equal(detail(902,-822,-1,.3),0,'seabed does not receive protruding erosion detail');
assert.equal(detail(902,-822,200,.3),detail(902,-822,200,.3),'deterministic sub-grid terrain');
assert(Math.abs(detail(902,-822,200,.3))<12,'bounded geometry relief');
for(let x=15000;x<=31000;x+=111)for(const z of [-19000,-16000,-12000,-6000,0,3000]){
 const a=correctedRegionalPoint(x,z),b=correctedRegionalPoint(x+.01,z);
 assert((b.x-a.x)/.01>.449,'contour correction never folds/crosses the connected road network');
}
assert.deepEqual(correctedRegionalPoint(25350,-27000),{x:25350,z:-27000},'Black Fell audit route stays at the same horizontal pose');
assert(correctedRegionalPoint(29318,-8918).x<27600,'remote road leaves the artificial border escarpment');
const mock={county:{manifest:{access:[{minZ:-20,maxZ:20}]}},roadHalfWidth:()=>8,roadCenter:()=>0,roadHeight:()=>100};
close(highwaySurfaceAt(mock,0,0),100.06,1e-9,'trunk/ramp apron stays flush');
assert(highwayCrossSection(mock,100)[4][1]>100.2,'crown returns away from junction');

function atlasFrom(directory){
 const data=name=>{const b=fs.readFileSync(path.join(directory,name));return name.endsWith('.gz')?gunzipSync(b):b;};
 const json=name=>JSON.parse(data(name));
 const floats=name=>{const b=data(name);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 const manifest=json('manifest.json.gz');
 const parts=names=>{const p=names.map(floats),a=new Float32Array(p.reduce((n,q)=>n+q.length,0));let i=0;for(const q of p){a.set(q,i);i+=q.length;}return a;};
 return createCountyAtlas({manifest,measuredTerrain:(manifest.measuredTerrain?.layers||[]).map(layer=>floats(layer.file)),points:parts(manifest.buffers.roads),pavement:parts(manifest.buffers.pavement),trunk:floats('trunk.bin'),terrain:floats('terrain.bin'),sites:json('sites.json'),regions:json('regions.json')});
}
const atlas=process.argv[2]?atlasFrom(process.argv[2]):readAtlas(),m=atlas.manifest;
assert.equal(createHash('sha256').update(new Uint8Array(atlas.points.buffer)).digest('hex'),m.sha256,'isolated road buffer and manifest agree');
const world=Object.assign(Object.create(World.prototype),{county:atlas,seed:m.seedNumber,route:createCountyRoute(atlas),size:64});
for(let i=0;i<250;i++){
 const x=m.bounds.minX+(40+i*3)*m.terrainStep,z=m.bounds.minZ+(50+i*3.71)*m.terrainStep;
 close(atlas.terrainAt(x-.0001,z),atlas.terrainAt(x+.0001,z),.01,'erosion has no vertical seam at baked terrain grid');
}
const selected=m.roads.filter((r,i)=>i%43===0||['detour-5-1','belt-24-3','lakeside-road','regional-169','regional-155','regional-94','cross-0-3','cross-1-4'].includes(r.parent));
let cells=0,probes=0,maxSurfaceError=0,maxGroundIntrusion=0,rawArea=0,profileArea=0,maxGrade=0;
const roadFailures=[];
for(const r of selected){
 for(let local=2;local<r.count-3;local+=Math.max(1,Math.floor(r.count/9))){
  const index=r.start+local,k=index*8,x=atlas.points[k],z=atlas.points[k+2],options={decksOnly:false,profiled:false};
  const raw=atlas.cellsNear(x,z,8,false,options).find(c=>c.edge===r.id&&c.index===local);
  const c=atlas.cellsNear(x,z,8).find(c=>c.edge===r.id&&c.index===local);if(!raw||!c)continue;
  const before=area(raw),after=area(c);rawArea+=before;profileArea+=after;
  close(before,after,Math.max(.001,before*1e-6),`owned footprint ${c.id}`);cells++;
  const [a,b]=c.centers,dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
  maxGrade=Math.max(maxGrade,Math.abs(b[1]-a[1])/length);
  for(const t of [.2,.5,.8])for(const u of [-.93,-.5,0,.5,.93]){
   const px=a[0]+dx*t+dz/length*r.width*.5*u,pz=a[2]+dz*t-dx/length*r.width*.5*u,renderY=meshHeight(c,px,pz);
   if(renderY===null)continue;probes++;
   const query=atlas.surfacesNear(px,pz,1).find(q=>q.index===index);
   assert(query,'local segment query preserves segment index');
   const error=Math.abs(query.surfaceY-renderY);maxSurfaceError=Math.max(maxSurfaceError,error);
   if(error>.07)roadFailures.push({id:c.id,road:r.id,kind:'surface',error,px,pz});
   if(c.structure==='ground'){
    const ground=world.groundHeightAt(px,pz),intrusion=ground-renderY;maxGroundIntrusion=Math.max(maxGroundIntrusion,intrusion);
    if(intrusion>.045)roadFailures.push({id:c.id,road:r.id,kind:'terrain',intrusion,px,pz});
   }
  }
 }
}
const deckProbe=m.roads.find(r=>r.parent==='belt-24-3'),ki=(deckProbe.start+Math.floor(deckProbe.count*.65))*8;
const onlyDecks=atlas.cellsNear(atlas.points[ki],atlas.points[ki+2],150,false,{decksOnly:true,profiled:false});
assert(onlyDecks.every(c=>c.structure==='deck'),'coarse proxy query never constructs ground cells');
const summary={passed:roadFailures.length===0,terrainStep:m.terrainStep,atlas:m.sha256,roads:selected.length,cells,laneProbes:probes,maxSurfaceError,maxGroundIntrusion,maxGrade,pavementAreaDifference:profileArea-rawArea,failures:roadFailures.slice(0,12)};
console.log(JSON.stringify(summary,null,2));
assert.equal(roadFailures.length,0,`${roadFailures.length} lane surface/terrain mismatches; first ${JSON.stringify(roadFailures[0])}`);
