// Physical highway departures, not graph fork nodes. The fixed graph can join a
// slip road hundreds of metres before its paved taper actually leaves the trunk.
// Keep lane direction, signs and paint tied to the same sampled road geometry.
const cache = new WeakMap();
const paintCache = new WeakMap();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// A destination and an action, not three rows of small metadata. These physical
// cap heights remain readable from a normal chase camera before lane selection.
export const COUNTY_GUIDE_PRINT=Object.freeze({width:512,height:224,titleFont:80,titleBaseline:91,exitFont:74,exitBaseline:191,advanceFont:52});
export function countyGuideTitle(title){return title.replace(/\s+(Crossing|Highway|Road)$/i,'').toUpperCase();}

export function sampleCountyRoad(atlas, road, station) {
  const p = atlas.points, end = road.start + road.count - 1;
  let lo = road.start, hi = end;
  station = clamp(station, 0, road.length);
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (p[mid * 8 + 3] <= station) lo = mid;
    else hi = mid;
  }
  const a = lo * 8, b = Math.min(end, lo + 1) * 8;
  const t = clamp((station - p[a + 3]) / Math.max(.001, p[b + 3] - p[a + 3]));
  const mix = k => p[a + k] + (p[b + k] - p[a + k]) * t;
  const tx = mix(4), tz = mix(5), run = Math.hypot(tx, tz) || 1;
  return {x:mix(0), y:mix(1), z:mix(2), tx:tx/run, tz:tz/run, s:station, road:road.id, width:road.width};
}

export function countyInterchanges(atlas) {
  if (cache.has(atlas)) return cache.get(atlas);
  const byNode = new Map();
  for (const road of atlas.manifest.roads) {
    if (road.kind !== 'ramp') continue;
    for (const c of road.connections) {
      if (!byNode.has(c.node)) byNode.set(c.node, []);
      byNode.get(c.node).push(road);
    }
  }
  const nodes = new Map(atlas.manifest.nodes.map(n => [n.id,n]));
  const approaches = [];
  for (const node of atlas.manifest.nodes) {
    if (!node.highwayApron) continue;
    const roads = byNode.get(node.id) || [];
    const taper = roads.find(r => r.connections.some(c => {
      const n = nodes.get(c.node);
      return n && n.id !== node.id && Math.abs(n.x-atlas.trunkAt(n.z).x) < 1;
    }));
    const bend = roads.find(r => r !== taper);
    if (!taper || !bend) continue;
    const fork = nodes.get(taper.connections.find(c => c.node !== node.id).node);
    const trunk = atlas.trunkAt(node.z), side = Math.sign(node.x-trunk.x) || 1;
    const departureTravel = Math.sign(node.z-fork.z) || 1;
    // Follow the existing county lane directions: each physical split has a
    // departure and an opposing entry. Do not invite the driver into both.
    const flow = side, exit = flow === departureTravel;
    let index = 0;
    atlas.manifest.interchanges.forEach((z,i) => {
      if (Math.abs(z-node.z) < Math.abs(atlas.manifest.interchanges[index]-node.z)) index=i;
    });
    const route = atlas.roads.get(`cross-${index+1}-3`);
    approaches.push({id:node.id, node, fork, taper, bend, side, departureTravel, flow, exit,
      number:index+1, destination:route?.name || bend.name.replace(/ slip road/i,' Crossing'),
      minZ:Math.min(node.z,fork.z)-110,maxZ:Math.max(node.z,fork.z)+110});
  }
  const byRoad = new Map();
  for (const a of approaches) for (const r of [a.taper,a.bend]) byRoad.set(r.id,a);
  const result={approaches,byRoad,near:(x,z,radius=90)=>approaches.filter(a=>z>=a.minZ-radius&&z<=a.maxZ+radius&&Math.abs(x-atlas.trunkAt(z).x)<180+radius)};
  cache.set(atlas,result);return result;
}

// A decal plan is pure geography. Height sampling is done by the renderer using
// the same crowned surface as physics, after clipped pavement has been built.
function stripe(a,b,width,tag,road=null) {
  const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,nx=dz/l*width/2,nz=-dx/l*width/2;
  return {tag,road,points:[[a.x-nx,a.y,a.z-nz],[a.x+nx,a.y,a.z+nz],[b.x-nx,b.y,b.z-nz],[b.x+nx,b.y,b.z+nz]]};
}
function arrow(center,tx,tz,tag,road=null) {
  const right={x:tz,z:-tx},point=(x,z)=>[center.x+right.x*x+tx*z,center.y,center.z+right.z*x+tz*z];
  return [
    {tag,road,points:[point(-.15,-3.2),point(.15,-3.2),point(-.15,.65),point(.15,.65)]},
    {tag,road,points:[point(-.95,.4),point(.95,.4),point(0,2.8)]}
  ];
}

function auxiliaryTurn(atlas,a){
  const start=a.taper.connections[0].node===a.fork.id,forward=start?1:-1;
  const q=sampleCountyRoad(atlas,a.taper,start?a.taper.length-55:55),tx=q.tx*forward,tz=q.tz*forward;
  const turn=interchangeDepartureArrow(atlas,a)==='↖'?-1:1,nx=-tz*turn,nz=tx*turn;
  const point=(l,s)=>({x:q.x+nx*(l+.35)+tx*s,y:q.y,z:q.z+nz*(l+.35)+tz*s});
  const head=[point(.675,1.525),point(1.525,.675),point(1.95,1.95)];
  const marks=[stripe(point(0,-3),point(0,.05),.30,'auxiliary-turn',a.taper.id),stripe(point(0,0),point(1.1,1.1),.30,'auxiliary-turn',a.taper.id),{tag:'auxiliary-turn',road:a.taper.id,points:head.map(p=>[p.x,p.y,p.z])}];
  // A directional arrow may use only the real widening exit lane. Keep both
  // main through lanes continuous and never paint a turn into opposing entry.
  const fits=marks.every(mark=>mark.points.every(([x,,z])=>{
    const trunk=atlas.trunkAt(z),road=atlas.nearest(x,z,{ground:true,radius:12});
    return Math.abs(x-trunk.x)>trunk.halfWidth+.3&&road?.edge===a.taper.id&&road.distance<road.width/2-.25;
  }));
  return fits?marks:[];
}

export function interchangePaint(atlas, a) {
  const result=[], taper=a.taper, start=taper.connections[0].node===a.fork.id;
  // A broken edge guides the auxiliary lane through the long parallel taper.
  const samples=[];
  for (let s=0;s<=taper.length;s+=4) {
    const q=sampleCountyRoad(atlas,taper,start?s:taper.length-s),trunk=atlas.trunkAt(q.z);
    const available=Math.abs(q.x-trunk.x)+q.width/2-trunk.halfWidth;
    if(available<1.4)continue;
    samples.push({x:trunk.x+a.side*(trunk.halfWidth-.22),z:q.z,y:trunk.y,s});
  }
  for(let i=1;i<samples.length;i++)if(Math.floor(samples[i].s/6)%2===0)
    result.push(stripe(samples[i-1],samples[i],.15,'auxiliary-guide'));

  // Narrow painted gore inside the paved inner shoulder of the ramp. It never
  // invents an asphalt triangle over the grass between two separated roads.
  const gore=[];
  for(let s=Math.max(0,taper.length-70);s<=taper.length;s+=3) {
    const q=sampleCountyRoad(atlas,taper,start?s:taper.length-s),trunk=atlas.trunkAt(q.z);
    const delta=Math.abs(q.x-trunk.x),inner=Math.max(trunk.halfWidth+.35,delta-q.width/2+.22),outer=delta-1.45;
    if(outer-inner<.10)continue;
    gore.push({inner:{x:trunk.x+a.side*inner,y:q.y,z:q.z},outer:{x:trunk.x+a.side*outer,y:q.y,z:q.z},s});
  }
  for(let i=1;i<gore.length;i++) {
    result.push(stripe(gore[i-1].outer,gore[i].outer,.16,'gore-outline',taper.id));
    if(i%2===0)result.push(stripe(gore[i-1].inner,gore[i].outer,.27,'gore-hatch',taper.id));
  }
  // The physical bend receives traffic-direction arrows; the opposing entry
  // explicitly points toward the trunk instead of looking like another exit.
  const bendStart=a.bend.connections[0].node===a.node.id;
  for(const distance of [22,78]) {
    const q=sampleCountyRoad(atlas,a.bend,bendStart?distance:a.bend.length-distance);
    const along=(a.exit?1:-1)*(bendStart?1:-1);
    result.push(...arrow(q,q.tx*along,q.tz*along,a.exit?'exit-arrow':'entry-arrow',a.bend.id));
  }
  if(a.exit)for(const distance of [125,55]) {
    const z=a.node.z-a.flow*distance,t=atlas.trunkAt(z),f=atlas.trunkAt(z+2),b=atlas.trunkAt(z-2),l=Math.hypot(f.x-b.x,4),tx=(f.x-b.x)/l*a.flow,tz=4/l*a.flow;
    const offsets=t.halfWidth>=6.5?[.25,.70]:[.5];
    for(const fraction of offsets)result.push(...arrow({x:t.x+a.side*t.halfWidth*fraction,z,y:t.y},tx,tz,'through-arrow'));
  }
  if(a.exit)result.push(...auxiliaryTurn(atlas,a));
  return result;
}

export function interchangeDepartureArrow(atlas,approach){
  const before=atlas.trunkAt(approach.node.z-4),after=atlas.trunkAt(approach.node.z+4),run=Math.hypot(after.x-before.x,8);
  const tx=(after.x-before.x)/run*approach.flow,tz=8/run*approach.flow;
  const start=approach.bend.connections[0].node===approach.node.id,station=Math.min(75,approach.bend.length*.33);
  const branch=sampleCountyRoad(atlas,approach.bend,start?station:approach.bend.length-station),direction=start?1:-1;
  // Camera-independent driving coordinates. Cross with the up axis to obtain
  // the driver's right; a western departure is not automatically a right turn.
  const turn=(tx*branch.tz-tz*branch.tx)*direction;
  return turn>.04?'↗':turn<-.04?'↖':'↑';
}

export function interchangeSigns(atlas) {
  const result=[];
  const besideRamp=(q,a,width,eye)=>{
    // World-X offsets put boards back into the lane on the curved interchanges.
    // Use the actual road normal, including the whole sign panel's projection.
    const outward=Math.sign(q.tz*a.side)||1,nx=q.tz*outward,nz=-q.tx*outward;
    let offset=q.width/2+width/2+1.15,sign;
    for(let i=0;i<3;i++){
      const x=q.x+nx*offset,z=q.z+nz*offset,heading=Math.atan2(eye.x-x,eye.z-z);
      sign={x,z,heading};
      offset=q.width/2+Math.abs(Math.cos(heading)*nx-Math.sin(heading)*nz)*width/2+1.15;
    }
    return sign;
  };
  for(const a of countyInterchanges(atlas).approaches) {
    const bendStart=a.bend.connections[0].node===a.node.id;
    if(a.exit) {
      // Advance board before lane selection, plus a physical-split confirmation
      // that stays in view once the early graph junction is behind the driver.
      const z=a.fork.z-a.flow*75,t=atlas.trunkAt(z),ahead=atlas.trunkAt(z+2),behind=atlas.trunkAt(z-2),l=Math.hypot(ahead.x-behind.x,4),tx=(ahead.x-behind.x)/l*a.flow,tz=4/l*a.flow,arrow=interchangeDepartureArrow(atlas,a);
      result.push({id:`interchange-advance:${a.id}`,x:t.x+tz*(t.halfWidth+4.3),z:z-tx*(t.halfWidth+4.3),heading:Math.atan2(-tx,-tz),routeZ:z,road:'trunk',title:a.destination,subtitle:`EXIT ${a.number} · 300 M`,footer:'MERE HIGHWAY',arrow,highway:true,advance:true,width:6.4,height:2.9,center:4.3});
      // The early board has passed behind the driver by the 80 m commitment
      // point. Repeat the same shared print outside the taper 55 m before its
      // physical split, with a fixed heading toward that incoming road view.
      // This station precedes the seeded verge crowns instead of hiding the
      // first destination letters behind them or clearing away the forest.
      const taperStart=a.taper.connections[0].node===a.fork.id,decision=sampleCountyRoad(atlas,a.taper,taperStart?a.taper.length-55:55);
      const decisionEyeZ=a.node.z-a.flow*80,decisionEye=atlas.trunkAt(decisionEyeZ),decisionPose=besideRamp(decision,a,6.4,{x:decisionEye.x,z:decisionEyeZ});
      result.push({id:`interchange-decision:${a.id}`,...decisionPose,routeZ:decision.z,road:a.taper.id,title:a.destination,subtitle:`EXIT ${a.number}`,footer:'COUNTY ROAD',arrow,highway:true,width:6.4,height:2.9,center:4.3});
      const q=sampleCountyRoad(atlas,a.bend,bendStart?12:a.bend.length-12);
      const eyeZ=a.node.z-a.flow*45,eye=atlas.trunkAt(eyeZ);
      const sign=besideRamp(q,a,6.4,{x:eye.x,z:eyeZ});
      result.push({id:`interchange-exit:${a.id}`,...sign,routeZ:q.z,road:a.bend.id,title:a.destination,subtitle:`EXIT ${a.number}`,footer:'COUNTY ROAD',arrow,highway:true,width:6.4,height:2.9,center:4.3});
    } else {
      const q=sampleCountyRoad(atlas,a.bend,bendStart?30:a.bend.length-30),eyeZ=a.node.z-a.departureTravel*35,eye=atlas.trunkAt(eyeZ),sign=besideRamp(q,a,1.45,{x:eye.x,z:eyeZ});
      result.push({id:`interchange-entry:${a.id}`,...sign,routeZ:q.z,road:a.bend.id,title:'NO ENTRY',subtitle:'ONCOMING TRAFFIC',footer:'',arrow:'',restricted:true,width:1.45,height:1.7,center:2.5});
    }
  }
  return result;
}

export function countyInterchangePaintForTile(atlas, ox, oz) {
  let grid=paintCache.get(atlas);
  if(!grid) {
    grid=new Map();
    for(const approach of countyInterchanges(atlas).approaches)for(const mark of interchangePaint(atlas,approach)) {
      const x=mark.points.reduce((v,p)=>v+p[0],0)/mark.points.length,z=mark.points.reduce((v,p)=>v+p[2],0)/mark.points.length;
      const key=`${Math.floor((x+32)/64)},${Math.floor((z+32)/64)}`;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(mark);
    }
    paintCache.set(atlas,grid);
  }
  return grid.get(`${Math.round(ox/64)},${Math.round(oz/64)}`)||[];
}
