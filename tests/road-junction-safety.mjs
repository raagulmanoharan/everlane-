import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {World} from '../src/world.js';
import {roadCells} from '../src/destination-road-network.js';
import {roadCurvature,BEND_RAIL_CURVATURE} from '../src/road-guardrails.js';
import {roadPolygon,roadIntersection,roadHeightOn,polygonArea} from '../src/road-paving.js';

const failures=[],report={sites:0,pavementCells:0,clippedCells:0,originalOverlapPairs:0,remainingOverlapPairs:0,groundRailCells:0,minimumApproachRadius:Infinity,maximumGrade:0,highwayBendChecks:0,failures};
const seeds=process.env.ROAD_AUDIT_SEEDS?.split(',').map(Number)||[42,1,-379914100];
const check=(ok,message)=>{if(!ok)failures.push(message);};
const bounds=p=>[Math.min(...p.map(q=>q[0])),Math.max(...p.map(q=>q[0])),Math.min(...p.map(q=>q[2])),Math.max(...p.map(q=>q[2]))];
const faces=c=>(c.pavement||[c.points]).map(p=>p.length===4?roadPolygon({points:p}):p);
function overlaps(cells,label,crossSite=false){
 const grid=new Map(),seen=new Set(),reported=new Set();
 for(let index=0;index<cells.length;index++){
  const cell=cells[index],b=bounds(cell.points);
  for(let x=Math.floor(b[0]/32);x<=Math.floor(b[1]/32);x++)for(let z=Math.floor(b[2]/32);z<=Math.floor(b[3]/32);z++){
   const key=x+','+z,bucket=grid.get(key)||[];
   for(const prev of bucket){
    const a=prev.b,other=prev.cell,pair=prev.index+':'+index;if(crossSite&&cell.site===other.site)continue;if(seen.has(pair))continue;seen.add(pair);
    if(cell.edge===other.edge&&Math.abs(cell.index-other.index)<=1)continue;
    if(b[0]>=a[1]||b[1]<=a[0]||b[2]>=a[3]||b[3]<=a[2])continue;
    const raw=roadIntersection(roadPolygon(cell),roadPolygon(other));if(!raw.length||Math.abs(polygonArea(raw))<.002)continue;
    report.originalOverlapPairs++;
    for(const p of faces(cell))for(const q of faces(other)){
     const intersection=roadIntersection(p,q);if(!intersection.length||Math.abs(polygonArea(intersection))<.002)continue;
     const level=intersection.map(v=>[roadHeightOn(cell,v),roadHeightOn(other,v)]).filter(v=>v.every(Number.isFinite));
     const clearance=level.length?Math.min(...level.map(([a,b])=>Math.abs(a-b))):0;
     const bridge=(cell.structure==='deck'||other.structure==='deck')&&clearance>=7.65;
     if(bridge)continue;
     // A deliberate old road can pass below the highway slab too.
     if((cell.edge==='highway'||other.edge==='highway')&&clearance>=7.65)continue;
     report.remainingOverlapPairs++;
     const id=[cell.edge,other.edge].sort().join('/');if(reported.has(id))continue;reported.add(id);
     check(false,`${label}/${id}: stacked pavement remains, area ${Math.abs(polygonArea(intersection)).toFixed(3)} m², height separation ${clearance.toFixed(3)} m near ${intersection[0][0].toFixed(1)},${intersection[0][2].toFixed(1)}`);
    }
   }
   bucket.push({cell,index,b});grid.set(key,bucket);
  }
 }
}
for(const seed of seeds){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64}),plans=world.authored().all(),allRoads=[];
 for(const plan of plans){
  const label=`${seed}/${plan.id}`;report.sites++;
  for(const edge of plan.journey.edges){
   for(let i=1;i<edge.points.length;i++){
    const a=edge.points[i-1],b=edge.points[i],grade=Math.abs(b.y-a.y)/Math.hypot(b.x-a.x,b.z-a.z);report.maximumGrade=Math.max(report.maximumGrade,grade);
    check(grade<.081,`${label}/${edge.id}: grade ${(grade*100).toFixed(2)}%`);
   }
   if(!['main','exit'].includes(edge.role))continue;
   for(let i=1;i<edge.points.length-1;i++){
    const p=edge.points[i],outside=Math.abs(p.x)>plan.width/2+12||p.z< -plan.depth/2-16||p.z>plan.depth/2+16;if(!outside)continue;
    const radius=1/roadCurvature(edge.points[i-1],p,edge.points[i+1]);report.minimumApproachRadius=Math.min(report.minimumApproachRadius,radius);
    if(radius<29.9){check(false,`${label}/${edge.id}: ${radius.toFixed(2)} m turn at ${p.s.toFixed(1)} m`);break;}
   }
  }
  const cells=roadCells(plan);report.pavementCells+=cells.length;report.clippedCells+=cells.filter(c=>c.pavementCuts).length;
  allRoads.push(...cells.map(c=>({...c,site:plan.id,edge:plan.id+':'+c.edge})));
  report.groundRailCells+=cells.filter(c=>c.structure==='ground'&&c.rails.some(Boolean)).length;
  for(const cell of cells)for(const p of faces(cell))check(p.flat().every(Number.isFinite)&&Math.abs(polygonArea(p))>1e-7,`${label}/${cell.id}: invalid final pavement face`);
  const zs=cells.flatMap(c=>c.points.map(p=>p[2])),trunk=[];
  for(let z=Math.floor(Math.min(...zs)/2)*2;z<Math.max(...zs);z+=2){const a=world.highwayProfile(z),b=world.highwayProfile(z+2);trunk.push({edge:'highway',index:z/2,structure:'ground',points:[a[0],a.at(-1),b[0],b.at(-1)]});}
  overlaps([...trunk,...cells],label);
 }
 overlaps(allRoads,`${seed}/between-sites`,true);
 // Highway bend protection was missing entirely from the old sector policy.
 for(let z=-20000;z<0;z+=12)if(world.route.curvature(z)>BEND_RAIL_CURVATURE)for(const side of [-1,1]){
  const rail=world.barrierAt(side,z),cell=Math.floor(z/2)*2;
  if([cell+.01,cell+1,cell+1.99].some(q=>world.fogTownAt(q)>.5||world.buildingAccess(side,q)||world.branchAccess(side,q)||world.nearbyLotsAt(q).some(l=>l.commons&&l.side===side&&Math.abs(q-l.commons.z)<l.commons.halfLength+3)))continue;
  report.highwayBendChecks++;check(rail.kind==='guardrail',`${seed}: unprotected highway bend ${z}/${side}`);
 }
}
report.passed=failures.length===0;mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/road-junction-safety.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,failures:failures.slice(0,35),failureCount:failures.length},null,2));
assert.equal(failures.length,0,'Road safety audit failed; see artifacts/road-junction-safety.json');
