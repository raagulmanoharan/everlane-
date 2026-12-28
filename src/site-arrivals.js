// Measured branches of the existing road, not additional county graph edges.
// Each section is [local atlas sample, inside, outside, rise] in metres from
// the existing pavement. A zero inside joins the actual road edge. On the
// island the inside moves away too, leaving the old verge and bank in place.
const designs=[
  {id:'greyhaven_field',road:'coast-feeder-68',side:1,stop:[622,625],finish:.65,
    sections:[
      [611,0,0,0],[612,0,2.45,0],[613,0,6,0],[614,.7,10,.23],
      [615,5.2,14.3,.73],[616,10,18.1,1.36],[617,14,21,2],
      [618,16.2,22.8,2.56],[619,17.6,24,3],[620,18.4,24.7,3.27],
      [621,18.9,26,3.45],[622,18.8,29,3.53],[623,18.5,29.1,3.48],
      [624,17.5,28.1,3.22],[625,15.4,24.7,2.73],[626,11.8,20.5,2.12],
      [627,6.8,15.6,1.42],[628,1.9,11,.68],[629,0,7,.16],[630,0,5.33,0]
    ]},
  {id:'sound',road:'peninsula-sound',side:0,stop:[28,33],gravel:true,
    sections:[
      [14,0,0,0],[15,0,1.7,0],[16,0,4.1,0],[17,0,6.8,0],
      [18,1.6,9.7,.07],[19,4.7,12.9,.22],[20,8.1,16.2,.39],
      [21,11.5,19.5,.54],[22,14.8,22.6,.63],[23,17.9,25.4,.66],
      [24,20.6,27.9,.59],[25,22.9,29.8,.43],[26,24.7,31.2,.21],
      [27,26,32.2,-.09],[28,26.9,34.7,-.44],[29,27.4,37.2,-.79],
      [30,27.6,37.6,-1.12],[31,27.7,37.5,-1.43],[32,27.6,36,-1.72],
      [33,27.2,33.6,-1.97],[34,26.6,32.8,-2.18],[35,25.9,32.2,-2.33],
      [36,24.9,31.4,-2.43],[37,23.6,30.3,-2.5],[38,22,28.9,-2.53],
      [39,20,27.1,-2.5],[40,17.7,25,-2.4],[41,15.1,22.5,-2.21],
      [42,12.1,19.6,-1.94],[43,8.8,16.4,-1.57],[44,5.6,13.2,-1.13],
      [45,2.4,10.4,-.68],[46,.3,8,-.28],[47,0,5.75,0],[48,0,3.4,0],
      [49,0,1.55,0],[50,0,0,0]
    ]},
  // Follow the uphill contour past a wooded spur. The climbing road
  // bends below the exposed mast, then turns back on a shallower shelf.
  {id:'high-pass',road:'regional-148/part-1-1',side:0,stop:[117,120],gravel:true,walk:119,
    sections:[
      [103,0,0,0],[104,0,2.6,0],[105,0,6,0],[106,2.3,9.35,.28],
      [107,6.4,14,.86],[108,11,18.8,1.65],[109,16.1,24,2.62],
      [110,20,27.2,3.57],[111,22,28.7,4.46],[112,22.8,29.5,5.39],
      [113,23.6,30.4,6.4],[114,25.7,33,7.52],[115,29.5,37.3,8.69],
      [116,34.3,42.2,9.84],[117,38.2,46.8,10.78],[118,41,49,11.33],
      [119,42.4,50.4,11.62],[120,42.3,50.3,11.65],[121,41.2,48.2,11.55],
      [122,39,46,11.35],[123,35.6,42.9,10.98],[124,32.3,39.45,10.53],
      [125,29.6,36.7,9.99],[126,28.1,34.9,9.36],[127,27.8,34.4,8.74],
      [128,28.3,35,8.1],[129,29.4,36.2,7.44],[130,30.2,36.85,6.83],
      [131,30.3,36.8,6.22],[132,29.65,36.4,5.58],[133,28.2,35,4.98],
      [134,25.4,32.4,4.32],[135,21.8,29,3.58],[136,17.4,25,2.8],
      [137,12.7,20.2,2.07],[138,8.4,15.7,1.4],[139,4.8,11.96,.83],
      [140,1.95,8.5,.35],[141,0,6.1,0],[142,0,3.5,0],[143,0,1.3,0],[144,0,0,0]
    ]},
  // Clear the parallel regional lane before climbing to a shelf above
  // Crescent Water. Leave two shallow mouths on the original road.
  {id:'crescent',road:'peninsula-crescent',side:0,stop:[40,43],gravel:true,walk:42,
    sections:[
      [20,0,0,0],[21,0,1.55,0],[22,0,3.5,0],[23,0,6,0],[24,1.4,7.9,.13],
      [25,3.8,10.7,.44],[26,6.7,13.9,.94],[27,10,17.15,1.56],
      [28,13.1,20.2,2.26],[29,15.3,22.1,2.99],[30,16.6,23,3.7],
      [31,16.9,23.15,4.38],[32,17.15,23.5,5.04],[33,17.9,24.5,5.7],
      [34,19.6,26.7,6.45],[35,22.25,29.45,7.23],[36,25.4,32.65,8.02],
      [37,28.8,36.15,8.84],[38,31.6,38.7,9.53],[39,33.4,40.48,10.09],
      [40,34.25,42,10.45],[41,34.82,42.9,10.62],[42,35,43.15,10.67],
      [43,34.8,42.6,10.6],[44,34.1,41.15,10.36],[45,32.5,39.3,10],
      [46,30.3,37.25,9.47],[47,27.5,34.54,8.83],[48,24.45,31.55,8.1],
      [49,21.1,28.27,7.35],[50,17.6,24.9,6.55],[51,14.3,21.37,5.76],
      [52,11.5,18.5,5.04],[53,9.24,15.89,4.32],[54,7.35,13.98,3.65],
      [55,5.95,12.5,2.98],[56,4.7,11.32,2.32],[57,3.4,9.9,1.68],
      [58,2,8.45,1.05],[59,.88,7.18,.48],[60,0,6,0],[61,0,3.5,0],
      [62,0,1.55,0],[63,0,0,0]
    ]},
  {id:'west-reach',road:'cross-4-5/part-1-2',side:1,stop:[152,153],finish:.44,
    sections:[[150,0,0,0],[151,0,2.7,0],[152,0,5.7,0],[153,0,6.1,0],
      [154,0,5.55,0],[155,0,2.9,0],[156,0,0,0]]}
];

const surveys=new WeakMap();
const empty={plans:[],byRoad:new Map(),grid:new Map()};
const clamp=t=>Math.min(1,Math.max(0,t));
const key=(x,z)=>Math.floor(x/32)*65536+Math.floor(z/32);
const mix=(a,b,t)=>a+(b-a)*t;
function survey(atlas){
  let result=surveys.get(atlas);
  if(result)return result;
  if(!atlas?.manifest?.peninsula||!atlas.points||!atlas.roads?.get)return empty;
  const plans=[],byRoad=new Map(),grid=new Map();
  for(const design of designs){
    const {id,road,stop,side,sections}=design,r=atlas.roads.get(road);
    if(!r||r.count<=sections.at(-1)[0])continue;
    const p=atlas.points,sign=side===0?1:-1,half=r.width/2;
    const stations=sections.map(([index,inner,outer,rise])=>{
      const a=8*(r.start+index),s=p[a+3],y=p[a+1]+.055;
      const nx=sign*p[a+5],nz=-sign*p[a+4];
      // The uphill lane rejoins the two existing tapered parking panels.
      // Leave their divider paint, crossfall and road seam untouched.
      let apron=0;
      if(id==='greyhaven_field'&&index>628){
        const end=8*(r.start+630)+3;
        apron=5.33*clamp((s-p[end-16])/(p[end]-p[end-16]));
        inner=Math.max(inner,apron);
      }
      const at=(d,h)=>[p[a]+(half+d)*nx,y+h,p[a+2]+(half+d)*nz];
      const low=inner===apron?apron*.01:rise;
      const high=outer===apron?low:rise+.01*(outer-inner);
      const left=at(inner,low),right=at(outer,high);
      const [x,sy,z]=at((inner+outer)/2,(low+high)/2);
      return {index,s,x,y:sy,z,inner,outer,left,right,nx,nz,apron,
        edge:at(0,0),walk:index===design.walk,stop:index>=stop[0]&&index<=stop[1]};
    });
    const plan={id,road,side,stations,start:stations[0].index,panels:[],gravel:!!design.gravel};
    plan.path={id:'arrival:'+id,kind:'approach',width:6,start:0,count:stations.length,
      receiving:road,entrance:stations[0].s,exit:stations.at(-1).s,
      surface:plan.gravel?'gravel':'asphalt',length:0,connections:[]};
    // A level outcrop carries the hut. Register the bench with the
    // stations instead of introducing a second world height function.
    const gate=stations.find(q=>q.walk);
    const bench=gate&&{x:gate.right[0],z:gate.right[2],y:gate.right[1]-.16,nx:gate.nx,nz:gate.nz};
    stations[0].arc=0;
    plans.push(plan);byRoad.set(road,plan);
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i],dx=b.x-a.x,dz=b.z-a.z;
      const len=Math.hypot(dx,dz);
      b.arc=a.arc+len;
      plan.path.length=b.arc;
      const points=[a.left,a.right,b.left,b.right];
      const width=(a.outer-a.inner+b.outer-b.inner)/2;
      const panel={id,side,bench,road:r,a,b,dx,dz,tx:dx/len,tz:dz/len,len,width,points,
        center:{x:(a.x+b.x)/2,z:(a.z+b.z)/2},
        mouth:a.inner===a.apron&&b.inner===b.apron,
        centers:[[a.x,a.y,a.z],[b.x,b.y,b.z]],gravel:plan.gravel,
        finish:[[design.finish,1],[design.finish,1]]};
      panel.face=a.outer===a.inner?[a.left,b.left,b.right]:
        b.outer===b.inner?[a.left,a.right,b.left]:points;
      plan.panels.push(panel);
      // Only the bins touched by a lane and its soil feather are queried.
      const reach=(id==='greyhaven_field'||bench?26:12)+Math.max(a.outer-a.inner,b.outer-b.inner)/2;
      const lo=Math.floor((Math.min(a.x,b.x)-reach)/32),hi=Math.floor((Math.max(a.x,b.x)+reach)/32);
      for(let x=lo;x<=hi;x++)for(let z=Math.floor((Math.min(a.z,b.z)-reach)/32);z<=Math.floor((Math.max(a.z,b.z)+reach)/32);z++){
        const k=x*65536+z;
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(panel);
      }
    }
  }
  result={plans,byRoad,grid};surveys.set(atlas,result);return result;
}
export const arrivalPlans=world=>survey(world.county).plans;
export const hasArrival=(world,id)=>arrivalPlans(world).some(p=>p.id===id);
export const arrivalPanels=(atlas,x,z)=>survey(atlas).grid.get(key(x,z));

// Keep the original sampled atlas addresses for signs and starts. A
// deliberate pin in these three places should end in the visitor lane.
// The tunnel and the original cinema parking bay remain valid arrivals.
export function visitorStops(world,places){
  const drives=arrivalPlans(world);
  return places.map(place=>{
    const lane=drives.find(p=>p.id===place.id);
    if(!lane||lane.id==='west-reach'||lane.id==='greyhaven_field')return place;
    const area=lane.stations.filter(q=>q.stop),{x,y,z}=area[Math.floor(area.length/2)];
    return {...place,x,y,z};
  });
}

// Ink and routing meet the road centre at both tapered ends. The surface
// mesh itself ends at the shared pavement seam.
export function arrivalPaths(world){
  const data=survey(world.county);
  return data.paths??=data.plans.map(({path:r,stations})=>{
    const points=new Float64Array(stations.length*8);
    const bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(const [i,{x,y,z,arc}] of stations.entries()){
      points.set([x,y,z,arc],i*8);
      bounds[0]=Math.min(x,bounds[0]);bounds[1]=Math.min(z,bounds[1]);
      bounds[2]=Math.max(x,bounds[2]);bounds[3]=Math.max(z,bounds[3]);
    }
    const {points:p,roads}=world.county,road=roads.get(r.receiving);
    for(const i of [0,r.count-1]){
      const k=8*(road.start+stations[i].index);
      points.set([p[k],p[k+1],p[k+2]],i*8);
      bounds[0]=Math.min(p[k],bounds[0]);bounds[1]=Math.min(p[k+2],bounds[1]);
      bounds[2]=Math.max(p[k],bounds[2]);bounds[3]=Math.max(p[k+2],bounds[3]);
    }
    return {r,points,bounds};
  });
}

function cross(a,b,x,z){return (b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);}
function height(a,b,c,x,z){
  const det=cross(a,b,c[0],c[2]);
  if(Math.abs(det)<1e-8)return;
  const u=cross(b,c,x,z)/det,v=cross(c,a,x,z)/det,w=1-u-v;
  if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6)return a[1]*u+b[1]*v+c[1]*w;
}

// The exact diagonal used by both the renderer and the tyre mesh.
export function arrivalSurface(world,x,z){
  const list=arrivalPanels(world.county,x,z);
  if(!list)return null;
  for(const p of list){
    const [a,b,c,d]=p.points;
    const surfaceY=height(a,b,c,x,z)??height(c,b,d,x,z);
    if(surfaceY===undefined)continue;
    const t=clamp(((x-p.a.x)*p.tx+(z-p.a.z)*p.tz)/p.len);
    const lateral=(x-p.a.x)*p.tz-(z-p.a.z)*p.tx;
    const scale=Math.abs(p.tx*mix(p.a.nz,p.b.nz,t)-p.tz*mix(p.a.nx,p.b.nx,t));
    const width=scale*mix(p.a.outer-p.a.inner,p.b.outer-p.b.inner,t);
    return {id:p.road.id,edge:p.road.id,road:p.road,arrivalId:p.id,
      stop:t<.5?p.a.stop:p.b.stop,surfaceY,surface:p.gravel?'gravel':'asphalt',
      structure:'ground',worldX:x,worldZ:z,y:surfaceY-.055,width,
      s:mix(p.a.s,p.b.s,t),arc:p.a.arc+t*p.len,distance:Math.abs(lateral),lateral,tx:p.tx,tz:p.tz};
  }
  return null;
}

// Closest section of the short road, in metres. Use the normal to the
// *branch* for verge exclusion so an angled mouth does not lose a corner.
export function arrivalGap(list,x,z,bed){
  let best=Infinity;
  for(const p of list){
    const {a,b,tx,tz,len}=p;
    const t=clamp(((x-a.x)*tx+(z-a.z)*tz)/len);
    const u=x-a.x-t*p.dx,v=z-a.z-t*p.dz;
    const width=mix(a.outer-a.inner,b.outer-b.inner,t);
    const nx=mix(a.nx,b.nx,t),nz=mix(a.nz,b.nz,t);
    const gap=Math.hypot(u,v)-.5*width*Math.abs(tx*nz-tz*nx);
    if(gap>=best)continue;
    best=gap;
    if(bed){
      bed.bench=p.bench;
      bed.cut=p.id==='greyhaven_field'&&u*nx+v*nz>0;
      bed.sound=p.id==='sound';
      // Continue the pavement plane to the lattice just beyond each edge.
      const along=((x-a.x)*nz-(z-a.z)*nx)/(p.dx*nz-p.dz*nx);
      bed.y=mix(a.y,b.y,Math.min(1.7,Math.max(-.7,along)))+.01*(u*nx+v*nz);
    }
  }
  return best;
}
export function arrivalGrade(atlas,x,z,base){
  const list=arrivalPanels(atlas,x,z);
  if(!list)return base;
  const bed={};
  const gap=arrivalGap(list,x,z,bed);
  // The screen approach crosses a rising bank. Lay back the cut
  // across the higher ground and leave the inside of the fork intact.
  const extent=bed.bench?19:bed.cut&&base>bed.y?23:10;
  if(gap>=extent&&!bed.bench)return base;
  // A four-metre grid triangle has a diagonal of 5.66 m. Keep the bank
  // clear across that whole footprint, feathering only outside it.
  const t=clamp((gap-5.8)/(extent-5.8)),target=bed.y-.16;
  // A raised branch cannot fill the adjacent carriageway. In a cut,
  // lower the old ground where necessary but never raise a road bed.
  const q=target>base?atlas.nearest(x,z,{radius:15}):null;
  const reserve=q?.edge==='coast-feeder-68'&&q.s>5041?10:5.8;
  const keep=q&&q.distance<=q.width/2+reserve;
  const graded=keep?base:Math.min(target,Math.max(target-.23,base));
  const roadbed=mix(graded,base,t*t*(3-2*t));
  // The Narrows spur rejoins from below. Its cut extends across the
  // island and would otherwise excavate the through lane by almost 1 m.
  // Blend the two beds over one terrain cell, preserving the ground
  // under the asphalt and the full cut at the gravel edge.
  if(bed.sound&&target<base&&gap>0){
    const main=atlas.nearest(x,z,{radius:9});
    if(main?.edge==='peninsula-sound'){
      const across=clamp((main.width/2+4-main.distance)/4),clearance=clamp(gap/4);
      return mix(roadbed,base,across*across*(3-2*across)*clearance*clearance*(3-2*clearance));
    }
  }
  if(!bed.bench)return roadbed;
  const b=bed.bench,dx=x-b.x,dz=z-b.z;
  const across=b.nx*dx+b.nz*dz,along=b.nx*dz-b.nz*dx;
  const rim=clamp(Math.max((Math.abs(along)-7)/7,(across-13)/9,(1.5-across)/3));
  // The lower corner of the landing must still drain away from
  // the road. Never fill over an adjacent pavement triangle.
  const shelf=gap<5.8?Math.min(b.y,bed.y-.16):b.y;
  return mix(shelf,roadbed,rim*rim*(3-2*rim));
}

export function withArrival(world,cell){
  const plan=survey(world.county).byRoad.get(cell.edge);
  const p=plan?.panels[cell.index-plan.start];
  if(!p||cell.structure!=='ground')return cell;
  const result={...cell,arrival:p};
  // Move the continuous outer rail round both mouths. The old verge
  // survives between them as an island, never across the entry or exit.
  const side=p.side;
  if(cell.rails[side]){
    result.railPoints=(cell.railPoints??cell.points).slice();
    result.railPoints[side]=p.a.right;
    result.railPoints[side+2]=p.b.right;
  }
  return result;
}

// Remnants of three long parallel bays. Place the paint on the exact
// triangulated crossfall so it stays attached over the crest.
export function viewingLines(p){
  if(p.id!=='greyhaven_field'||!p.a.stop||!p.b.stop)return [];
  const at=(t,d)=>{
    const x=mix(p.a.right[0]-p.a.nx*d,p.b.right[0]-p.b.nx*d,t);
    const z=mix(p.a.right[2]-p.a.nz*d,p.b.right[2]-p.b.nz*d,t);
    const [a,b,c,f]=p.points;
    const y=height(a,b,c,x,z)??height(c,b,f,x,z);
    return [x,y+.024,z];
  };
  const line=(t,v,d,e)=>[at(t,d),at(t,e),at(v,d),at(v,e)];
  const paint=[line(0,.018,.42,2.92),line(.01,.46,2.78,2.92),line(.54,.99,2.78,2.92)];
  if(p.b.index===625)paint.push(line(.982,1,.42,2.92));
  return paint;
}

// Two low timber edges around the ground retained between the roads. Stop
// before the first joint of each flare. The other edge keeps the county's
// original steel guard or masonry wall and the existing headlamp material.
export function islandEdges(p){
  const {a,b}=p;
  if(Math.min(a.inner-a.apron,b.inner-b.apron)<1.25)return [];
  // Keep the full post and the 115 mm return face on the ground between
  // the two pavements. Shared stations carry the same offset on both cells.
  const inset=(q,p,d)=>[p[0]+q.nx*d,p[1],p[2]+q.nz*d];
  const ends=[[inset(a,a.edge,.25),inset(b,b.edge,.25)]];
  if(Math.min(a.inner-a.apron,b.inner-b.apron)>3.8)
    ends.push([inset(a,a.left,-.25),inset(b,b.left,-.25)]);
  return ends;
}

export function timberFace([a,b]){
  const at=(q,h)=>[q[0],q[1]+h,q[2]];
  return [at(a,.42),at(a,.78),at(b,.42),at(b,.78)];
}
