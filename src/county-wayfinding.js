import {arrivalPlans} from './site-arrivals.js';
import {peninsulaSigns} from './peninsula-signs.js';
import {interchangeSigns} from './county-interchanges.js';
// Reuse the weathered county sign model; the fixed graph supplies its content.
const cache = new WeakMap();
export function countySigns(atlas) {
  if (cache.has(atlas)) return cache.get(atlas);
  const result = [...interchangeSigns(atlas)],
    nodes = new Map(atlas.manifest.nodes.map((n) => [n.id, n])),
    degree = new Map(),
    adjacency = new Map();
  const hills=atlas.manifest.riverOfHills;
  if(hills){
    const road=atlas.roads.get(hills.roadId);
    for(const reverse of [false,true]){
      const i=(reverse?road.start+road.count-22:road.start+21)*8,dir=reverse?-1:1,tx=atlas.points[i+4]*dir,tz=atlas.points[i+5]*dir;
      result.push({id:`river-of-hills:${dir}`,x:atlas.points[i]+tz*(road.width*.5+2.4),z:atlas.points[i+2]-tx*(road.width*.5+2.4),heading:Math.atan2(-tx,-tz),routeZ:atlas.points[i+2],title:'River of Hills',subtitle:'DIPS · LIMITED SIGHT DISTANCE',arrow:'↑',road:road.id});
    }
  }
  // Sign the main highway as well as the side roads: its exits and finite ends
  // must be understandable from the driving lane before the decision point.
  function highwaySign(id, z, travel, title, subtitle, arrow) {
    const p = atlas.trunkAt(z),
      a = atlas.trunkAt(z - 4),
      b = atlas.trunkAt(z + 4),
      run = Math.hypot(b.x - a.x, 8),
      tx = ((b.x - a.x) / run) * travel,
      tz = (8 / run) * travel;
    result.push({
      id,
      x: p.x + tz * (p.halfWidth + 3.2),
      z: z - tx * (p.halfWidth + 3.2),
      heading: Math.atan2(-tx, -tz),
      routeZ: z,
      title,
      subtitle,
      arrow,
      road: "trunk",
    });
  }
  // Highway departures use physical-taper signs above. The former graph-based
  // boards were behind the driver by the time the actual ramp became visible.
  for (const [end, travel, name] of [
    [atlas.manifest.trunk.maxZ, 1, "Northshore Road"],
    [atlas.manifest.trunk.minZ, -1, "Southern Shore Road"],
  ]) {
    highwaySign(
      `county-terminal:${travel}`,
      end - travel * 180,
      travel,
      name,
      "ROAD FORKS AHEAD",
      "↔",
    );
  }
  // A flyover is a through avenue, not an unexplained elevated side street.
  // Put the decision on the ground approach, before the climb starts.
  for (const id of ["mere-city", "dunwich"]) {
    const route = atlas.manifest.roads.filter(
      (r) => r.parent === `${id}-crosstown-flyover`,
    );
    if (!route.length) continue;
    for (const [road, reverse] of [
      [route[0], false],
      [route.at(-1), true],
    ]) {
      const index = reverse ? road.start + road.count - 1 : road.start,
        a = index * 8,
        direction = reverse ? -1 : 1,
        tx = atlas.points[a + 4] * direction,
        tz = atlas.points[a + 5] * direction,
        p = atlas.nearest(
          atlas.points[a] - tx * 130,
          atlas.points[a + 2] - tz * 130,
          { ground: true, radius: 75 },
        );
      if (!p) continue;
      const look =
          (reverse
            ? Math.max(road.start, index - 12)
            : Math.min(road.start + road.count - 1, index + 12)) * 8,
        side =
          (atlas.points[look] - atlas.points[a]) * tz -
          (atlas.points[look + 2] - atlas.points[a + 2]) * tx,
        arrow = side > 1 ? "↗" : side < -1 ? "↖" : "↑";
      result.push({
        id: `flyover-advance:${id}:${direction}`,
        x: p.x + tz * (p.width / 2 + 3.2),
        z: p.z - tx * (p.width / 2 + 3.2),
        heading: Math.atan2(-tx, -tz),
        routeZ: p.z,
        title: road.name,
        subtitle: `THROUGH ROUTE ${arrow} · LOCAL STREETS ↑`,
        arrow,
        road: p.edge,
      });
    }
  }
  for (const e of atlas.manifest.graph) {
    for (const id of [e.from, e.to]) {
      if (!adjacency.has(id)) adjacency.set(id, []);
      adjacency.get(id).push(e);
    }
    degree.set(e.from, (degree.get(e.from) || 0) + 1);
    degree.set(e.to, (degree.get(e.to) || 0) + 1);
  }
  const surveyed=peninsulaSigns(atlas,adjacency,result);
  for (const r of atlas.manifest.roads)
    for (const join of r.connections) {
      if(surveyed.has(join.node))continue;
      if (
        r.length < 400 ||
        r.kind === "fork" ||
        r.kind === "bend" ||
        (degree.get(join.node) || 0) < 3
      )
        continue;
      const node = nodes.get(join.node);
      if (!node) continue;
      const options = (adjacency.get(node.id) || []).filter(
        (e) => e.road !== r.id,
      );
      const other =
        options.find(
          (e) =>
            e.road === "trunk" || atlas.roads.get(e.road)?.parent !== r.parent,
        ) || options[0];
      let destinationRoad = atlas.roads.get(other?.road);
      if (destinationRoad?.kind === "fork") {
        const far = other.from === node.id ? other.to : other.from;
        const exit = (adjacency.get(far) || []).find(
          (e) =>
            (e.from === far || e.to === far) &&
            e.road !== other.road &&
            atlas.roads.get(e.road)?.kind !== "fork" &&
            atlas.roads.get(e.road)?.parent !== r.parent,
        );
        destinationRoad = atlas.roads.get(exit?.road) || destinationRoad;
      }
      const destination =
        other?.road === "trunk" ? "Mere Highway" : destinationRoad?.name;
      if (!destination) continue;
      for (const direction of [-1, 1]) {
        const station = join.s - direction * 140;
        if (station < 30 || station > r.length - 30) continue;
        let i = r.start;
        while (
          i < r.start + r.count - 2 &&
          atlas.points[(i + 1) * 8 + 3] < station
        )
          i++;
        const a = i * 8,
          x = atlas.points[a],
          z = atlas.points[a + 2],
          tx = atlas.points[a + 4] * direction,
          tz = atlas.points[a + 5] * direction;
        const target = nodes.get(
            other.from === node.id ? other.to : other.from,
          ),
          cross = target
            ? tx * (target.z - node.z) - tz * (target.x - node.x)
            : 0;
        result.push({
          id: `county-sign:${r.id}:${join.node}:${direction}`,
          x: x + tz * (r.width / 2 + 3.2),
          z: z - tx * (r.width / 2 + 3.2),
          heading: Math.atan2(-tx, -tz),
          routeZ: node.z,
          title: destination,
          subtitle:
            r.kind === "ramp" ? "GIVE WAY AT JUNCTION" : "JUNCTION AHEAD",
          arrow: cross > 0 ? "→" : "←",
          road: r.id,
        });
      }
    }
  result.push(...(atlas.manifest.roadworks || []).flatMap((w) => w.signs));
  // Settlement gateways name the place when entering from either end of a street.
  const streets = new Map();
  for (const l of atlas.manifest.districtLots || []) {
    if (atlas.roads.get(l.countyRoad)?.urban) continue;
    const key = l.countyDistrict + ":" + l.countyRoad;
    if (!streets.has(key))
      streets.set(key, {
        district: l.countyDistrict,
        road: l.countyRoad,
        min: l.station,
        max: l.station,
      });
    const s = streets.get(key);
    s.min = Math.min(s.min, l.station);
    s.max = Math.max(s.max, l.station);
  }
  for (const street of streets.values()) {
    const d = atlas.manifest.districts.find((d) => d.id === street.district),
      r = atlas.roads.get(street.road);
    for (const direction of [1, -1]) {
      const station = direction === 1 ? street.min - 100 : street.max + 100;
      if (station < 25 || station > r.length - 25) continue;
      let i = r.start;
      while (
        i < r.start + r.count - 2 &&
        atlas.points[(i + 1) * 8 + 3] < station
      )
        i++;
      const a = i * 8,
        x = atlas.points[a],
        z = atlas.points[a + 2],
        tx = atlas.points[a + 4] * direction,
        tz = atlas.points[a + 5] * direction;
      result.push({
        id: `district:${d.id}:${r.id}:${direction}`,
        x: x + tz * (r.width / 2 + 3.2),
        z: z - tx * (r.width / 2 + 3.2),
        heading: Math.atan2(-tx, -tz),
        routeZ: z,
        title: d.name,
        subtitle:
          d.kind === "city" ? "CITY LIMIT · 40 KM/H" : "VILLAGE · 30 KM/H",
        footer: "MERE COUNTY",
        arrow: "↑",
        road: r.id,
      });
    }
  }
  // Both ends of the cinema lane were public. The letter board over
  // the footgate is too far beyond the uphill decision to serve as a turn sign.
  const drives=arrivalPlans({county:atlas});
  const field=drives.find(plan=>plan.id==='greyhaven_field');
  if(field){
    // The city limit board sits between the two cinema signs. Keep its
    // speed limit and indicate both choices before the island separates.
    const limit=result.find(s=>s.id==='district:greyhaven:'+field.road+':-1');
    if(limit)limit.reverseTurn='CINEMA';
    const r=atlas.roads.get(field.road),p=atlas.points;
    for(const [dir,index] of [[1,field.start-6],[-1,field.stations.at(-1).index+10]]){
      if(index<0||index>=r.count)continue;
      const i=(r.start+index)*8,tx=dir*p[i+4],tz=dir*p[i+5],offset=r.width*.5+3.5;
      result.push({id:'picture-field:'+dir,road:r.id,routeZ:p[i+2],oneSided:true,
        x:p[i]+tz*offset,z:p[i+2]-tx*offset,heading:Math.atan2(-tx,-tz),
        title:'Cinema',subtitle:dir===1?'UPPER TERRACE':'VIEWING BAYS',cinema:true,
        footer:'GREYHAVEN',width:3.06,height:1.34,center:2.06,arrow:dir===1?'↗':'↖'});
    }
    // The through driver has already passed the advance sign when
    // the roads separate. Confirm the choice on the grass island, and
    // mark the stop beyond the last bay, clear of the screen sightline.
    for(const [index,stop] of [[616,false],[625,true]]){
      const q=field.stations[index-field.start], [x,,z]=stop?q.right:q.edge;
      const offset=stop?1.48:q.inner*.48;
      result.push({id:'greyhaven:'+(stop?'parking':'fork'),road:r.id,routeZ:z,oneSided:true,
        x:x+q.nx*offset,z:z+q.nz*offset,heading:Math.atan2(-q.nz,q.nx)+(stop?.17:0),
        title:stop?'P':'Cinema',subtitle:stop?'VIEWING BAYS':'PICTURE FIELD',cinema:true,
        footer:'GREYHAVEN',width:stop?1.44:3.35,height:stop?1.21:1.54,
        center:stop?1.92:2.35,arrow:stop?'':'↗'});
    }
  }
  // This is the fan house service bay, not a branch of the tunnel.
  // Put the parking plate just behind the wall at its widest station.
  const service=drives.find(p=>p.id==='west-reach');
  if(service){
    const q=service.stations.find(q=>q.index===153);
    const [x,,z]=q.right;
    result.push({id:'ventilation:bay',road:service.road,routeZ:z,
      x:x+q.nx*.92,z:z+q.nz*.92,heading:Math.atan2(q.nz,-q.nx),
      title:'P',subtitle:'SERVICE BAY',footer:'VENTILATION',cinema:true,
      width:1.12,height:1.32,center:2.02,arrow:''});
  }
  // Modest lane plates face approaching traffic. Give the track a name
  // without advertising the destination beyond the trees.
  for(const {id,road,gravel,stations} of drives){
    if(!gravel)continue;
    const r=atlas.roads.get(road),p=atlas.points;
    for(const dir of [1,-1]){
      const i=(r.start+(dir===1?stations[0].index:stations.at(-1).index)-dir*2)*8;
      const tx=p[i+4],tz=p[i+5],d=r.width*.5+2.65;
      result.push({id:'lane:'+id+':'+dir,road,routeZ:p[i+2],oneSided:true,
        x:p[i]+tz*d,z:p[i+2]-tx*d,heading:Math.atan2(-tx*dir,-tz*dir),
        title:id==='high-pass'?'Mast Lane':id==='crescent'?'Water Lane':'Sound Track',
        subtitle:'GRAVEL',footer:'UNSEALED',fingerpost:true,
        width:1.78,height:.78,center:1.63,arrow:dir===1?'↖':'↗'});
    }
  }
  cache.set(atlas, result);
  return result;
}
