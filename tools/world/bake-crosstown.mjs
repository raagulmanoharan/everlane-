// Derive one bounded city edit from the complete High Pass release. Run after
// candidate-atlas init. Do not regenerate the old county-layout source, which
// predates the measured routes, improved roads and frozen discovery addresses.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readAtlas} from './read-atlas.mjs';
import {candidatePaths} from './candidate-paths.mjs';
import {applyParcelEdits} from './parcel-registry.mjs';
import {prepareRoadPaving} from '../../src/road-paving.js';
import {packPavement} from '../../src/county-pavement.js';
import {junctionApron} from '../../src/junction-apron.js';
import {WEST,DATUM,AVENUE,STREETS,ease,crosstownBend,hill} from '../../src/crosstown.js';

const {atlas:root,inputs}=candidatePaths();
const county=readAtlas(root),m=county.manifest,roads=county.roads;
if(m.crosstown||!m.uplandBends)throw Error('Use the unedited High Pass release');
const hash=p=>createHash('sha256').update(new Uint8Array(p.buffer)).digest('hex');
if(hash(county.points)!==m.sha256)throw Error('Road input changed');
const points=new Float32Array(county.points.length+3*8*10);
points.set(county.points);
const byId=items=>new Map(items.map(i=>[i.id,i]));
const nodes=byId(m.nodes),junctions=byId(m.junctions),moves=byId(m.movements);
const links=new Map(m.graph.map(e=>[e.road,e]));
const local=new Set(),portals=new Map();
const add=(x,z,d,t)=>({x:x+t*d.x,z:z+t*d.z});
const line=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const block=i=>'mere-city:block:'+i+':8';
const arm=(i,k)=>block(i)+'/arm-'+k;
const avenue=(i,k)=>AVENUE+'/part-'+i+'-'+k;
const centres=[];
function placePortal(id,origin,dir,run){
  const node=nodes.get(id);
  Object.assign(node,add(origin.x,origin.z,dir,run),{y:origin.y,junctionOrigin:origin.id});
  portals.set(id,{origin,dir});
}
// Keep the outside arms in their registered order. The two halves of Pump
// Street meet the avenue separately, with a short link between their turns.
for(let i=10;i<=13;i++){
  const id=block(i),base=junctions.get(id),n=nodes.get(id);
  const dirs=[0,1,2,3].map(k=>{
    const a=nodes.get(arm(i,k)),dx=a.x-n.x,dz=a.z-n.z,l=Math.hypot(dx,dz);
    return {x:dx/l,z:dz/l};
  });
  const y=DATUM+hill(base.x-WEST);
  let east=base;
  if(i===13){
    const clone=(id,coords)=>{const p={...n,id,...coords,y};nodes.set(id,p);m.nodes.push(p);return p;};
    east={...base,id:id+'-east',...add(n.x,n.z,dirs[1],25),radius:37,y};
    clone(east.id,east);m.junctions.push(east);junctions.set(east.id,east);
    Object.assign(base,add(n.x,n.z,dirs[0],25));
    const left=id+'/link-west',right=east.id+'/link-east';
    clone(left,{});clone(right,{});
    placePortal(left,base,dirs[1],19);
    placePortal(right,east,dirs[0],19);
    for(const [part,from,to] of [[0,id,left],[1,left,right],[2,right,east.id]]){
      const name=id+'/through-'+part;
      const r={...roads.get(avenue(i,1)),id:name,start:m.pointFloats/8,count:10,connections:[{node:from,s:0},{node:to,s:0}]};
      m.pointFloats+=80;
      const edge={id:name+':1',road:name,from,to};
      roads.set(name,r);m.roads.push(r);links.set(name,edge);m.graph.push(edge);
    }
    links.get(avenue(i,1)).from=east.id;
    links.get('mere-city:north:13/part-8-1').from=east.id;
    for(const [turn,from] of [['0-3',right],['1-2',left]])links.get(id+'/turn-'+turn).from=from;
  }
  Object.assign(base,{y,radius:38});
  Object.assign(n,{x:base.x,z:base.z,y});
  const span=i===10?22:19;
  for(let k=0;k<4;k++)placePortal(arm(i,k),k%2?east:base,dirs[k],span);
  for(const j of new Set([base,east]))centres.push({...j,street:STREETS[i-10],side:i===13?(j===base?-1:1):0});
}
const p=points;
function bakeRoad(r){
  const edge=links.get(r.id);
  if(!edge)return;
  const head=portals.get(edge.from),tail=portals.get(edge.to);
  if(!head&&!tail)return;
  const a=nodes.get(edge.from),b=nodes.get(edge.to);
  local.add(r);r.crosstown=true;
  const isTurn=!!r.junction,isMain=r.parent===AVENUE;
  const corner=head?.origin||tail?.origin;
  if(isTurn){
    if(head.origin!==tail.origin)throw Error('Mismatched fork '+r.id);
    r.junction=corner.id;
    Object.assign(moves.get(r.id),{from:a.id,to:b.id,junction:corner.id});
  }
  const central=isTurn||a.id===corner.id||b.id===corner.id||r.id.includes('/through-');
  if(central)r.junctionFlat=true;
  if(!isMain)r.name=centres.find(c=>c.id===corner.id).street;
  const start=r.start*8,end=(r.start+r.count-1)*8;
  const at=(i)=>({x:p[i],z:p[i+2]});
  const offsets=[a,b].map((node,i)=>{const old=at(i?end:start);return {x:node.x-old.x,z:node.z-old.z};});
  const smoothEnd=t=>t*t*(3-2*t);
  // Interpolate from the surveyed tangents around the original end stations.
  const control1=line(a,corner,.552285),control2=line(b,corner,.552285);
  let length=0;
  for(let i=0;i<r.count;i++){
    const t=i/(r.count-1),k=start+i*8,u=1-t;
    let x,z,y;
    if(isTurn){
      const bez=key=>a[key]*u**3+3*control1[key]*t*u*u+3*control2[key]*t*t*u+b[key]*t**3;
      x=bez('x');z=bez('z');y=corner.y;
    }else if(central){
      ({x,z}=line(a,b,t));y=corner.y;
    }else{
      // Preserve the first/last samples where the neighbouring unedited
      // junction still owns its clipping geometry.
      const f=head?(tail?smoothEnd(u):1-ease(0,.70,t)):0;
      const g=tail?(head?1-f:ease(.30,1,t)):0;
      x=p[k]+offsets[0].x*f+offsets[1].x*g;
      z=p[k+2]+offsets[0].z*f+offsets[1].z*g;
      if(isMain)z+=crosstownBend(x-WEST);
      y=isMain?DATUM+hill(x-WEST):DATUM+(corner.y-DATUM)*(1-ease(20,96,Math.abs(z-corner.z)));
    }
    p[k]=x;p[k+1]=y;p[k+2]=z;
    if(i)length+=Math.hypot(p[k]-p[k-8],p[k+2]-p[k-6]);
    p[k+3]=length;
    if(central||head&&i<r.count-5||tail&&i>=4){
      p[k+6]=isTurn?56:0;
      delete m.pavementOffsets[k/8];
    }
  }
  for(let k=start;k<=end;k+=8){
    const prev=Math.max(start,k-8),next=Math.min(end,k+8);
    if(!central&&(!head&&k<start+24||!tail&&k>end-24))continue;
    const dx=p[next]-p[prev],dz=p[next+2]-p[prev+2],run=Math.hypot(dx,dz);
    p[k+4]=dx/run;p[k+5]=dz/run;
  }
  r.connections=[{node:a.id,s:0},{node:b.id,s:length}];
  edge.length=r.length=length;
}
for(const r of m.roads)bakeRoad(r);

// Establish a single owner for every piece of asphalt. Give the straight
// carriageway precedence, then cut the turning fillets against both roads.
const cells=[];
for(const [i,r] of approach){
  if(i>=r.start+r.count-1)continue;
  const edge=(j,sign)=>{
    const k=j*8,d=r.width*.5*sign;
    return [p[k]+d*p[k+5],p[k+1]+.055,p[k+2]-d*p[k+4]];
  };
  let points=[edge(i,1),edge(i,-1),edge(i+1,1),edge(i+1,-1)];
  if(r.junction)points=junctionApron(points,junctions.get(r.junction));
  cells.push({points,edge:r.id,pointIndex:i,index:i-r.start,role:r.parent===AVENUE?'main':r.kind});
}
const cuts={};
for(const cell of prepareRoadPaving(cells.sort((a,b)=>Number(!!roads.get(a.edge).junction)-Number(!!roads.get(b.edge).junction)))){
  if(cell.pavement)cuts[cell.pointIndex]={faces:cell.pavement,cutters:cell.pavementCuts};
}
const {data,offsets}=packPavement(cuts);
const origin=m.pavementFloats;
for(const [k,v] of Object.entries(offsets))m.pavementOffsets[k]=origin+v;
const write=(name,bytes)=>fs.writeFileSync(path.join(root,name),gzipSync(bytes,{level:9}));
write('crosstown-paving.bin.gz',new Uint8Array(data.buffer));
m.buffers.pavement.push('crosstown-paving.bin.gz');
m.pavementFloats+=data.length;
let offset=0;
for(const name of m.buffers.roads){
  const original=gunzipSync(fs.readFileSync(path.join(root,name)));
  const bytes=Buffer.from(p.buffer,offset,original.length);
  if(!bytes.equals(original))write(name,bytes);
  offset+=bytes.length;
}
if(offset+8*30*4!==p.byteLength)throw Error('Unexpected point packing');
write('crosstown-links.bin.gz',Buffer.from(p.buffer,offset));
m.buffers.roads.push('crosstown-links.bin.gz');
m.sha256=hash(p);
const sections=[];
const main=[...local].filter(r=>r.parent===AVENUE).sort((a,b)=>p[a.start*8]-p[b.start*8]);
let s=-p[(main[0].start+32)*8+3];
for(const r of main){
  sections.push({road:r.id,start:s,end:s+r.length});
  s+=r.length;
}
m.crosstown={origin,sections,centres};
m.statistics.roadKilometres+=[...local].reduce((total,r)=>{
  const k=r.start+r.count-1;
  return total+r.length-(county.points[k*8+3]||0);
},0)/1000;

// Preserve all parcel IDs and numeric seeds. Refit frontages to the new
// tangents, with deliberate setbacks for the two drivable forecourts.
const edits={replace:[]};
for(const original of m.districtLots){
  const r=roads.get(original.countyRoad);
  if(!local.has(r))continue;
  const lot=structuredClone(original),main=r.parent===AVENUE;
  const role=lot.id==='mere-city:lot:10254'?'works':lot.id==='mere-city:lot:10270'?'pump':main?'shops':'side';
  const k0=r.start*8,k1=(r.start+r.count-1)*8;
  let i=k0;
  while(i+8<k1&&county.points[i+11]<lot.station)i+=8;
  const ratio=Math.max(0,Math.min(1,(lot.station-county.points[i+3])/(county.points[i+11]-county.points[i+3])));
  const value=j=>p[i+j]+ratio*(p[i+8+j]-p[i+j]);
  const tx=value(4),tz=value(5),n=Math.hypot(tx,tz);
  const nx=tz*lot.side/n,nz=-tx*lot.side/n;
  if(main){
    const family=Number(lot.id.split(':').at(-1));
    lot.floors=role==='works'||role==='pump'?2:3+((family*13)%3);
    lot.height=lot.floors*2.95+1.1;
    lot.width=Math.min(lot.width,32);
    lot.depth=Math.min(lot.depth,16);
    lot.offset=lot.depth*.5+12.8+(family%3)*.65;
    if(role==='works')lot.offset=72;
    if(role==='pump')lot.offset=55;
    lot.colliders=[{center:[0,lot.height/2,0],halfExtents:[lot.width/2,lot.height/2,lot.depth/2]}];
  }
  Object.assign(lot,{x:value(0)+nx*lot.offset,z:value(2)+nz*lot.offset,roadX:value(0),routeZ:value(2),nx,nz,
    y:value(1)+.12,angle:Math.atan2(nx,nz),station:value(3),lotHalfWidth:lot.width/2+2,
    near:lot.offset-lot.depth/2-2,far:lot.offset+lot.depth/2+2,crosstown:role});
  if(role==='works'||role==='pump'){
    const site={x:lot.roadX,z:lot.routeZ,y:lot.y-.12,nx,nz,angle:lot.angle};
    m.crosstown[role]=site;
  }
  edits.replace.push(lot);
}
const registry=JSON.parse(fs.readFileSync(path.join(inputs,'parcel-registry.json')));
m.districtLots=applyParcelEdits(registry,edits);
fs.writeFileSync(path.join(inputs,'parcel-edits.json'),JSON.stringify(edits,null,2)+'\n');
write('manifest.json.gz',JSON.stringify(m));
console.log({roads:local.size,parcels:edits.replace.length,sections:sections.length,works:m.crosstown.works,pump:m.crosstown.pump,checksum:m.sha256});
