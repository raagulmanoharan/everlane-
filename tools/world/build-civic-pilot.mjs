import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {subtractRoadPolygon,polygonArea,roadPolygon} from '../../src/road-paving.js';
import {candidatePaths} from './candidate-paths.mjs';
import {readAtlas} from './read-atlas.mjs';
import {applyParcelEdits} from './parcel-registry.mjs';
import {countyBuildingMassing} from '../../src/county-building-massing.js';
import {civicWorld,civicHeight,civicRect,civicLanePolygons} from '../../src/civic-spaces.js';
const paths=candidatePaths(),county=readAtlas(paths.atlas),registry=JSON.parse(fs.readFileSync(path.join(paths.inputs,'parcel-registry.json')));
const p={id:'mere-council-court',revision:1,x:-7990,z:-20896,y:35.72208786010742,angle:Math.PI+.05,
 roles:['public court','closed cafe','civic frontage','sheltered waiting','visitor bay','rear service'],
 receivingRoad:'mere-city:east:10/part-10-2',paving:[{x:0,z:52,w:44,d:24},{x:0,z:65,w:38,d:4},{x:-21,z:53,w:4,d:24},{x:23,z:25,w:3,d:40},{x:-23,z:18,w:3,d:32},{x:-7,z:38,w:3,d:10},{x:-7,z:32,w:17,d:9,surface:'asphalt'},{x:0,z:95,w:44,d:12,surface:'asphalt'},{x:3,z:88,w:2.4,d:4}],lanes:[]};
const bez=(a,b,c,d,n=32)=>Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return{x:u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],z:u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]};});
p.lanes.push({id:'visitor',width:7,points:[...bez([48,1.8],[25,1.8],[39,25],[15,25]),...bez([15,25],[-28,25],[-23,1.8],[-48,1.8]).slice(1)]});
p.lanes.push({id:'service',width:6,points:[...bez([32,10],[36,20],[35,40],[35,58]),...bez([35,58],[35,90],[35,95],[0,95]).slice(1)]});
p.solids=[{x:-21,y:3.4,z:56,w:4,h:.22,d:14,role:'roof'},...[-22].flatMap(x=>[50,56].map(z=>({x,y:1.65,z,w:.18,h:3.3,d:.18,role:'post'}))),{x:0,y:3.4,z:62,w:46,h:.22,d:4,role:'roof'},...[-22,-11,0,11,22].map(x=>({x,y:1.65,z:63,w:.18,h:3.3,d:.18,role:'post'}))];
const originals=['mere-city:lot:10503','mere-city:lot:10505'].map(id=>registry.parcels.find(r=>r.originalId===id).lot);
const positions=[{x:0,z:77,w:36,d:20,h:12.0,rotation:0},{x:-30,z:54,w:30,d:14,h:6.1,rotation:-Math.PI/2}];
const replace=originals.map((old,i)=>{const a=positions[i],w=civicWorld(p,a.x,a.z),lot={...old,...w,y:civicHeight(p,a.x,a.z)+.12,width:a.w,depth:a.d,height:a.h,angle:p.angle+a.rotation,architectureFamily:'masonry',floors:i?2:4,offset:i?52:77,lotHalfWidth:a.w/2+1,near:0,far:a.d+3,pilotRole:i?'closed-cafe':'civic-front',pilotCentre:p.id};lot.colliders=countyBuildingMassing(lot).masses.map(m=>({center:[m.x,m.y,m.z],halfExtents:[m.w/2,m.h/2,m.d/2]}));return lot;});
// Preserve other intentional edits in this candidate rather than overwriting.
const editFile=path.join(paths.inputs,'parcel-edits.json'),oldEdits=JSON.parse(fs.readFileSync(editFile));
const ids=new Set(replace.map(l=>l.id)),edits={...oldEdits,replace:[...(oldEdits.replace||[]).filter(l=>!ids.has(l.id)),...replace]};
// Shelter colliders are owned by the retained civic parcel and streamed with it.
const civic=replace[0];for(const s of p.solids){const q=civicWorld(p,s.x,s.z),dx=q.x-civic.x,dz=q.z-civic.z,c=Math.cos(civic.angle),sn=Math.sin(civic.angle);civic.colliders.push({center:[c*dx-sn*dz,p.y+s.y-civic.y,sn*dx+c*dz],halfExtents:[s.w/2,s.h/2,s.d/2],rotationY:p.angle-civic.angle});}
const lots=applyParcelEdits(registry,edits);
fs.rmSync(path.join(paths.root,'validated.json'),{force:true});fs.writeFileSync(editFile,JSON.stringify(edits,null,2));
// Bake polygon partitioning once; no clipping work at streaming time.
const cuts=county.cellsNear(p.x,p.z,130,false,{profiled:false}).filter(c=>c.structure!=='deck').flatMap(c=>c.pavement||[roadPolygon(c)]),placed=[];p.pavement=[];
for(const item of [...civicLanePolygons(p).map(polygon=>({polygon,surface:'asphalt'})),...p.paving.map(r=>({polygon:civicRect(p,r),surface:r.surface||'concrete'}))]){let pieces=[item.polygon];for(const cut of [...cuts,...placed])pieces=pieces.flatMap(q=>subtractRoadPolygon(q,cut));for(const polygon of pieces)if(Math.abs(polygonArea(polygon))>.001)p.pavement.push({polygon,surface:item.surface});placed.push(item.polygon);}
const manifest={...county.manifest,districtLots:lots,civicSpaces:[...(county.manifest.civicSpaces||[]).filter(s=>s.id!==p.id),p]};
fs.writeFileSync(path.join(paths.atlas,'manifest.json.gz'),gzipSync(JSON.stringify(manifest)));
fs.writeFileSync(path.join(paths.inputs,'civic-spaces.json'),JSON.stringify(manifest.civicSpaces,null,2));
console.log(JSON.stringify({id:p.id,changedParcels:replace.map(l=>l.id),preservedParcels:lots.length-2,roadBuffersChanged:false}));
