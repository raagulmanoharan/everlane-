import fs from 'node:fs';
import {readAtlas} from './world/read-atlas.mjs';
import {World} from '../src/world.js';import {createCountyRoute} from '../src/county-route.js';
import {routePoints} from './world/drive-path.mjs';import {createCountyDriver} from './world/drive-vehicle.mjs';
import {sitePoint} from '../src/authored-sites.js';import {sampleJourney} from '../src/authored-journeys.js';
const root=(process.env.FIDELITY_DIR||'artifacts/fidelity-execution-2026-11-04').replace(/\/$/,'')+'/',plan=JSON.parse(fs.readFileSync('artifacts/reality-audit-2026-11-04/plan.json')),replays=JSON.parse(fs.readFileSync(process.env.FIDELITY_INPUTS||root+'replay-inputs.json')).inputs,a=readAtlas(),m=a.manifest,world=Object.assign(Object.create(World.prototype),{county:a,seed:m.seedNumber,route:createCountyRoute(a),size:64}),driver=createCountyDriver(world),cache=new Map(),adj=new Map();
fs.mkdirSync(root,{recursive:true});
const pts=(e,rev=false)=>{let p=cache.get(e.id);if(!p){p=routePoints(a,world,e.road==='trunk'?e.id:e.road);cache.set(e.id,p);}return rev?[...p].reverse():p;};
for(const e of m.graph)for(const [node,reverse] of [[e.from,false],[e.to,true]]){if(!adj.has(node))adj.set(node,[]);adj.get(node).push({e,reverse});}
const tangent=p=>{const d={x:p[1].x-p[0].x,z:p[1].z-p[0].z},l=Math.hypot(d.x,d.z);return{x:d.x/l,z:d.z/l};};
function extend(node,heading,skip,goal){const out=[],used=new Set([skip]);let run=0;for(let step=0;step<60&&run<goal;step++){const choices=(adj.get(node)||[]).filter(v=>!used.has(v.e.id)).map(v=>{const p=pts(v.e,v.reverse),t=tangent(p);return {...v,p,dot:heading.x*t.x+heading.z*t.z};}).filter(v=>v.dot>.99).sort((a,b)=>b.dot-a.dot);const best=choices[0];if(!best)break;used.add(best.e.id);out.push(...best.p);run+=best.e.length;heading=tangent(best.p.slice(-2));node=best.reverse?best.e.from:best.e.to;}return out;}
const report={baselineCommit:'9c3e639d6a157f8b3a5051f06b19e5a581987283',atlasRoadHash:m.sha256,route03Correction:'The selected image is the actual trunk exit; test uses its recorded Z, not the old camera-anchor county-road alias.',kind:'Actual production Jolt drives, longer tangent-connected local routes; separate vehicle spawn between regions; no rendered frames and no hardware performance claim',routes:[]};
for(const shot of plan.shots){let path;if(shot.type==='trunk'){
 const replay=replays.find(s=>s.id===shot.name),center=replay.vehicle.position[2];path=[];
 for(let z=center+550;z>=center-550;z-=3){const x=world.roadCenter(z)-1.8;path.push({x,y:world.highwaySurfaceAt(x,z),z,width:world.roadHalfWidth(z)*2,id:'trunk'});}
 }else if(shot.type==='county'){
 const r=a.roads.get(shot.id),e=m.graph.find(e=>e.road===r.id),p=pts(e),before=extend(e.from,tangent([...p.slice(0,2)].reverse()),e.id,600).reverse(),after=extend(e.to,tangent(p.slice(-2)),e.id,600),all=[...before,...p,...after];
 let lengths=[0];for(let i=1;i<all.length;i++)lengths.push(lengths[i-1]+Math.hypot(all[i].x-all[i-1].x,all[i].z-all[i-1].z));let closest=0;for(let i=1;i<all.length;i++)if(Math.hypot(all[i].x-shot.place[0],all[i].z-shot.place[2])<Math.hypot(all[closest].x-shot.place[0],all[closest].z-shot.place[2]))closest=i;
 path=all.filter((p,i)=>lengths[i]>=lengths[closest]-550&&lengths[i]<=lengths[closest]+550);
 }else{const s=world.authored().plan(shot.id);path=[];for(const part of s.journey.primaryItinerary){const edge=s.journey.edges.find(e=>e.id===part.edge),count=Math.ceil(edge.length/3);for(let i=0;i<=count;i++){const q=sampleJourney(s,edge.id,part.direction<0?1-i/count:i/count),v=sitePoint(s,q.x,q.z);path.push({...v,y:q.y+.055,width:edge.width,id:edge.id});}}}
 let length=0;for(let i=1;i<path.length;i++)length+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);console.log('START',shot.name,length);
 try{const r=await driver(shot.title+' — connected local route',path,shot.type==='site'?4.7:shot.name.includes('forest')?7:9);report.routes.push({shot:shot.name,visitedRoads:[...new Set(path.map(p=>p.id))],...r});}catch(e){console.log('FAILED',shot.name,e.message);report.routes.push({shot:shot.name,length,visitedRoads:[...new Set(path.map(p=>p.id))],completed:false,error:e.stack});}
 fs.writeFileSync(root+'physics-extended.json',JSON.stringify(report,null,2));
}
