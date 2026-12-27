import {arrivalPaths} from './site-arrivals.js';
import {STREETS,AVENUE} from './crosstown.js';
import TinyQueue from 'tinyqueue';
import {attachApproaches} from './map-roads.js';
import {createOrderedBoundsIndex} from './ordered-bounds-index.js';

// Use the same tangent limit as the Jolt route audit. At a junction the
// outgoing turn depends on the arm used to arrive, not just the node id.
const turnLimit = Math.cos(25 * Math.PI / 180);
const clamp = t => Math.max(0, Math.min(1, t));

function trunkSection(atlas, start, end) {
  const count = Math.ceil(Math.abs(end.z - start.z) / atlas.manifest.trunk.step) + 1;
  const points = new Float32Array(count * 8);
  const bounds = [Infinity, Math.min(start.z,end.z), -Infinity, Math.max(start.z,end.z)];
  let length = 0;
  for (let i = 0; i < count; i++) {
    const z = start.z + (end.z - start.z) * i / (count - 1);
    const {x, y} = atlas.trunkAt(z);
    const k = i * 8;
    if (i) length += Math.hypot(x - points[k - 8], z - points[k - 6]);
    points.set([x, y, z, length], k);
    bounds[0]=Math.min(bounds[0],points[k]);
    bounds[2]=Math.max(bounds[2],points[k]);
  }
  return {points, bounds, start: 0, count, name: 'Greywater Highway'};
}

function tangent(p, i) {
  const x = p[i + 8] - p[i], z = p[i + 10] - p[i + 2];
  const length = Math.hypot(x, z) || 1;
  return {x: x / length, z: z / length};
}

function point(section, i) {
  const p = section.points;
  return {x:p[i], y:p[i+1], z:p[i+2], s:p[i+3]};
}

export function roadLabel(road){
  const key=road.parent||road.id;
  if(key===AVENUE&&road.crosstown)return 'Crosstown Hill';
  if(key?.startsWith('mere-city:north:')&&road.crosstown)return STREETS[Number(key.split(':')[2])-10]||road.name;
  if(road.urban&&key?.includes(':north:'))return road.name+' N–S';
  if(road.urban&&key?.includes(':east:'))return road.name+' E–W';
  return road.name;
}

// The trunk uses signed northings. A split approach has its own local
// station zero, but the driver's knowledge belongs to the original road.
function station(section,p) {
  return section.id==='trunk'?p.z:p.s+(section.offset||0);
}

function driven(knowledge,hit) {
  return knowledge.strength(hit.section.id,station(hit.section,hit))===1;
}

// June can suggest a region without making its roads into known shortcuts.
function localRanges(knowledge,id){
  return knowledge.localRanges?knowledge.localRanges(id):knowledge.ranges(id);
}

// A revisited highway can contain many disjoint memories. Start at the
// first interval whose right edge falls beyond this particular map tile.
export function firstOverlap(ranges,lo){
  let a=0,b=ranges.length;
  while(a<b){
    const mid=(a+b)>>1;
    if(ranges[mid][1]<=lo)a=mid+1;
    else b=mid;
  }
  return a;
}

// A short driven stretch can begin and end between two survey samples.
// Snap to the ink itself, including its exact endpoints, never to a whole
// untravelled segment or to an adjacent preview of lower strength.
function drivenStation(a,b,t,ranges){
  const lo=Math.min(a,b),hi=Math.max(a,b),target=a+t*(b-a);
  let best=Infinity,match;
  for(let j=firstOverlap(ranges,lo);j<ranges.length;j++){
    const [start,end,weight]=ranges[j];
    if(start>=hi)break;
    if(weight!==1)continue;
    const s=Math.max(start,Math.min(end,target)),gap=Math.abs(s-target);
    if(gap<best){best=gap;match=s;}
  }
  return match;
}

// Prefer a familiar route, but never turn a missing piece of memory into
// a road closure. Keep the search score separate from actual metres.
function unfamiliar(knowledge,section,from,to) {
  const a=station(section,from),b=station(section,to);
  const lo=Math.min(a,b),hi=Math.max(a,b);
  let unknown=hi-lo;
  const ranges=localRanges(knowledge,section.id);
  for(let i=firstOverlap(ranges,lo);i<ranges.length;i++){
    const [start,end,weight]=ranges[i];
    if(start>=hi)break;
    if(weight===1&&end>lo)unknown-=Math.min(end,hi)-Math.max(start,lo);
  }
  // The highway's northing can be shorter than its measured curve.
  return hi>lo?Math.abs(to.s-from.s)*Math.max(0,unknown)/(hi-lo):0;
}

// Free Drive has county-wide bounds. Elsewhere only supplies the engineered
// approaches and reuses the atlas's spatial lookup for the surveyed roads.
export function createRoutePlanner(atlas, paths, knowledge) {
  const indexed=knowledge&&atlas.surfacesNear&&atlas.trunkNodes?.length?new Map():null;
  const nodes = new Map((indexed?atlas.trunkNodes:atlas.manifest.nodes).map(n => [n.id, n]));
  const bounds = new Map(paths.map(({r, bounds}) => [r.id, bounds]));
  const adjacency = new Map(), county = [];
  const receiving=new Map();
  const arrivals=arrivalPaths({county:atlas});
  if(indexed)for(const {r} of arrivals)receiving.set(r.receiving,[]);
  if(indexed)for(const {r} of paths){
    const id=r.site?.receivingRoad?.id;
    if(id)receiving.set(id,[]);
  }

  function makeSection(edge){
    const trunk = edge.road === 'trunk';
    const road = trunk ? trunkSection(atlas, nodes.get(edge.from), nodes.get(edge.to)) : atlas.roads.get(edge.road);
    const points = trunk ? road.points : atlas.points;
    const start = road.start * 8, end = start + (road.count - 1) * 8;
    const length = points[end + 3];
    if (!(length > 0)) return;
    return {id:edge.road,name:knowledge?'':roadLabel(road),parent:road.parent||edge.road,turn:!!road.junction,
      bounds:trunk?road.bounds:bounds.get(edge.road),points,start,end,length,from:edge.from,to:edge.to,directions:null};
  }
  function surveyed(id){
    const ends=atlas.roads.get(id).connections;
    return makeSection({road:id,from:ends[0].node,to:ends.at(-1).node});
  }
  // An unconfirmed tap only needs the approached road and the local
  // survey. The atlas already has the signed endpoints of each section.
  if(indexed){
    for(const id of receiving.keys())county.push(surveyed(id));
    for(let i=1;i<atlas.trunkNodes.length;i++){
      const from=atlas.trunkNodes[i-1].id,to=atlas.trunkNodes[i].id;
      county.push(makeSection({road:'trunk',from,to}));
    }
  }else{
    for(const edge of atlas.manifest.graph){
      const section=makeSection(edge);
      if(section)county.push(section);
    }
  }
  const sections=attachApproaches(county,paths,arrivals);
  const extra=[];
  for(const section of sections){
    if(knowledge&&section.approach)section.name='';
    if(receiving.has(section.id))receiving.get(section.id).push(section);
    else if(indexed)extra.push(section);
    connect(section);
  }
  function connect(section){
    const {points,start,end,from,to}=section;
    const head = tangent(points, start), tail = tangent(points, end - 8);
    const forward = {section, from, to, reverse:false, enter:head, exit:tail};
    const back = {section, from:to, to:from, reverse:true,
      enter:{x:-tail.x,z:-tail.z}, exit:{x:-head.x,z:-head.z}};
    section.directions = [forward, back];
    for (const arc of section.directions) {
      if (!adjacency.has(arc.from)) adjacency.set(arc.from, []);
      adjacency.get(arc.from).push(arc);
    }
  }
  function resolve(id){
    if(!indexed.has(id)){
      const section=surveyed(id);
      indexed.set(id,section);
      if(section)connect(section);
    }
    return indexed.get(id);
  }
  // Only a valid route needs an adjacency index. A cancelled search may
  // leave early, so publish the index only after its final chunk.
  let pending;
  function* indexLinks(){
    const links=new Map();
    let i=0;
    for(const {from,to,road} of atlas.manifest.graph){
      if(++i%1024===0)yield;
      if(road==='trunk'||receiving.has(road)||indexed.has(road))continue;
      for(const id of [from,to]){
        if(!links.has(id))links.set(id,[]);
        links.get(id).push(road);
      }
    }
    pending=links;
  }
  function outgoing(node){
    if(!indexed)return adjacency.get(node);
    const arms=pending.get(node);
    if(arms){
      for(const id of arms)resolve(id);
      pending.delete(node);
    }
    return adjacency.get(node);
  }

  function nearby(x,z,limit,onlyDriven){
    if(!indexed)return sections;
    const matches=new Set(extra),seen=new Set();
    for(const {edge} of atlas.surfacesNear(x,z,limit)){
      if(seen.has(edge))continue;
      seen.add(edge);
      if(onlyDriven&&!localRanges(knowledge,edge).some(([, ,w])=>w===1))continue;
      if(receiving.has(edge))for(const s of receiving.get(edge))matches.add(s);
      else{
        const section=resolve(edge);
        if(section)matches.add(section);
      }
    }
    return matches;
  }
  function project({x, z, y},limit=Infinity,onlyDriven=false) {
    if(indexed)limit=Math.min(limit,150);
    let best = limit*limit, match;
    for (const section of nearby(x,z,limit,onlyDriven)) {
      const b = section.bounds, p = section.points;
      if (b && (Math.max(0, b[0]-x, x-b[2])**2 + Math.max(0, b[1]-z, z-b[3])**2 > best)) continue;
      const ranges=onlyDriven&&localRanges(knowledge,section.id);
      if(ranges&&!ranges.length)continue;
      const trunk=section.id==='trunk',field=trunk?2:3,offset=trunk?0:section.offset||0;
      for (let i = section.start; i < section.end; i += 8) {
        const dx = p[i+8]-p[i], dz = p[i+10]-p[i+2];
        let f = clamp(((x-p[i])*dx + (z-p[i+2])*dz) / (dx*dx+dz*dz || 1)),snap;
        if(ranges){
          if((p[i]+dx*f-x)**2+(p[i+2]+dz*f-z)**2>=best)continue;
          const a=p[i+field]+offset,b=p[i+8+field]+offset;
          snap=drivenStation(a,b,f,ranges);
          if(snap===undefined)continue;
          f=clamp((snap-a)/(b-a||1));
        }
        const px=p[i]+dx*f,pz=ranges&&trunk?snap:p[i+2]+dz*f;
        const dy = Number.isFinite(y) ? p[i+1]+f*(p[i+9]-p[i+1])-y : 0;
        if(onlyDriven&&Math.abs(dy)>=6)continue;
        const distance = (px-x)**2 + (pz-z)**2 + dy*dy;
        if (distance < best) {
          // Keep the exact station. Interpolating it twice can round an
          // endpoint just outside of the driver's remembered interval.
          const s=ranges&&!trunk?snap-offset:p[i+3]+f*(p[i+11]-p[i+3]);
          const hit={x:px,y:p[i+1]+f*(p[i+9]-p[i+1]),z:pz,offset:Math.sqrt(distance),s,section};
          if(onlyDriven&&!driven(knowledge,hit))continue;
          best = distance;
          match=hit;
        }
      }
    }
    return match;
  }

  function nearest(target,limit=knowledge?150:Infinity){
    if(knowledge&&target.id&&!knowledge.visited(target.id))return;
    const hit=project(target,limit,knowledge&&!target.id);
    if(knowledge&&target.id&&hit)hit.id=target.id;
    return hit;
  }

  function* search(origin, destination, limit=knowledge?90:Infinity) {
    if(knowledge&&destination.id&&!knowledge.visited(destination.id))return null;
    // Capture once. The live vehicle vector can change while a reroute yields.
    const here = {x:origin.x, y:origin.y, z:origin.z};
    const start = project(here,limit);
    let goal=destination.section?destination:nearest(destination);
    // A pin carried across a regenerated survey points at a different
    // graph object. Rebind only to the same road at the same location.
    if(knowledge&&destination.section&&
      !adjacency.get(destination.section.from)?.some(arc=>arc.section===destination.section)){
      goal=nearest(destination,6);
      if(goal?.section.id!==destination.section.id)return null;
    }
    if (!start || !goal) return null;
    if(knowledge&&!destination.id&&!driven(knowledge,goal))return null;
    const frontier = new TinyQueue([], (a,b) => a.priority - b.priority), seen = new Set();
    function enqueue(arc, previous = null) {
      const section = arc.section;
      const from = previous ? point(section, arc.reverse ? section.end : section.start) : start;
      const finish = section === goal.section && (arc.reverse ? from.s >= goal.s : from.s <= goal.s);
      const to = finish ? goal : point(section, arc.reverse ? section.start : section.end);
      const distance=Math.abs(to.s-from.s);
      const cost=(previous?.cost||0)+distance;
      const score=knowledge?(previous?.score||0)+distance+2*unfamiliar(knowledge,section,from,to):cost;
      // Even a fully remembered continuation must cover the straight-line gap.
      const priority=knowledge?score+Math.hypot(goal.x-to.x,goal.z-to.z):cost;
      frontier.push({arc, from, to, cost, score, priority, previous, finish});
    }
    for (const arc of start.section.directions) enqueue(arc);
    function permitted(arc,next){
      // A visit can start or finish inside a turnout. Never turn
      // somebody through a parking area as a shortcut on a longer drive.
      if(next.section.visitor&&next.section!==goal.section)return false;
      return arc.section!==next.section&&(arc.section.approach||next.section.approach||
        arc.exit.x*next.enter.x+arc.exit.z*next.enter.z>=turnLimit);
    }
    let visited=0;
    while (frontier.length) {
      if(++visited%128===0)yield;
      const step = frontier.pop();
      if (step.finish) {
        // An asynchronous reroute may have yielded while a save was reset.
        if(knowledge&&!(destination.id?knowledge.visited(destination.id):driven(knowledge,goal)))return null;
        const legs = [];
        for (let s = step; s; s = s.previous) {
          // Count legal alternatives only on the final route. Crossing a
          // bridge, a road-name change and a hairpin are not decisions.
          s.choice=(!knowledge||!s.finish)&&outgoing(s.arc.to).filter(next=>permitted(s.arc,next)).length>1;
          legs.push(s);
        }
        return {legs:legs.reverse(), origin:here, metres:step.cost, knowledge,
          name:knowledge?'Marked road':goal.section.name, x:goal.x, z:goal.z};
      }
      const {arc} = step;
      if (seen.has(arc)) continue;
      seen.add(arc);
      if(indexed&&!pending)yield* indexLinks();
      for (const next of outgoing(arc.to)) {
        if (seen.has(next)||!permitted(arc,next))continue;
        // County lanes meet through curved slip roads. Private entrances
        // and service junctions are explicit turns and can be perpendicular.
        enqueue(next, step);
      }
    }
    return null;
  }
  let cached;
  function* planned(origin,destination,limit){
    const revision=knowledge?.revision;
    if(knowledge&&cached&&cached.revision===revision&&cached.limit===limit&&
      cached.id===destination.id&&cached.section===destination.section&&cached.s===destination.s&&
      cached.x===destination.x&&cached.y===destination.y&&cached.z===destination.z&&
      cached.route.origin.x===origin.x&&cached.route.origin.y===origin.y&&cached.route.origin.z===origin.z)
      return {...cached.route};
    // Keep a mutable map selection from replacing a yielded search's
    // target, or assigning the previous route to the new cache key.
    if(knowledge)destination={...destination};
    const result=yield* search(origin,destination,limit);
    if(knowledge&&result&&revision===knowledge.revision)cached={...destination,revision,limit,route:{...result}};
    return result;
  }
  function plan(origin,destination,limit){
    const job=planned(origin,destination,limit);
    let result;
    do result=job.next();while(!result.done);
    return result.value;
  }
  plan.planAsync=async (origin,destination,limit,current=()=>true)=>{
    const job=planned(origin,destination,limit);
    let deadline=performance.now()+5;
    while(current()){
      const result=job.next();
      if(result.done)return result.value;
      if(performance.now()>=deadline){
        if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
        deadline=performance.now()+5;
      }
    }
    return null;
  };
  plan.knowledge=knowledge;
  plan.nearest=nearest;
  plan.search=planned;
  return plan;
}

// Shared by the map, the minimap and route previews. Find the first
// intersected survey segment without walking the full road, then clip
// exactly at each boundary. No whole-segment leaks across a memory gap.
export function traceStations(path,p,start,end,min,max,trunk=false) {
  const field=trunk?2:3;
  const step=p[start+field]<=p[end+field]?8:-8;
  if(step<0)[start,end]=[end,start];
  const lo=Math.max(p[start+field],min),hi=Math.min(p[end+field],max);
  if(!(lo<hi))return;
  let a=0,b=(end-start)/step;
  while(b-a>1){
    const mid=(a+b)>>1;
    if(p[start+step*mid+field]<=lo)a=mid;
    else b=mid;
  }
  let i=start+step*a;
  function boundary(method,s){
    const j=i+step,t=(s-p[i+field])/(p[j+field]-p[i+field]||1);
    path[method](p[i]+t*(p[j]-p[i]),-p[i+2]-t*(p[j+2]-p[i+2]),p[i+1]+t*(p[j+1]-p[i+1]));
  }
  boundary('moveTo',lo);
  while(i+step!==end&&p[i+step+field]<hi){
    i+=step;
    path.lineTo(p[i],-p[i+2],p[i+1]);
  }
  boundary('lineTo',hi);
}

// A long route can cross the entire island. Keep references to short runs
// of its existing survey points, not a second copy of the road geometry.
// Changing a memory range never invalidates this spatial index.
const routeIndexes=new WeakMap();
function localRuns(legs,{x,z,reach}){
  let index=routeIndexes.get(legs);
  if(!index){
    const runs=[];
    for(const leg of legs){
      const {points,start,end}=leg.arc.section;
      const lo=Math.min(leg.from.s,leg.to.s),hi=Math.max(leg.from.s,leg.to.s);
      for(let i=start;i<end;i+=32*8){
        const j=Math.min(i+32*8,end);
        if(points[j+3]>lo&&points[i+3]<hi)runs.push({leg,start:i,end:j});
      }
    }
    index=createOrderedBoundsIndex(runs,({leg,start,end})=>{
      const p=leg.arc.section.points;
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
      for(let i=start;i<=end;i+=8){
        x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);
        z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2]);
      }
      return [x0,x1,z0,z1];
    },1);
    routeIndexes.set(legs,index);
  }
  return index.query(x,z,reach);
}

// Clip a stroke to the driver's current neighbourhood, even when one
// coarse survey segment crosses both boundaries. Canvas Y is minus world Z.
function within(path,centre,radius){
  let a,b,c,open;
  function moveTo(x,y,h){a=x;b=y;c=h;open=false;}
  function lineTo(x,y,h){
    const dx=x-a,dy=y-b,dh=h-c,length2=dx*dx+dy*dy;
    const u=centre.x-a,v=-centre.z-b;
    const t=(u*dx+v*dy)/(length2||1);
    const square=radius*radius-(u-t*dx)**2-(v-t*dy)**2;
    const half=Math.sqrt(Math.max(0,square)/(length2||1));
    const lo=Math.max(0,t-half),hi=Math.min(1,t+half);
    if(lo<hi){
      if(!open||lo>0)path.moveTo(a+lo*dx,b+lo*dy,c+lo*dh);
      path.lineTo(a+hi*dx,b+hi*dy,c+hi*dh);
    }
    open=hi===1&&lo<hi;
    a=x;b=y;c=h;
  }
  return {moveTo,lineTo};
}

// Route planning sees the real graph. The chart only gets driven stations
// and a short preview where the player can already see local context.
function traceKnown(path,{legs,origin,knowledge},local) {
  const tile=Number.isFinite(local?.reach);
  const drivenPath=tile?within(path,local,local.reach):path;
  const preview=within(path,local||origin,tile?Math.min(160,local.reach):160);
  function trace({arc,from,to},start,end){
    const section=arc.section,{id,points}=section;
    const a=station(section,from),b=station(section,to);
    const trunk=id==='trunk',offset=trunk?0:section.offset||0;
    const field=trunk?2:3,u=points[start+field]+offset,v=points[end+field]+offset;
    const min=Math.max(Math.min(a,b),Math.min(u,v)),max=Math.min(Math.max(a,b),Math.max(u,v));
    const ranges=localRanges(knowledge,id);
    for(let i=firstOverlap(ranges,min);i<ranges.length;i++){
      const [lo,hi,weight]=ranges[i];
      if(lo>=max)break;
      const low=Math.max(lo,min),high=Math.min(hi,max);
      if(weight>0&&high>low)traceStations(weight===1?drivenPath:preview,points,
        start,end,low-offset,high-offset,trunk);
    }
  }
  if(tile){
    for(const {leg,start,end} of localRuns(legs,local))trace(leg,start,end);
  }else{
    for(const leg of legs)trace(leg,leg.arc.section.start,leg.arc.section.end);
  }
}

// Clip both ends to the exact station of the player and pin, even on the
// same section. Never draw chords across a bend or across a disconnected gap.
// Pass the live car for a refreshed chart, plus reach for a local minimap.
export function traceRoute(path, route, local) {
  if(route.knowledge)return traceKnown(path,route,local);
  // Draw from the car's actual lane to its centreline station. Individual
  // legs used for driving instructions keep their measured road distances.
  const {origin}=route;
  if(origin)path.moveTo(origin.x,-origin.z,origin.y);
  for (const [index,{arc, from, to}] of route.legs.entries()) {
    const {points:p, start, end} = arc.section;
    if(origin && index===0)path.lineTo(from.x, -from.z, from.y);
    else path.moveTo(from.x, -from.z, from.y);
    const step = arc.reverse ? -8 : 8;
    for (let i = arc.reverse ? end : start; i >= start && i <= end; i += step) {
      if ((p[i+3]-from.s)*(p[i+3]-to.s) < 0) path.lineTo(p[i], -p[i+2], p[i+1]);
    }
    path.lineTo(to.x, -to.z, to.y);
  }
}
