// Explicit, offline address migration. Original IDs and model specifications are
// retained; whole access networks are rebuilt against measured county roads.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readAtlas} from './read-atlas.mjs';
import {candidatePaths} from './candidate-paths.mjs';
import {World} from '../../src/world.js';
import {createCountyRoute} from '../../src/county-route.js';
import {createJourney,JOURNEY_STYLES} from '../../src/authored-journeys.js';
import {sitePoint} from '../../src/authored-sites.js';
import {siteReceivingRoad} from '../../src/site-receiving-road.js';
import {coastDistance} from '../../src/county-coast.js';
import {roadApproachHeading} from '../../src/sign-orientation.js';
import {clearBillboardRoads,createClueRoadQuery} from '../../src/clue-road-clearance.js';
import {nearestRoadSurface,indexRoadNetwork} from '../../src/destination-road-network.js';
import {applyParcelEdits} from './parcel-registry.mjs';
const plain=v=>JSON.parse(JSON.stringify(v,(k,v)=>k==='world'||k==='grid'?undefined:v));
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const REGIONAL_DESTINATIONS = [
 {id:'keeper_pier',region:'Greywater Coast',x:-29000,z:-46000,coast:true,side:-1},
 {id:'north_observatory',region:'Northern Uplands',x:14000,z:-6000},
 {id:'last_mile_overlook',region:'Pine Reach Escarpment',x:25500,z:-30000},
 {id:'reservoir_steps',region:'Mere Reservoir',x:17700,z:-48500},
 {id:'orchard_screen',region:'North Fell Countryside',x:-15000,z:-4000},
 {id:'departure_court',region:'Dunwich Outskirts',x:13000,z:-55000},
 {id:'relay_garden',region:'Southern Uplands',x:-8000,z:-67000},
 {id:'blue_hour_lido',region:'Bracken Lakes',x:-23500,z:-6500},
 {id:'echo_underpass',region:'Mere City Eastern Approach',retain:true},
 {id:'winter_conservatory',region:'Mere Downs',x:-18000,z:-49000},
 {id:'hollow_grove',region:'Blackwater Forest',x:-21000,z:-29000},
 {id:'sad_hill',region:'Ash Basin',x:20000,z:-62000},
];
function receivingSections(atlas){
 const out=[];
 for(const road of atlas.manifest.roads){
  if(road.count<180||road.urban||road.junction)continue;
  const points=[];
  for(let i=road.start;i<road.start+road.count;i++){const k=i*8;points.push({x:atlas.points[k],y:atlas.points[k+1],z:atlas.points[k+2],s:atlas.points[k+3],flags:atlas.points[k+6],tx:atlas.points[k+4]});}
  if(points[0].z>points.at(-1).z)points.reverse();
  if(points.at(-1).z-points[0].z<1500||points.some((q,i)=>q.flags&4||i&&(q.z<=points[i-1].z||Math.abs(q.tx)>.65)))continue;
  out.push({id:road.id,name:road.name,width:road.width,points:points.map(({x,y,z,s})=>({x,y,z,s}))});
 }
 return out;
}
export function relocateDiscoveries(workspace){
 const paths=candidatePaths(['--workspace',workspace]),county=readAtlas(paths.atlas),before=plain(county.sites);
 if(county.manifest.discoveryMigration)throw Error('This atlas already has a discovery migration');
 const world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
 const sections=receivingSections(county),sites=[],receipt={version:1,authorization:'User explicitly requested spreading the existing locations across the county on 2026-11-06.',baselineSitesHash:hash(before),sites:[]};
 for(const target of REGIONAL_DESTINATIONS){
  const old=before.find(p=>p.id===target.id);
  if(target.retain){sites.push(old);receipt.sites.push({id:old.id,retained:true,region:target.region,before:{x:old.x,y:old.y,z:old.z,angle:old.angle},after:{x:old.x,y:old.y,z:old.z,angle:old.angle}});continue;}
  const candidates=[];
  for(const road of sections){
   const mid=road.points[road.points.length>>1];if(Math.hypot(mid.x-target.x,mid.z-target.z)>(target.coast?26000:9000))continue;
   const margin=target.id==='north_observatory'?1250:650;
   for(let z=road.points[0].z+margin;z<road.points.at(-1).z-margin;z+=180){
    for(const side of target.side?[target.side]:[-1,1])for(const run of (target.coast?[160,220,280,360]:JOURNEY_STYLES[old.id].runs)){
     const p={...old,z,side,angle:side*Math.PI/2,c:0,s:side,receivingRoad:{...road,regionName:target.region}};
     const receiving=siteReceivingRoad(world,p);p.roadX=receiving.roadCenter(z);p.roadY=receiving.roadHeight(z);p.routeZ=z;p.x=p.roadX+side*(receiving.roadHalfWidth(z)+run+p.depth/2);p.entryZ=side*(p.roadX+side*receiving.roadHalfWidth(z)-p.x);p.approachRun=-p.depth/2-p.entryZ;
     if(sites.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<4000)||!county.inside(p.x,p.z,1500))continue;
     if(target.coast&&(coastDistance(p.x,p.z)<65||coastDistance(p.x,p.z)>2200))continue;
     let bad=false;const heights=[];
     for(const ix of [-.6,0,.6])for(const iz of target.coast?[-.6,-.3,0]:[-.6,0,.6]){const q=sitePoint(p,ix*p.width,iz*p.depth);if(county.waterLevelAt(q.x,q.z)!==null||county.nearest(q.x,q.z)?.distance<70)bad=true;heights.push(county.terrainAt(q.x,q.z));}
     if(bad)continue;
     const mean=heights.reduce((s,h)=>s+h,0)/heights.length;p.y=Math.max(p.roadY-run*.028,Math.min(p.roadY+run*.028,mean));
     const earthwork=Math.max(...heights.map(h=>Math.abs(h-p.y)));if(earthwork>35)continue;
     candidates.push({p,score:Math.hypot(p.x-target.x,p.z-target.z)*.004+earthwork*1.5,earthwork});
    }
   }
  }
  candidates.sort((a,b)=>a.score-b.score);let best,failures={};
  for(const candidate of candidates.slice(0,160)){
   const p=candidate.p;let j;
   try{j=createJourney(p,world,{coarse:true});}catch(e){failures[e.message]=(failures[e.message]||0)+1;continue;}
   const zs=j.edges.flatMap(e=>e.points.map(q=>sitePoint(p,q.x,q.z).z));
   if(Math.min(...zs)<p.receivingRoad.points[0].z+180||Math.max(...zs)>p.receivingRoad.points.at(-1).z-180){failures.range=(failures.range||0)+1;continue;}
   if(j.maxGrade>.08){failures.grade=(failures.grade||0)+1;continue;}
   let bad=false,cut=0;
   for(const edge of j.edges)for(const q of edge.points){
    const v=sitePoint(p,q.x,q.z);if(county.waterLevelAt(v.x,v.z)!==null){bad=true;break;}
    cut=Math.max(cut,Math.abs(county.terrainAt(v.x,v.z)-q.y));
    const road=county.nearest(v.x,v.z);
    if(road&&road.distance<road.width/2+edge.width/2+8&&road.edge!==p.receivingRoad.id){bad=true;break;}
   }
   if(bad){failures.obstruction=(failures.obstruction||0)+1;continue;}
   if(cut>40){failures.cut=(failures.cut||0)+1;continue;}
   const score=candidate.score+cut*.6;
   if(best&&best.score<=score)continue;
   p.journey=createJourney(p,world);if(p.journey.maxGrade>.084)continue;
   p.approachLength=p.journey.length;best={p,score,cut};
  }
  if(!best)throw Error(`No safe regional site: ${old.id}; ${candidates.length} candidates; ${JSON.stringify(failures)}`);
  const p=plain(best.p);sites.push(p);receipt.sites.push({id:p.id,region:target.region,before:{x:old.x,y:old.y,z:old.z,angle:old.angle},after:{x:p.x,y:p.y,z:p.z,angle:p.angle},receivingRoad:p.receivingRoad.id,earthwork:best.cut});
  console.log(JSON.stringify({id:p.id,x:p.x,z:p.z,road:p.receivingRoad.id,grade:p.journey.maxGrade,cut:best.cut}));
 }
 for(const p of sites)indexRoadNetwork(p.journey);
 // Distant reference boards keep their existing safe roadside positions. Local
 // direction boards and maps are rebuilt on the destination's receiving road.
 const clues=county.manifest.clues.map(old=>{
  const p=sites.find(s=>s.id===old.siteId);if(!p.receivingRoad||old.id.startsWith('county-reference:'))return old;
  const receiving=siteReceivingRoad(world,p),entry=p.journey.junctions.find(j=>j.edge==='main');
  const z=Math.min(p.receivingRoad.points.at(-1).z-90,entry.z+(old.kind==='map'?380:220));
  const width=old.kind==='map'?13:p.billboard.width,side=p.side,x=receiving.roadCenter(z)+side*(receiving.roadHalfWidth(z)+width/2+22),y=county.terrainAt(x,z);
  const angle=roadApproachHeading(receiving,x,z,70)+Math.PI;
  const footHeights=[-width*.32,width*.32].map(dx=>county.terrainAt(x+Math.cos(angle)*dx,z-Math.sin(angle)*dx)-y);
  return {...old,x,y,z,side,angle,footHeights};
 });
 const roadAt=createClueRoadQuery(world,sites);
 const admitted=clearBillboardRoads(clues,{widthFor:c=>c.billboardWidth||sites.find(p=>p.id===c.siteId).billboard.width,roadAt,heightAt:(x,z)=>county.terrainAt(x,z),validPoint:(x,z)=>county.inside(x,z)&&county.waterLevelAt(x,z)===null});
 // Only parcels whose actual footprint occupies the new road/site reservation
 // are removed. Every surviving record retains its ID and appearance seed.
 const removed=[];
 for(const lot of county.manifest.districtLots){
  const conflict=sites.some(p=>{
   if(!p.receivingRoad||Math.abs(lot.x-p.x)>2200||Math.abs(lot.z-p.z)>2200)return false;
   const dx=lot.x-p.x,dz=lot.z-p.z,lx=p.c*dx-p.s*dz,lz=p.s*dx+p.c*dz;
   if(Math.abs(lx)<p.width/2+Math.max(lot.width,lot.depth)/2+10&&Math.abs(lz)<p.depth/2+Math.max(lot.width,lot.depth)/2+10)return true;
   const angle=lot.angle-p.angle,c=Math.cos(angle),s=Math.sin(angle);
   const q=nearestRoadSurface(p,lx,lz,{structure:'ground'});if(!q)return false;
   const reach=(Math.abs(q.tz*c+q.tx*s)*lot.width+Math.abs(q.tz*s-q.tx*c)*lot.depth)/2;
   return q.distance<q.width/2+reach+4;
  });
  if(conflict)removed.push(lot.id);
 }
 const edits={remove:removed,replace:[],add:[]},registry=JSON.parse(fs.readFileSync(path.join(paths.inputs,'parcel-registry.json')));
 receipt.removedObstructingParcels=removed;
 const migration={version:1,baselineSitesHash:receipt.baselineSitesHash,sites:receipt.sites};
 fs.rmSync(path.join(paths.root,'validated.json'),{force:true});
 fs.writeFileSync(path.join(paths.atlas,'sites.json'),JSON.stringify(plain(sites)));
 fs.writeFileSync(path.join(paths.atlas,'manifest.json.gz'),gzipSync(JSON.stringify({...county.manifest,clues:admitted,discoveryMigration:migration,districtLots:applyParcelEdits(registry,edits)})));
 fs.writeFileSync(path.join(paths.inputs,'parcel-edits.json'),JSON.stringify(edits,null,2)+'\n');
 fs.writeFileSync(path.join(paths.inputs,'discovery-relocation.json'),JSON.stringify(receipt,null,2)+'\n');
 fs.writeFileSync(path.join(paths.inputs,'county-clues.json'),JSON.stringify(admitted));
 return receipt;
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)relocateDiscoveries(candidatePaths().root);
