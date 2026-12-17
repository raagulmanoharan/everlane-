// Site-local engineering revision for the two surveyed Mere County addresses.
// Keep the signed junctions, highway crossing, hall portals and photo courts.
// A metre is one world unit. The same samples feed terrain, map, Jolt and paint.
import {connectRoadNetwork,worldRoadPoint} from './destination-road-network.js';
import {markRoadEndings} from './road-endings.js';

const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const smooth=t=>t*t*(3-2*t);
const blend=(a,b,x)=>smooth(Math.min(1,Math.max(0,(x-a)/(b-a))));
const point=(x,z)=>({x,z,structure:'ground'});
function station(edge,points){
  let s=0;
  for(let i=0;i<points.length;i++){
    if(i)s+=distance(points[i-1],points[i]);
    points[i].s=s;
  }
  edge.points=points;edge.length=s;
}
// Consecutive cubic handles are tangent at the pass and at every switchback.
// Re-sample at nearly uniform spacing even on the inside of a hairpin.
function replaceRun(edge,first,last,handles){
  const old=edge.points,head=old.filter(q=>q.s<=first),tail=old.filter(q=>q.s>=last);
  const a=head.at(-1),b=tail[0],path=[a];let length=0;
  for(const [x1,z1,x2,z2,x3=b.x,z3=b.z] of handles){
    const p=path.at(-1);
    const m=Math.ceil((distance(p,point(x1,z1))+Math.hypot(x2-x1,z2-z1)+Math.hypot(x3-x2,z3-z2))/.9);
    for(let i=1;i<=m;i++){
      const t=i/m,u=1-t;
      const q=point(u*u*u*p.x+3*u*u*t*x1+3*u*t*t*x2+t*t*t*x3,
                    u*u*u*p.z+3*u*u*t*z1+3*u*t*t*z2+t*t*t*z3);
      length+=distance(path.at(-1),q);q.run=length;path.push(q);
    }
  }
  const count=Math.ceil(length/3);
  for(let i=1,j=1;i<count;i++){
    const run=i*length/count;
    while(path[j].run<run)j++;
    const u=path[j-1],v=path[j],t=(run-(u.run||0))/(v.run-(u.run||0));
    head.push(point(u.x+(v.x-u.x)*t,u.z+(v.z-u.z)*t));
  }
  station(edge,head.concat(tail));
  return [a.s,b.s];
}
// Constant middle grade with two parabolic vertical curves at the ends.
function ease(s,start,end){
  const t=Math.min(1,Math.max(0,(s-start)/(end-start))),e=.115;
  return t<e?t*t/(2*e*(1-e)):t>1-e?1-(1-t)**2/(2*e*(1-e)):(t-e/2)/(1-e);
}
function meridian(p){
  const j=p.journey,main=j.edges.find(e=>e.id==='main'),exit=j.edges.find(e=>e.id==='exit');
  const deck=j.flyover.deckY;
  const [start,finish]=replaceRun(main,490,1125,[
    [-362,-378,-433,-271,-528,-176],
    [-623,-81,-503,61,-388,-13],
    [-273,-87,-291,-237,-176,-292],
    [-61,-347,0,-275],
  ]);
  p.y=deck+52;
  p.placement={...p.placement,context:'wooded_summit',maxGrade:.08,openRadius:0};
  p.landscapeRadius=780;
  j.structures.find(s=>s.kind==='flyover').toS=start;
  j.label='North Meridian · High Pass';
  j.instructions='Cross the highway, climb through the switchbacks and follow the ridge to the dome. Take the instrument hall loop and descend the east shoulder.';
  for(const q of main.points){
    if(q.s<j.flyover.crossEnd)continue;
    q.structure=q.s<start?'deck':'ground';
    q.y=deck+52*ease(q.s,start+8,finish-10);
  }
  const [,descentEnd]=replaceRun(exit,62,534,[
    [98,-246,218,-239,345,-250],
    [472,-261,513,-388,379,-411],
    [245,-434,117,-399,105,-486],
    [99,-529,132,-560],
  ]);
  const bottom=exit.points.find(q=>q.s>=descentEnd).y;
  for(const q of exit.points)if(q.s<descentEnd)q.y=p.y+(bottom-p.y)*ease(q.s,45,descentEnd);
  for(const e of j.edges)if(e!==main&&e!==exit)for(const q of e.points)q.y=p.y;
  for(const stop of j.stops)stop.y=p.y;
  p.headland='meridian';
}
function keeper(p){
  const main=p.journey.edges[0];
  // Follow a spit, then turn in toward the beacon across the inlet. Leave
  // the original lookout spur and the entire level quay street connected.
  const [start,end]=replaceRun(main,571,1100,[
    [324,-36,376,54,296,89],
    [216,124,203,9,174,-37],
    [164,-53,145,-65],
  ]);
  for(const q of main.points)if(q.s>start&&q.s<end)
    q.y=p.y+3.7*Math.sin(Math.PI*(q.s-start)/(end-start))**2;
  p.landscapeRadius=595;
  p.waterLayout.basin={x:3,z:178,rx:288,rz:270};
  p.headland='keeper';
  p.journey.instructions='Pass the upper harbour outlook and follow the exposed headland road around the inlet to Lantern Quay.';
}
export function engineerHeadland(p){
  if(p.headland||p.pilotRevision)return;
  if(p.id==='north_observatory'&&p.receivingRoad?.id==='regional-148'&&p.side===1)meridian(p);
  else if(p.id==='keeper_pier'&&p.receivingRoad?.id==='belt--24-5'&&p.side===-1)keeper(p);
  else return;
  const j=p.journey;
  p.approachLength=j.length=Math.round(j.edges[0].length);
  j.maxGrade=0;
  for(const e of j.edges)for(let i=0;i<e.points.length;i++){
    const q=e.points[i],w=worldRoadPoint(p,q.x,q.z);
    if(i)j.maxGrade=Math.max(j.maxGrade,Math.abs(q.y-e.points[i-1].y)/(q.s-e.points[i-1].s));
    for(const [bounds,pt,pad] of [[j.bounds,q,24],[j.worldBounds,w,40]]){
      bounds.minX=Math.min(bounds.minX,pt.x-pad);bounds.maxX=Math.max(bounds.maxX,pt.x+pad);
      bounds.minZ=Math.min(bounds.minZ,pt.z-pad);bounds.maxZ=Math.max(bounds.maxZ,pt.z+pad);
    }
  }
  connectRoadNetwork(p,j);markRoadEndings(j);
}

// Compose the mountain first. Cut the benches into this mass later, before
// the shared pavement support filter. Avoid an artificial rim at tile edges.
export function headlandHeight(p,x,z,h){
  if(p.headland==='meridian'){
    const r=Math.hypot(x,z);
    if(r>=760)return h;
    const shelf=Math.max(Math.abs(x)-119,Math.abs(z-13)-122,0);
    const ridges=7*Math.sin(x*.029+z*.015)+4.5*Math.sin(z*.058-x*.013)+2.7*Math.cos(x*.092+z*.085);
    const summit=p.y+(.9*Math.sin(x*.13)*Math.cos(z*.07)+ridges*blend(6,103,shelf)
                 -Math.min(80,shelf*.34))*blend(0,18,shelf);
    // A spur below the west switchback, with a rock face on its uphill side.
    const spur=114+.047*(Math.min(x,-238)+440)+ridges-25*blend(95,238,Math.abs(z+150))-28*blend(-210,205,x);
    const mountain=Math.max(summit,spur);
    return h+(mountain-h)*(1-blend(421,760,r));
  }
  if(p.headland==='keeper'){
    const r=Math.hypot(x-62,z-42);
    if(r>=510)return h;
    const salt=p.y+1.5+Math.sin(x*.044+z*.071)*1.6+Math.sin(x*.12-z*.039)*.9;
    return h+(salt-h)*(1-blend(300,510,r));
  }
  return h;
}

export function headlandBank(p,l,q,h){
  if(!q||q.structure!=='ground'||q.edge!=='main'&&q.edge!=='exit')return h;
  const d=q.distance-q.width*.5;
  if(d<5||d>=50)return h;
  const end=q.edge==='main'?p.journey.length:q.s+1;
  const edge=blend(5,30,d)*(1-blend(30,50,d));
  const wave=Math.sin(l.z*.26+l.x*.12)*.83+Math.sin(l.x*.47-l.z*.06)*.42;
  if(p.headland==='meridian'){
    const zone=q.edge==='main'?blend(512,618,q.s)*(1-blend(end-340,end-142,q.s)):
      blend(72,155,q.s)*(1-blend(692,883,q.s));
    // Cross-slope follows summit bearing. Switch from a cut to a drop as
    // the alignment turns, without flipping the bank at the apex.
    const toward=(-l.x*q.tz+l.z*q.tx)/(Math.hypot(l.x,l.z)||1);
    const offset=Math.tanh(toward*q.lateral*.15);
    const target=q.y+offset*(12.8+2.7*Math.sin(q.s*.037))+wave*1.65;
    return h+(target-h)*edge*zone;
  }
  return h+(1.1+wave)*edge*blend(412,634,q.s)*(1-blend(end-180,end-80,q.s));
}

// The atlas stores only county highways and streets. Render the private
// approaches from the same stations as the car. Cached by the pause map at
// each zoom level, without changing highway route snapping or discovery.
export function traceHeadlandRoads(path,site){
  if(!site.headland)return;
  for(const edge of site.journey.edges){
    for(let i=0;i<edge.points.length;i++){
      const v=edge.points[i],w=worldRoadPoint(site,v.x,v.z);
      if(i===0)path.moveTo(w.x,-w.z);
      else path.lineTo(w.x,-w.z);
    }
  }
}
