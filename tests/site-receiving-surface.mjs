import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {basename,resolve} from 'node:path';
import {loadCountyAtlas} from '../src/county-atlas.js';
import {indexRoadNetwork,roadCells,worldRoadPoint} from '../src/destination-road-network.js';
import {siteReceivingRoad} from '../src/site-receiving-road.js';
import {COUNTY_ASSET_ROOT} from '../src/county-release.js';

const root=resolve(process.env.COUNTY_ATLAS_ROOT||new URL('../public'+COUNTY_ASSET_ROOT,import.meta.url).pathname);
const county=await loadCountyAtlas(async path=>new Response(await readFile(resolve(root,basename(path)))));
const roadWorld={county,roadCenter:z=>county.trunkAt(z).x,roadHeight:z=>county.trunkAt(z).y,roadHalfWidth:z=>county.trunkAt(z).halfWidth};
const gates=[];
for(const site of county.sites){
 const receiving=siteReceivingRoad(roadWorld,site);
 site.journey.world=receiving;indexRoadNetwork(site.journey);roadCells(site);
 for(const port of site.journey.junctions.filter(j=>j.edge==='main'||j.edge==='exit')){
  const record=site.receivingRoad;
  const road=record?county.candidates(port.x,port.z).find(c=>c.edge===record.id):county.trunkAt(port.z);
  const delta=road?Math.abs(road.y-port.y):null;
  const ref=receiving.roadCenter(port.z);
  const route=site.journey.edges.find(e=>e.id===port.edge), ps=port.edge==='main'?route.points:route.points.slice().reverse();
  const q=worldRoadPoint(site,ps[0].x,ps[0].z);
  gates.push({site:site.id,edge:port.edge,receivingRoad:record?.id??'legacy trunk',resolved:Boolean(road),
   gradeStepM:delta,offsetM:Math.abs(ref-port.x),outerEdgeGapM:road?record?Math.max(0,road.distance-road.width/2):Math.max(0,Math.abs(road.x-port.x)-road.halfWidth):null,endpointGapM:Math.hypot(port.x-q.x,port.z-q.z)});
 }
}
console.log(JSON.stringify(gates,null,2));
assert.equal(gates.length,24);
for (const gate of gates) {
 assert(gate.resolved,JSON.stringify(gate));
 assert(gate.gradeStepM<.22&&gate.outerEdgeGapM<.65&&gate.endpointGapM<.05,JSON.stringify(gate));
}
