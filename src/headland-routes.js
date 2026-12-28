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
// Integrate a surveyed list of [metres, percent grade] vertical tangents.
// A cubic transition in slope removes the kick where a crest joins a straight.
// Normalize the integral to the fixed elevations at the deck and portals.
function gradeLine(knots){
  const heights=[0];
  for(let i=1;i<knots.length;i++){
    const [s,a]=knots[i-1],[t,b]=knots[i];
    heights.push(heights[i-1]+(t-s)*(a+b)*.005);
  }
  return station=>{
    if(station<=knots[0][0])return 0;
    for(let i=1;i<knots.length;i++){
      const [t,b]=knots[i];
      if(station>t)continue;
      const [s,a]=knots[i-1],u=(station-s)/(t-s);
      const rise=(t-s)*.01*(a*u+(b-a)*u**3*(1-u*.5));
      return (heights[i-1]+rise)/heights.at(-1);
    }
    return 1;
  };
}
function meridian(p){
  const j=p.journey,main=j.edges.find(e=>e.id==='main'),exit=j.edges.find(e=>e.id==='exit');
  const deck=j.flyover.deckY;
  // Climb the west face on three stacked traverses. The first turn curls
  // past a hanging valley, framing the next leg across the hollow.
  const [start]=replaceRun(main,490,1125,[
    [-361,-375,-583,-370,-682,-273],
    [-756,-201,-788,-153,-743,-79],
    [-698,-5,-742,82,-653,103],
    [-564,124,-551,55,-568,-9],
    [-585,-73,-568,-129,-506,-131],
    [-444,-133,-432,-80,-448,-18],
    [-464,44,-451,111,-379,115],
    [-307,119,-279,57,-294,-23],
    [-327,-199,-341,-300,-204,-355],
    [-67,-410,-7,-265]
  ]);
  p.y=deck+159;
  p.placement={...p.placement,context:'wooded_summit',maxGrade:.08,openRadius:0};
  p.landscapeRadius=940;
  j.structures.find(s=>s.kind==='flyover').toS=start;
  j.label='North Meridian · Summit Road';
  j.instructions='Climb the three west hairpins through the cloud bank and follow the exposed ridge to the observatory. Drive through the instrument hall and descend the east shoulder.';
  const uphill=gradeLine([
    [start+8,0],[575,6.6],[672,6.6],[758,-1.6],[819,8],
    [1060,8],[1105,-5],[1142,-5],[1187,8],
    [2250,8],[2294,-4.5],[2328,-4.5],[2372,8],
    [main.length-68,8],[main.length-20,0]
  ]);
  for(const q of main.points){
    if(q.s<j.flyover.crossEnd)continue;
    q.structure=q.s<start?'deck':'ground';
    q.y=deck+(p.y-deck)*uphill(q.s);
  }
  const [,descentEnd]=replaceRun(exit,62,534,[
    [98,-280,278,-342,361,-233],
    [444,-124,205,69,335,221],
    [465,373,684,226,714,12],
    [744,-202,597,-413,393,-419],
    [189,-425,51,-360,79,-490],
    [90,-541,116,-556],
  ]);
  const bottom=exit.points.find(q=>q.s>=descentEnd).y;
  const downhill=gradeLine([
    [58,0],[135,8],[742,8],[798,-4],[843,-4],[899,8],
    [1720,8],[1776,-4],[1821,-4],[1877,8],
    [descentEnd-105,8],[descentEnd,0]
  ]);
  for(const q of exit.points)if(q.s<descentEnd)q.y=p.y+(bottom-p.y)*downhill(q.s);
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
  // Regional 1 descends behind the spit, below harbour datum. Leave
  // a dry ridge between the lower carriageway and the harbour. This same
  // ellipse controls the visible water, bed, foliage and recovery query.
  p.waterLayout.basin={x:-19,z:77,rx:292,rz:153};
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

// A single coarse height field joins the two sets of contours underneath
// the road cuts. Keep the grid off the serialised atlas and out of the car
// loop. The final road support and the building pads are still metre-accurate.
const mountains=new WeakMap(),step=12,half=80,side=half*2+1;
function mountainField(p){
  const height=new Float32Array(side*side),ceiling=new Float32Array(height.length).fill(Infinity);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=(i-half)*step,z=(j-half)*step;
    // Short, rounded cap behind the dome. The west spur and the east spur
    // anchor the middle contours, leaving a deep bowl below the last bend.
    const dx=Math.max(0,Math.abs(x)-109),dz=Math.max(0,Math.abs(z-12)-91);
    height[j*side+i]=Math.max(p.y-.72*Math.hypot(dx,dz),
      p.y-60-.36*Math.hypot(x+437,z-14),p.y-43-.4*Math.hypot(x-412,z+22));
  }
  for(const edge of p.journey.edges){
    if(edge.id!=='main'&&edge.id!=='exit')continue;
    // Spread a talus slope below each bench and limit the uphill cut. Where
    // two switchbacks face each other both constraints shape the rock face.
    for(let k=0;k<edge.points.length;k+=3){
      const q=edge.points[k];
      if(q.structure==='deck')continue;
      const a=q.x/step+half,b=q.z/step+half,u=Math.round(a),v=Math.round(b);
      for(let j=Math.max(0,v-19);j<=Math.min(side-1,v+19);j++){
        for(let i=Math.max(0,u-19);i<=Math.min(side-1,u+19);i++){
          const r=step*Math.sqrt((i-a)**2+(j-b)**2),idx=j*side+i;
          height[idx]=Math.max(height[idx],q.y-.58*r);
          ceiling[idx]=Math.min(ceiling[idx],q.y+.69*r);
        }
      }
    }
  }
  for(let i=0;i<height.length;i++)height[i]=Math.min(height[i],ceiling[i]);
  // Round the intersecting ridges without changing the road samples.
  const tmp=new Float32Array(height.length);
  for(let pass=0;pass<3;pass++){
    tmp.set(height);
    for(let j=1;j<side-1;j++)for(let i=1;i<side-1;i++){
      const k=j*side+i;
      height[k]=(4*tmp[k]+tmp[k-1]+tmp[k+1]+tmp[k-side]+tmp[k+side])/8;
    }
  }
  mountains.set(p,height);
  return height;
}
function mountainHeight(p,x,z,h){
  const r2=x*x+z*z;
  if(r2>=930**2)return h;
  const data=mountains.get(p)||mountainField(p);
  const a=x/step+half,b=z/step+half,i=Math.floor(a),j=Math.floor(b),k=i+j*side;
  const u=a-i,v=b-j,lo=data[k]*(1-u)+data[k+1]*u,hi=data[k+side]*(1-u)+data[k+side+1]*u;
  const shelf=Math.max(Math.abs(x)-114,Math.abs(z-12)-94,0);
  const ridges=5*Math.sin(x*.029+z*.015)+3.2*Math.sin(z*.058-x*.013)+2.1*Math.cos(x*.092+z*.085);
  const relief=lo+(hi-lo)*v+ridges*blend(8,75,shelf);
  const rock=p.y+(Math.min(relief,p.y-1)-p.y)*blend(0,20,shelf);
  return h+Math.max(0,rock-h)*(1-blend(755,930,Math.sqrt(r2)));
}

export function headlandHeight(p,x,z,h){
  if(p.headland==='meridian')return mountainHeight(p,x,z,h);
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
    const zone=q.edge==='main'?blend(512,618,q.s)*(1-blend(end-550,end-375,q.s)):
      blend(130,245,q.s)*(1-blend(2240,2480,q.s));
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
