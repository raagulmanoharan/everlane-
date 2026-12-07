import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {basename,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {COUNTY_ASSET_ROOT} from '../src/county-release.js';
import {loadCountyAtlas} from '../src/county-atlas.js';
import {roadCells,indexRoadNetwork,roadSurfaceCandidates} from '../src/destination-road-network.js';
import {siteReceivingRoad} from '../src/site-receiving-road.js';
import {roadCurvature,SHARP_SITE_BEND} from '../src/road-guardrails.js';

const root=resolve(process.env.COUNTY_ATLAS_ROOT||fileURLToPath(new URL('../public'+COUNTY_ASSET_ROOT,import.meta.url)));
const county=await loadCountyAtlas(async f=>new Response(await readFile(resolve(root,basename(f)))));
const world={county,roadCenter:z=>county.trunkAt(z).x,roadHalfWidth:z=>county.trunkAt(z).halfWidth,roadHeight:z=>county.trunkAt(z).y};
let sampled=0,protectedSamples=0,junctionOpenings=0;
assert.equal(county.sites.length,12);
for(const p of county.sites){
 const receiving=siteReceivingRoad(world,p);p.journey.world=receiving;indexRoadNetwork(p.journey);
 const cells=roadCells(p),byPoint=new Map(cells.map(cell=>[cell.edge+':'+cell.index,cell]));
 for(const edge of p.journey.edges.filter(e=>e.id==='main'||e.id==='exit')){
  const points=edge.points;
  for(let i=3;i<points.length-3;i++){
   const a=points[i-3],b=points[i],c=points[i+3];
   if(roadCurvature(a,b,c)<SHARP_SITE_BEND)continue;
   const outside=(b.x-a.x)*(c.z-b.z)-(b.z-a.z)*(c.x-b.x)>0?0:1;
   const cell=byPoint.get(edge.id+':'+i);
   assert(cell);
   sampled++;
   if(cell.rails[outside]){protectedSamples++;continue;}
   const start=cell.points[outside],end=cell.points[outside+2];
   const pathCrosses=[start,start.map((v,k)=>(v+end[k])/2),end].some(([x,y,z])=>
    (Math.abs(x-receiving.roadCenter(z))<receiving.roadHalfWidth(z)+2.5&&Math.abs(y-receiving.roadHeight(z))<1)||
    roadSurfaceCandidates(p,x,z,{worldSpace:true}).some(q=>q.edge!==edge.id&&q.distance<q.width/2+1&&Math.abs(q.surfaceY-y)<.5)
   );
   assert(pathCrosses,`${p.id}/${edge.id}/${b.s.toFixed(1)} lacks an outside rail on a sharp bend`);
   junctionOpenings++;
  }
 }
}
assert(sampled>100);
console.log(JSON.stringify({sites:county.sites.length,sampled,protectedSamples,junctionOpenings}));
