import {STREETS,AVENUE} from './crosstown.js';
import TinyQueue from 'tinyqueue';
import {attachApproaches} from './map-roads.js';

// Use the same tangent limit as the Jolt route audit. At a junction the
// outgoing turn depends on the arm used to arrive, not just the node id.
const turnLimit = Math.cos(25 * Math.PI / 180);
const clamp = t => Math.max(0, Math.min(1, t));

function trunkSection(atlas, start, end) {
  const count = Math.ceil(Math.abs(end.z - start.z) / atlas.manifest.trunk.step) + 1;
  const points = new Float32Array(count * 8);
  let length = 0;
  for (let i = 0; i < count; i++) {
    const z = start.z + (end.z - start.z) * i / (count - 1);
    const {x, y} = atlas.trunkAt(z);
    const k = i * 8;
    if (i) length += Math.hypot(x - points[k - 8], z - points[k - 6]);
    points.set([x, y, z, length], k);
  }
  return {points, start: 0, count, name: 'Greywater Highway'};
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

// Reuse map bounds before projecting the pin onto the surveyed curves.
export function createRoutePlanner(atlas, paths) {
  const nodes = new Map(atlas.manifest.nodes.map(n => [n.id, n]));
  const bounds = new Map(paths.map(({r, bounds}) => [r.id, bounds]));
  const adjacency = new Map(), county = [];
  for (const edge of atlas.manifest.graph) {
    const trunk = edge.road === 'trunk';
    const road = trunk ? trunkSection(atlas, nodes.get(edge.from), nodes.get(edge.to)) : atlas.roads.get(edge.road);
    const points = trunk ? road.points : atlas.points;
    const start = road.start * 8, end = start + (road.count - 1) * 8;
    const length = points[end + 3];
    if (!(length > 0)) continue;
    county.push({id:edge.road,name:roadLabel(road),parent:road.parent||edge.road,turn:!!road.junction,
      bounds:bounds.get(edge.road),points,start,end,length,from:edge.from,to:edge.to,directions:null});
  }
  const sections=attachApproaches(county,paths);
  for(const section of sections){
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

  function nearest({x, z, y},limit=Infinity) {
    let best = limit*limit, match;
    for (const section of sections) {
      const b = section.bounds, p = section.points;
      if (b && (Math.max(0, b[0]-x, x-b[2])**2 + Math.max(0, b[1]-z, z-b[3])**2 > best)) continue;
      for (let i = section.start; i < section.end; i += 8) {
        const dx = p[i+8]-p[i], dz = p[i+10]-p[i+2];
        const f = clamp(((x-p[i])*dx + (z-p[i+2])*dz) / (dx*dx+dz*dz || 1));
        const px = p[i]+dx*f, pz = p[i+2]+dz*f;
        const dy = Number.isFinite(y) ? p[i+1]+f*(p[i+9]-p[i+1])-y : 0;
        const distance = (px-x)**2 + (pz-z)**2 + dy*dy;
        if (distance < best) {
          best = distance;
          match = {x:px, y:p[i+1]+f*(p[i+9]-p[i+1]), z:pz,offset:Math.sqrt(distance), s:p[i+3]+f*(p[i+11]-p[i+3]), section};
        }
      }
    }
    return match;
  }

  function* search(origin, destination, limit=Infinity) {
    // Capture once. The live vehicle vector can change while a reroute yields.
    const here = {x:origin.x, y:origin.y, z:origin.z};
    const start = nearest(here,limit), goal = destination.section?destination:nearest(destination);
    if (!start || !goal) return null;
    const frontier = new TinyQueue([], (a,b) => a.cost - b.cost), seen = new Set();
    function enqueue(arc, previous = null) {
      const section = arc.section;
      const from = previous ? point(section, arc.reverse ? section.end : section.start) : start;
      const finish = section === goal.section && (arc.reverse ? from.s >= goal.s : from.s <= goal.s);
      const to = finish ? goal : point(section, arc.reverse ? section.start : section.end);
      const cost = (previous?.cost || 0) + Math.abs(to.s - from.s);
      frontier.push({arc, from, to, cost, previous, finish});
    }
    for (const arc of start.section.directions) enqueue(arc);
    function permitted(arc,next){
      return arc.section!==next.section&&(arc.section.approach||next.section.approach||
        arc.exit.x*next.enter.x+arc.exit.z*next.enter.z>=turnLimit);
    }
    let visited=0;
    while (frontier.length) {
      if(++visited%128===0)yield;
      const step = frontier.pop();
      if (step.finish) {
        const legs = [];
        for (let s = step; s; s = s.previous) {
          // Count legal alternatives only on the final route. Crossing a
          // bridge, a road-name change and a hairpin are not decisions.
          s.choice=adjacency.get(s.arc.to).filter(next=>permitted(s.arc,next)).length>1;
          legs.push(s);
        }
        return {legs:legs.reverse(), origin:here, metres:step.cost, name:goal.section.name, x:goal.x, z:goal.z};
      }
      const {arc} = step;
      if (seen.has(arc)) continue;
      seen.add(arc);
      for (const next of adjacency.get(arc.to) || []) {
        if (seen.has(next)||!permitted(arc,next))continue;
        // County lanes meet through curved slip roads. Private entrances
        // and service junctions are explicit turns and can be perpendicular.
        enqueue(next, step);
      }
    }
    return null;
  }
  function plan(origin,destination,limit){
    const job=search(origin,destination,limit);
    let result;
    do result=job.next();while(!result.done);
    return result.value;
  }
  plan.nearest=nearest;
  plan.search=search;
  return plan;
}

// Clip both ends to the exact station of the player and pin, even on the
// same section. Never draw chords across a bend or across a disconnected gap.
export function traceRoute(path, route) {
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
