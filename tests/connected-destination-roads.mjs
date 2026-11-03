import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sitePoint} from '../src/authored-sites.js';
import {JOURNEY_VERSION,sampleJourney,journeySurfaceCandidates,journeyRoadCells} from '../src/authored-journeys.js';

// This inspects the generated road graph and its actual road/structure envelopes.
// The companion driving check proves that the car can cross the transitions.
const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const seeds=process.env.DESTINATION_SEEDS?.split(',').map(Number)||[42,1,-379914100];
const failures=[],report={passed:false,seeds:[],samples:0,cells:0,overlappingRoadPairs:0,maximumGrade:0,maximumCampusCurvature:0,maximumResearchRampCurvature:0,minimumDeckClearance:Infinity};
const check=(ok,message)=>{if(!ok)failures.push(message);};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const makeWorld=seed=>Object.assign(Object.create(World.prototype),{seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const snapshot=p=>JSON.stringify({x:p.x,y:p.y,z:p.z,angle:p.angle,nodes:p.journey.nodes,arcs:p.journey.graph.edges,edges:p.journey.edges.map(e=>({id:e.id,width:e.width,surface:e.surface,points:e.points}))});

function carIntersects(q,box,baseY){
  if(box.center[1]-box.halfExtents[1]>=baseY+1.95||box.center[1]+box.halfExtents[1]<=baseY+.4)return false;
  const a=box.rotationY||0,c=Math.cos(a),s=Math.sin(a),forward=[q.tx,q.tz],right=[q.tz,-q.tx],bx=[c,-s],bz=[s,c];
  const delta=[q.x-box.center[0],q.z-box.center[2]],dot=(u,v)=>u[0]*v[0]+u[1]*v[1];
  // Production chassis is 1.66 x 4.28 m. Include a modest body/tire margin.
  return [forward,right,bx,bz].every(axis=>Math.abs(dot(delta,axis))<
    2.35*Math.abs(dot(forward,axis))+1.02*Math.abs(dot(right,axis))+
    box.halfExtents[0]*Math.abs(dot(bx,axis))+box.halfExtents[2]*Math.abs(dot(bz,axis))-.025);
}

function ribbonOverlaps(cells,label){
  // Check full paved footprints, not just centreline intersections. Two roads
  // can miss one another's centre while their lane edges collide several metres
  // apart in height. Adjacent stations of one road share a designed seam.
  const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  const polygon=c=>[c.points[0],c.points[1],c.points[3],c.points[2]].map(v=>({x:v[0],z:v[2]}));
  const bounds=poly=>({minX:Math.min(...poly.map(p=>p.x)),maxX:Math.max(...poly.map(p=>p.x)),minZ:Math.min(...poly.map(p=>p.z)),maxZ:Math.max(...poly.map(p=>p.z))});
  const area=poly=>poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.x*q.z-q.x*p.z;},0)/2;
  function intersection(subject,clip){
    let out=subject;const sign=Math.sign(area(clip))||1;
    for(let i=0;i<clip.length&&out.length;i++){
      const a=clip[i],b=clip[(i+1)%clip.length],input=out;out=[];
      for(let k=0;k<input.length;k++){
        const from=input[(k+input.length-1)%input.length],to=input[k],f=cross(a,b,from)*sign,t=cross(a,b,to)*sign;
        if((f>=-1e-8)!==(t>=-1e-8)){
          const u=f/(f-t);out.push({x:from.x+(to.x-from.x)*u,z:from.z+(to.z-from.z)*u});
        }
        if(t>=-1e-8)out.push(to);
      }
    }
    return out;
  }
  function top(cell,q){
    for(const ids of [[0,1,2],[1,3,2]]){
      const [a,b,c]=ids.map(i=>cell.points[i]),den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-9)continue;
      const u=((b[2]-c[2])*(q.x-c[0])+(c[0]-b[0])*(q.z-c[2]))/den,v=((c[2]-a[2])*(q.x-c[0])+(a[0]-c[0])*(q.z-c[2]))/den,w=1-u-v;
      if(Math.min(u,v,w)>-1e-6)return u*a[1]+v*b[1]+w*c[1];
    }
    return NaN;
  }
  const records=cells.map((cell,index)=>{const poly=polygon(cell);return{cell,index,poly,bounds:bounds(poly)};}),grid=new Map(),seen=new Set(),reported=new Set();
  for(const record of records){
    const {cell,index,poly,bounds:b}=record;
    for(let x=Math.floor(b.minX/32);x<=Math.floor(b.maxX/32);x++)for(let z=Math.floor(b.minZ/32);z<=Math.floor(b.maxZ/32);z++){
      const key=x+','+z;
      for(const other of grid.get(key)||[]){
        const pair=other.index+':'+index;if(seen.has(pair))continue;seen.add(pair);
        if(cell.edge===other.cell.edge&&Math.abs(cell.index-other.cell.index)<=2)continue;
        const a=other.bounds;if(a.maxX<=b.minX||b.maxX<=a.minX||a.maxZ<=b.minZ||b.maxZ<=a.minZ)continue;
        const overlap=intersection(poly,other.poly);if(overlap.length<3||Math.abs(area(overlap))<.01)continue;
        report.overlappingRoadPairs++;
        let worst=null;
        for(const q of overlap){
          const y=top(cell,q),otherY=top(other.cell,q);if(!Number.isFinite(y)||!Number.isFinite(otherY))continue;
          const gap=Math.abs(y-otherY);if(gap<=.18)continue;
          const upper=y>otherY?cell:other.cell,validBridge=upper.structure==='deck'&&gap-upper.deckThickness>=6.5-.05;
          if(!validBridge&&(!worst||gap>worst.gap))worst={...q,gap};
        }
        if(worst){
          const id=[cell.edge,other.cell.edge].sort().join('/');if(reported.has(id))continue;reported.add(id);
          check(false,`${label}/${id}: paved footprints overlap with ${worst.gap.toFixed(2)}m incompatible height gap near (${worst.x.toFixed(1)},${worst.z.toFixed(1)}); needs a real junction or supported bridge`);
        }
      }
      if(!grid.has(key))grid.set(key,[]);grid.get(key).push(record);
    }
  }
}

try{
  assert(JOURNEY_VERSION>=4,'connected routes must deliberately version shared directions');
  for(const seed of seeds){
    const world=makeWorld(seed),renderer=createAuthoredDiscoveryRenderer(world),plans=world.authored().all(),sites=[];
    try{
      assert.equal(plans.length,12,'all twelve Night Survey identities remain available');
      for(const p of plans){
        const j=p.journey,label=`${seed}/${p.id}`;
        assert(Array.isArray(j.nodes)&&Array.isArray(j.graph?.edges),`${label}: sampled roads need an explicit connected graph`);
        const nodes=new Map(j.nodes.map(n=>[n.id,n])),arcs=j.graph.edges;
        const highwayNodes=j.nodes.filter(n=>n.kind==='highway');
        check(highwayNodes.length>=1,`${label}: no actual highway access node`);
        check(new Set(arcs.map(a=>a.id)).size===arcs.length,`${label}: duplicate graph arc IDs`);
        const seen=new Set(highwayNodes.slice(0,1).map(n=>n.id));
        for(let pass=0;pass<nodes.size;pass++)for(const arc of arcs){
          if(seen.has(arc.from))seen.add(arc.to);
          if(seen.has(arc.to))seen.add(arc.from);
        }
        check(seen.size===nodes.size,`${label}: disconnected nodes ${[...nodes.keys()].filter(id=>!seen.has(id)).join(',')}`);
        for(const arc of arcs){
          const edge=j.edges.find(e=>e.id===arc.edgeId),from=nodes.get(arc.from),to=nodes.get(arc.to);
          check(!!edge&&!!from&&!!to,`${label}/${arc.id}: graph references a missing road/node`);
          if(!edge||!from||!to)continue;
          check(arc.s1>arc.s0&&arc.s0>=-.01&&arc.s1<=edge.length+.01,`${label}/${arc.id}: invalid road interval`);
          for(const [node,s]of [[from,arc.s0],[to,arc.s1]]){
            const q=sampleJourney(p,edge.id,s/edge.length);
            check(distance(node,q)<.15&&Math.abs(node.y-q.y)<.15,`${label}/${arc.id}: ${node.id} has a visible/physical endpoint gap`);
          }
        }
        for(const junction of j.junctions){
          const node=nodes.get(junction.node),v=node&&sitePoint(p,node.x,node.z);
          check(node?.kind==='highway'&&v&&Math.hypot(v.x-junction.x,v.z-junction.z)<.2&&Math.abs(node.y-junction.y)<.2,`${label}: signed highway junction has no matching reachable road node`);
          check(world.buildingAccess(junction.side,junction.routeZ),`${label}: barrier opening missing at highway connection`);
        }
        // The game's principal journey progresses away from its starting point
        // along -Z. Mirroring a site to the other roadside must not turn its
        // exit lane into a ramp that doubles back against that travel direction.
        const entryRoad=j.edges.find(e=>e.id==='main'),exitRoad=j.edges.find(e=>e.id==='exit');
        const entryFirst=sitePoint(p,entryRoad.points[0].x,entryRoad.points[0].z),entryNext=sitePoint(p,entryRoad.points[1].x,entryRoad.points[1].z);
        const exitPrevious=sitePoint(p,exitRoad.points.at(-2).x,exitRoad.points.at(-2).z),exitLast=sitePoint(p,exitRoad.points.at(-1).x,exitRoad.points.at(-1).z);
        check(entryNext.z-entryFirst.z<-.01,`${label}: primary highway diverge points back toward the world start`);
        check(exitLast.z-exitPrevious.z<-.01,`${label}: outbound highway merge points against the primary travel direction`);
        const solids=renderer.collidersFor(p),conflicting=new Set();
        for(const edge of j.edges){
          const rural=['old_growth','cemetery'].includes(p.placement.context);
          check(edge.width>=(edge.role==='view'?7:rural?7.2:8)-.001,`${label}/${edge.id}: insufficient drivable road width`);
          check(edge.surface===(p.id==='sad_hill'?'gravel':'asphalt'),`${label}/${edge.id}: access surface must stay visually continuous`);
          for(let i=1;i<edge.points.length;i++){
            const a=edge.points[i-1],b=edge.points[i],run=distance(a,b),grade=Math.abs(b.y-a.y)/(run||1);
            report.maximumGrade=Math.max(report.maximumGrade,grade);
            check(run>1e-6&&b.s>a.s,`${label}/${edge.id}: duplicate/reversed road station`);
            check(grade<=.0801,`${label}/${edge.id}: ${(100*grade).toFixed(2)}% grade exceeds 8% at ${b.s.toFixed(1)}m`);
            if(i>1){
              const before=edge.points[i-2],left=distance(before,a),chord=distance(before,b),area=Math.abs((a.x-before.x)*(b.z-a.z)-(a.z-before.z)*(b.x-a.x)),curvature=2*area/(left*run*chord||1);
              if(edge.id==='campus'){
                report.maximumCampusCurvature=Math.max(report.maximumCampusCurvature,curvature);
                check(curvature<=1/12+.001,`${label}/${edge.id}: campus turn radius ${(1/curvature).toFixed(2)}m is below 12m at ${a.s.toFixed(1)}m`);
              }
              if(p.id==='north_observatory'&&edge.id==='main'&&(Math.abs(a.x)>p.width/2+10||a.z<-p.depth/2-30)){
                report.maximumResearchRampCurvature=Math.max(report.maximumResearchRampCurvature,curvature);
                check(curvature<=1/80+.0001,`${label}/${edge.id}: research ramp radius ${(1/curvature).toFixed(2)}m is below 80m at ${a.s.toFixed(1)}m`);
              }
            }
          }
          for(let s=0;s<=edge.length;s+=5){
            const q=sampleJourney(p,edge.id,s/edge.length),v=sitePoint(p,q.x,q.z),surfaces=journeySurfaceCandidates(p,v.x,v.z,{worldSpace:true});
            report.samples++;
            check(surfaces.some(c=>c.edge===edge.id&&c.distance<.15&&Math.abs(c.y-q.y)<.1),`${label}/${edge.id}: surface index misses station ${s.toFixed(1)}m`);
            check(!world.boundary().outside(v.x,v.z),`${label}/${edge.id}: valid road is outside playable world`);
            check(world.authored().near(v.z,2).some(plan=>plan.id===p.id),`${label}/${edge.id}: route falls outside spatial reservation`);
            for(const offset of [-edge.width/2+1.1,0,edge.width/2-1.1]){
              const wheel=sitePoint(p,q.x+q.tz*offset,q.z-q.tx*offset);
              check(world.authoredExcludes(wheel.x,wheel.z),`${label}/${edge.id}: vegetation reserve misses usable road at ${s.toFixed(1)}m`);
            }
            for(const [i,solid]of solids.entries())if(!conflicting.has(i)&&carIntersects(q,solid,q.y-p.y)){
              conflicting.add(i);check(false,`${label}/${edge.id}: car envelope hits destination solid ${i} at ${s.toFixed(1)}m (${q.x.toFixed(1)},${q.z.toFixed(1)})`);
            }
          }
        }
        let deckCells=0;const pavementCells=journeyRoadCells(p);
        for(const cell of pavementCells){
          report.cells++;
          check(cell.points.length===4&&cell.points.flat().every(Number.isFinite),`${label}/${cell.id}: malformed road quad`);
          const [a,b,c,d]=cell.points;
          const area1=(c[2]-a[2])*(b[0]-a[0])-(c[0]-a[0])*(b[2]-a[2]);
          const area2=(c[2]-b[2])*(d[0]-b[0])-(c[0]-b[0])*(d[2]-b[2]);
          check(Math.abs(area1)>.001&&Math.abs(area2)>.001&&area1*area2>0,`${label}/${cell.id}: folded or zero-width pavement`);
          check(Math.hypot(a[0]-b[0],a[2]-b[2])>=cell.width-.01&&Math.hypot(c[0]-d[0],c[2]-d[2])>=cell.width-.01,`${label}/${cell.id}: road boundary collapses below planned width`);
          if(cell.structure!=='deck')continue;
          deckCells++;
          const z=(a[2]+b[2]+c[2]+d[2])/4;
          const lo=Math.min(a[0],b[0],c[0],d[0]),hi=Math.max(a[0],b[0],c[0],d[0]),roadX=world.roadCenter(z),half=world.roadHalfWidth(z);
          if(lo<roadX+half&&hi>roadX-half){
            const lowerRoad=Math.max(...cell.points.map(q=>world.roadHeight(q[2])+.055)),clearance=Math.min(...cell.points.map(q=>q[1]))-cell.deckThickness-lowerRoad;
            report.minimumDeckClearance=Math.min(report.minimumDeckClearance,clearance);
            check(clearance>=6.5-.05,`${label}/${cell.id}: only ${clearance.toFixed(2)}m to bridge underside over lower road`);
          }
        }
        ribbonOverlaps(pavementCells,label);
        if(p.id==='north_observatory'){
          check(highwayNodes.length>=2,`${label}: research district requires distinct highway entrance and exit`);
          check(deckCells>0,`${label}: research connector never uses a functional bridge`);
          check(j.edges.some(e=>e.id==='campus'),`${label}: research campus has no internal driving route`);
          const itinerary=j.primaryItinerary.map(step=>step.edge);
          check(itinerary.includes('campus')&&itinerary.at(0)==='main'&&itinerary.at(-1)==='exit',`${label}: incomplete through-campus itinerary`);
          for(let i=1;i<itinerary.length;i++){
            const previous=j.edges.find(e=>e.id===itinerary[i-1]),next=j.edges.find(e=>e.id===itinerary[i]);
            check(previous&&next&&distance(previous.points.at(-1),next.points[0])<.15&&Math.abs(previous.points.at(-1).y-next.points[0].y)<.15,`${label}: itinerary transition ${itinerary[i-1]}→${itinerary[i]} is broken`);
          }
          check(distance(highwayNodes[0],highwayNodes.at(-1))>80,`${label}: outbound road rejoins at the entry instead of a separate connection`);
        }
        sites.push({id:p.id,nodes:nodes.size,arcs:arcs.length,highwayConnections:highwayNodes.length,deckCells,edges:j.edges.map(e=>({id:e.id,width:e.width,length:e.length})),conflictingSolids:conflicting.size});
      }
      // Querying the ten addresses in reverse order must produce the same roads.
      const reverseWorld=makeWorld(seed);
      for(const spec of [...AUTHORED_DISCOVERIES].reverse()){
        const repeated=reverseWorld.authored().plan(spec.id),original=plans.find(p=>p.id===spec.id);
        check(snapshot(repeated)===snapshot(original),`${seed}/${spec.id}: query order changes road graph/alignment`);
      }
      report.seeds.push({seed,sites});
    }finally{renderer.dispose();}
  }
  report.minimumDeckClearance=Number.isFinite(report.minimumDeckClearance)?report.minimumDeckClearance:null;
  report.passed=failures.length===0;report.failures=failures;
  mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/connected-destination-roads.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,seeds:report.seeds.map(({seed,sites})=>({seed,sites:sites.length})),failures:failures.slice(0,30),failureCount:failures.length},null,2));
  assert.equal(failures.length,0,`${failures.length} connected-road failures; see artifacts/connected-destination-roads.json`);
}finally{texture.dispose();}
