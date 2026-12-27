// Run on the shipped county with the real terrain, canopy exclusions, sign
// plan and surface mesh. Screenshots and road tests are separate checks.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {World} from '../src/world.js';
import {roadCells,roadSurfaceCandidates} from '../src/destination-road-network.js';
import {siteReceivingRoad} from '../src/site-receiving-road.js';
import {polygonArea,roadPolygon} from '../src/road-paving.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {sitePoint} from '../src/authored-sites.js';
import {countySigns} from '../src/county-wayfinding.js';
import {arrivalPlans,arrivalSurface} from '../src/site-arrivals.js';
import {approachStand} from '../src/approach-woods.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county)
});
const seen=new Set(),counts={},candidates={},tile=x=>Math.floor((x+32)/64);
let minVerge=Infinity,trees=0,maximumPerTile=0;
function checkStand(x,z){
  const cx=tile(x),cz=tile(z),key=cx+','+cz;
  if(seen.has(key))return;
  seen.add(key);
  const roots=approachStand(world,cx,cz);
  if(!roots)return;
  assert.equal(approachStand(world,cx,cz),roots,'no repeated site scans');
  for(const t of roots){
    assert.equal(cx,tile(t.wx));assert.equal(cz,tile(t.wz));
    const id=t.id.split(':')[1];
    candidates[id]=(candidates[id]??0)+1;
  }
  let n=0;
  for(const t of world.treesAt(cx,cz)){
    if(!t.id?.startsWith?.('approach:'))continue;
    const id=t.id.split(':')[1];
    const gap=world.roadClearance(t.wx,t.wz,t.height);
    minVerge=Math.min(gap,minVerge);
    assert(gap>=5.4&&!arrivalSurface(world,t.wx,t.wz),id+' on road');
    assert(!world.waterAt(t.wx,t.wz)&&!world.buildingInfluence(t.wx,t.wz),id+' invalid ground');
    counts[id]=(counts[id]??0)+1;
    trees++;n++;
  }
  maximumPerTile=Math.max(maximumPerTile,n);
}
function around(x,z,radius){
  for(let i=tile(x-radius);i<=tile(x+radius);i++)for(let j=tile(z-radius);j<=tile(z+radius);j++)
    checkStand(64*i,64*j);
}
let panels=0,shoulders=0,minSoil=Infinity,minGap=Infinity,points=0;
const plans=world.authored().all();
for(const p of plans){
  const road=siteReceivingRoad(world,p),gate=p.journey.junctions.find(j=>j.edge==='main');
  const signs=journeyWayfinding(world,p).filter(s=>s.faces.some(f=>f.fingerpost));
  assert.equal(signs.length,1,p.id);
  const [plate]=signs;
  const gap=Math.min(...roadSurfaceCandidates(p,plate.x,plate.z,{worldSpace:true}).map(q=>q.distance-q.width/2));
  minGap=Math.min(gap,minGap);
  assert(gap>=1,p.id+' entrance sign in traffic');
  const outside=gate.side<0?0:1;
  const lead=roadCells(p).filter(c=>c.edge==='main'&&c.fromS<14);
  const edge=([x,,z])=>gate.side*(x-road.roadCenter(z))-road.roadHalfWidth(z);
  assert(Math.abs(edge(lead[0].points[outside]))<.5,p.id+' blunt outer lip');
  assert(edge(lead.at(-1).points[2+outside])>3,p.id+' taper must open to full width');
  let last;
  for(const cell of lead){
    assert(cell.sharedMouth,p.id+' duplicate paint');
    if(['dirt','gravel'].includes(cell.surface))assert.equal(cell.outerMark,undefined);
    else assert.equal(cell.outerMark,outside,p.id+' mark must follow the diverging edge');
    assert(Math.abs(polygonArea(roadPolygon(cell)))>.01,p.id+' collapsed taper');
    if(last)assert.deepEqual(cell.points.slice(0,2),last);
    last=cell.points.slice(2);
    // Check the surface left by the actual triangle clipping pass.
    for(const face of cell.pavement??[cell.points]){
      for(const [x,y,z] of face){
        const soil=y-world.groundHeightAt(x,z);
        minSoil=Math.min(minSoil,soil);
        if(soil<0)console.log('low',p.id,soil,x,z);
        points++;
      }
    }
    shoulders++;
  }
  const main=p.journey.edges.find(e=>e.id==='main');
  for(const q of main.points)if(q.s<610&&q.s%25<8){
    const v=sitePoint(p,q.x,q.z);
    around(v.x,v.z,48);
  }
}
const signs=countySigns(county).filter(s=>s.fingerpost||s.id==='ventilation:bay');
assert.equal(signs.length,7);
for(const sign of signs){
  assert(!arrivalSurface(world,sign.x,sign.z),sign.id+' in driveway');
  const road=county.nearest(sign.x,sign.z,{radius:21});
  assert(road.edge===sign.road&&road.distance>road.width/2+1.7,sign.id+' off shoulder');
}
const lanes=[];
for(const {id,stations,path,gravel} of arrivalPlans(world)){
  if(gravel)assert.equal(signs.filter(s=>s.road===path.receiving).length,2);
  const q=stations.find(s=>s.walk);
  if(q)assert(q.inner>=35&&q.y-q.edge[1]>10&&path.length>240,id+' needs a real ascent');
  for(const s of stations)around(s.x,s.z,44);
  panels+=stations.length-1;
  lanes.push({id,metres:+path.length.toFixed(1),edge:Math.max(...stations.map(s=>s.outer)),
    rise:q?+(q.y-q.edge[1]).toFixed(2):null});
}
const summary={sites:plans.length,lanes,panels,shoulders,points,minSoil,minGap,candidates,counts,trees,maximumPerTile,minVerge};
console.log(JSON.stringify(summary,null,2));
assert.equal(plans.length,12);
assert.equal(Object.keys(counts).length,10);
assert(counts['high-pass']>24&&counts.crescent>24);
assert(maximumPerTile<42);
assert(minSoil>0,'terrain through entrance');
