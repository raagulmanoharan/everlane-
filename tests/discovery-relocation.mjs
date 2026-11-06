import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {validateDiscoveryMigration} from '../tools/world/discovery-migration.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {siteReceivingRoad,destinationStart} from '../src/site-receiving-road.js';
import {sitePoint,discoveryDirections} from '../src/authored-sites.js';
import {surveyMapPath,atSurveyArrival,surveyAddress} from '../src/survey-wayfinding.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {roadSurfaceCandidates} from '../src/destination-road-network.js';
import {authoredRoadCellsNear,receivingCell} from '../src/authored-road-surfaces.js';
const root=process.env.COUNTY_ATLAS_ROOT;
assert(root,'Set COUNTY_ATLAS_ROOT to the explicit migration candidate');
const county=readAtlas(root),baseline=readAtlas('public/world/mere-v2'),migration=county.manifest.discoveryMigration;
validateDiscoveryMigration(baseline.sites,county.sites,migration,{baselineSitesHash:migration.baselineSitesHash,sites:migration.sites});
const world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
const moved=county.sites.filter(p=>p.receivingRoad);
assert.equal(moved.length,11);assert.equal(county.sites.length,12);
const xs=county.sites.map(p=>p.x),zs=county.sites.map(p=>p.z);
assert(Math.max(...xs)-Math.min(...xs)>45000);assert(Math.max(...zs)-Math.min(...zs)>60000);
for(const a of county.sites)for(const b of county.sites)if(a!==b)assert(Math.hypot(a.x-b.x,a.z-b.z)>4000,'destinations must not form another cluster');
const oldLots=new Map(baseline.manifest.districtLots.map(p=>[p.id,p]));
for(const lot of county.manifest.districtLots)assert.deepEqual(lot,oldLots.get(lot.id),'surviving parcels keep their exact appearance');
let junctions=0,roadSamples=0,signs=0;
for(const p of world.authored().all()){
 const receiving=siteReceivingRoad(world,p);
 assert.equal(siteReceivingRoad(receiving,p),receiving,'adapter nesting must not allocate');
 if(p.receivingRoad){
  const r=county.roads.get(p.receivingRoad.id);assert(r);
  for(const q of p.receivingRoad.points){
   let found=false;for(let i=r.start;i<r.start+r.count;i++)if(county.points[i*8]===q.x&&county.points[i*8+2]===q.z){assert.equal(county.points[i*8+1],q.y);found=true;break;}
   assert(found,'receiving route must be actual baked geography');
  }
  const start=destinationStart(world,p),road=county.nearest(start.x,start.z);
  assert.equal(road.edge,r.id);assert(road.distance<r.width/2-1,'old destination URLs start inside the new road');
  assert(discoveryDirections(p,'old-seed','https://example.test/?qa=1').text.includes(p.receivingRoad.name));
  assert(surveyAddress(p).includes(p.receivingRoad.regionName));
 }
 for(const j of p.journey.junctions){
  if(p.receivingRoad){const road=county.nearest(j.x,j.z);assert.equal(road.edge,p.receivingRoad.id);assert(Math.abs(road.y-j.y)<.12);assert(Math.abs(road.distance-road.width/2)<.15);}
  junctions++;
 }
 for(const e of p.journey.edges)for(let i=1;i<e.points.length;i++){
  const a=e.points[i-1],q=e.points[i];assert(Math.abs(q.y-a.y)/Math.hypot(q.x-a.x,q.z-a.z)<.0841);
  if(i%15)continue;
  const v=sitePoint(p,q.x,q.z),h=world.driveSurfaceAt(v.x,v.z,q.y+1.2);
  assert(h&&Math.abs(h.surfaceY-q.y-.055)<.3,`${p.id}/${e.id} missing support`);roadSamples++;
 }
 const clue=county.manifest.clues.find(c=>c.siteId===p.id&&c.kind==='map');
 const map=surveyMapPath(world,p,clue);for(const q of map.road)assert(Math.abs(q.x-receiving.roadCenter(q.z))<1e-6);
 const arrival=p.arrivalVolumes?.[0]||p.forecourt,v=sitePoint(p,arrival.x,arrival.z);assert(atSurveyArrival(p,{...v,y:p.y+(arrival.y||0)+1}));
 const ss=journeyWayfinding(world,p);for(const s of ss.filter(s=>['entrance','return-mouth'].includes(s.role)))assert(Math.abs(s.x-receiving.roadCenter(s.z))<receiving.roadHalfWidth(s.z)+8);signs+=ss.length;
}
// Render and physics callers must share the same bounded opening decision.
for(const p of moved)for(const j of p.journey.junctions)for(const cell of county.cellsNear(j.x,j.z,25)){
 const actual=authoredRoadCellsNear(world,j.x,j.z,25).find(c=>c.id===cell.id);
 assert.deepEqual(actual?.rails,receivingCell(world,cell).rails);
}
assert.throws(()=>validateDiscoveryMigration(baseline.sites,county.sites,{...migration,baselineSitesHash:'wrong'},{sites:migration.sites}));
const damaged=structuredClone(county.sites);damaged[0].id='new-lighthouse';assert.throws(()=>validateDiscoveryMigration(baseline.sites,damaged,migration,{sites:migration.sites}));
console.log(JSON.stringify({passed:true,moved:moved.length,retained:'echo_underpass',identities:12,junctions,roadSamples,signs,unchangedParcels:county.manifest.districtLots.length,removedObstructingParcels:oldLots.size-county.manifest.districtLots.length,spanKm:[(Math.max(...xs)-Math.min(...xs))/1000,(Math.max(...zs)-Math.min(...zs))/1000]}));
