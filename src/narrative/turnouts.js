// Survey v1, in the same station chart as county-atlas and West Reach.
// Each entry reserves one left verge for one direction. No atlas mutation.
export const RESERVOIR_ROAD='detour-4-1/part-4-1';
export const HOUSE_INDEX=164;
const coast=part=>'greywater-coast/part-'+part;
const camera=['photographer','hitchhiker'];
// Headland Approach is over 6 km long before either coastal turn. Use
// fixed stations so already streamed scenery, collision and later visits
// agree. Offset the opposite verges for a driver turning back inland.
const headland=(direction,indices)=>indices.map(i=>
  ['headland-'+i,'coast-feeder-88',i,direction,['photographer']]);
const addresses=[
  ...headland(-1,[747,720,691,656,627,601,570,540,510,480,449,415,382,353,324,292,258,224,190,156,122,88,54]),
  ...headland(1,[895,865,835,800,772,734,706,677,642,612,585]),
  // The two exits of the headland approach, then other bays on the coast.
  ['greywater',coast('88-2'),36,1,camera],
  ['soundings',coast('87-1'),17,-1,camera],
  // First safe bays after the sea memory's quiet interval. A driver
  // choosing either fork can stay on the coast at ordinary road speeds.
  ['black-rock',coast('93-1'),54,1,['photographer']],
  ['north-inlet',coast('96-1'),55,1,['photographer']],
  ['tideline',coast('82-1'),44,-1,['photographer']],
  ['ebb',coast('79-1'),46,-1,['photographer']],
  ['west-point',coast('99-1'),35,1,camera],
  ['afterglow',coast('77-1'),38,-1,camera],
  ['upper-reach',coast('111-1'),52,1,camera],
  ['gannet',coast('116-1'),33,1,camera],
  ['stone-cut',coast('104-1'),41,-1,camera],
  ['long-shore',coast('67-1'),28,1,camera],
  ['south-bluff',coast('53-1'),51,1,camera],
  ['salt-marsh',coast('60-1'),39,-1,camera],
  ['cairn',coast('6-1'),34,1,camera],
  ['narrows','peninsula-sound',215,1,camera],
  ['sound-return','peninsula-sound',805,-1,camera],
  ['lantern','belt--24-5',370,1,camera],
  ['morrow','regional-149',97,1,camera],
  ['stillwater',RESERVOIR_ROAD,74,1,['fisherman']],
  ['court','belt-8-5/part-2-2',245,1,['teacher']],
  ['hollow','regional-92',106,1,['reluctant']],
  ['old-growth','regional-92',80,-1,['reluctant']],
  ['downs','regional-149/part-0-2',160,-1,['hitchhiker']],
  ['pine','belt-8-3',530,1,['hitchhiker']],
  ['east-return','coast-feeder-88',550,1,['hitchhiker']],
];

export function roadStation(county,road,index,direction=1,left=0){
  const r=county.roads.get(road),p=county.points;
  if(!r||index<1||index>=r.count-1)return null;
  const a=8*(r.start+index),tx=direction*p[a+4],tz=direction*p[a+5];
  return {x:p[a]+tz*left,z:p[a+2]-tx*left,y:p[a+1]+.055,
    yaw:Math.atan2(-tx,-tz),s:p[a+3]};
}

export function cottageAddress(county){
  const p=roadStation(county,RESERVOIR_ROAD,HOUSE_INDEX,1,13);
  // Above the drop to the water, turned slightly towards the bend.
  return p&&{...p,yaw:p.yaw+Math.PI/2-.17};
}

function makeAddress(world,[id,road,index,direction,roles]){
  const county=world.county,r=county.roads.get(road);
  if(!r||index<6||index>=r.count-6)return;
  const edge=r.width*.5;
  function point(left){
    const q=roadStation(county,road,index,direction,edge+left);
    q.y=world.groundHeightAt(q.x,q.z);
    return q;
  }
  const station=roadStation(county,road,index,direction,edge+3.52);
  const mud=roadStation(county,road,index,direction,edge+3.54);
  let site;
  return {id,road,index,direction,parent:r.parent??r.id,roles,
    x:station.x,z:station.z,s:station.s,heading:station.yaw,mud,
    // Terrain sampling is lazy. No all-island grading work on launch.
    pose(){
      return site??={id,road,index,direction,roles,heading:station.yaw,
        ...point(3.52),retreat:point(4.10),stop:point(.46)};
    }};
}

// Scanning the opening road for the next bay only needs its horizontal
// position. Defer the three height queries until someone uses the verge.
function siteAt(entry){
  const {id,road,index,direction,heading,x,z,roles,s}=entry;
  return {id,road,index,direction,heading,x,z,roles,s,yaw:heading,
    get y(){return entry.pose().y;},get stop(){return entry.pose().stop;},
    get retreat(){return entry.pose().retreat;}};
}

// If the closest verge is already inside braking distance, the next
// survey can reach the edge of the 512 m bin. Stay inside the actor's
// 525 m retirement distance even during the handoff.
const radius=430, nextRadius=510;
const key=(x,z)=>Math.floor(x/512)*512+Math.floor(z/512);
export const brakingDistance=speed=>Math.max(118,3*speed+speed*speed/9);

// A paved parking strip needs space for both wheel tracks. Match each
// taper to the actual station ends so the masonry joins the gate without
// a gap. This isn't a passenger stop and can be present in Free Roam.
// A shallow fall back to the gutter at the edge of the existing road
// keeps the outer track above even the coarse triangles of the hillside.
// Extend 8 cm into the 5.25 m masonry foot to seal the cut at the bank.
const viewingWidth=5.33,crossfall=.01;
function viewingBay(county,centre){
  const {road,index}=centre;
  const station=offset=>county.points[8*(county.roads.get(road).start+index+offset)+3];
  const a=station(-3),b=station(-1),c=station(1),d=station(3);
  return {...centre,direction:-1,parking:true,
    weight:s=>Math.max(0,Math.min(1,(s-a)/(b-a),(d-s)/(d-c)))};
}

// Flare the existing protection on the graded shelf. Its far edge is
// 5.25 m out, still within the 6.01 m support margin. Outer panels share
// unmodified endpoints with the county. No new gaps or shortened beams.
function flare(world,cell,entry){
  if(cell.structure!=='ground'||cell.junctionApproach||cell.junctionArm||
    cell.crossing||cell.pavementCuts||cell.markingPoints||cell.accessTransition)return cell;
  const side=entry.direction===1?0:1;
  if(!cell.edgePaint[side])return cell;
  const width=entry.weight??(s=>Math.min(1,Math.max(0,(31-Math.abs(s-entry.s))/19)));
  const weights=[width(cell.fromS),width(cell.toS)];
  if(!weights[0]&&!weights[1])return cell;
  const turnout={side,weights,parking:!!entry.parking,mud:entry.index===cell.index?entry.mud:null};
  // A bare edge of the raised county road can snag the outboard tyre
  // on a shallow re-entry. Join the graded verge with a tapered apron.
  // Exact common asphalt endpoints, same triangles for Jolt and drawing.
  const edge=[cell.points[side],cell.points[side+2]];
  const outer=edge.map((a,i)=>{
    const b=cell.centers[i],w=weights[i],f=w*(entry.parking?viewingWidth:2.68)*2/cell.width;
    const x=a[0]+(a[0]-b[0])*f,z=a[2]+(a[2]-b[2])*f;
    if(entry.parking)return [x,a[1]+crossfall*viewingWidth*w,z];
    return [x,a[1]+(world.groundHeightAt(x,z)+.018-a[1])*w,z];
  });
  turnout.apron=!weights[0]?[edge[0],edge[1],outer[1]]:
    !weights[1]?[edge[0],outer[0],edge[1]]:[edge[0],outer[0],edge[1],outer[1]];
  turnout.centers=cell.centers;
  turnout.finish=weights.map(w=>[.48+.29*w,1]);
  const pavement=[...(cell.pavement??[cell.points]),turnout.apron];
  if(!cell.rails[side])return {...cell,turnout,pavement};
  const railPoints=cell.points.slice();
  for(let i=0;i<2;i++){
    const w=weights[i];
    if(!w)continue;
    const j=side+2*i,a=railPoints[j],b=cell.centers[i];
    const f=w*5.25*2/cell.width,x=a[0]+(a[0]-b[0])*f,z=a[2]+(a[2]-b[2])*f;
    const y=a[1]+(world.groundHeightAt(x,z)+.045-a[1])*w;
    railPoints[j]=[x,y,z];
  }
  return {...cell,turnout,railPoints,pavement};
}

// Tile-local planting clearance. Follow the same station curve and
// setbacks as the guardrail rather than mowing a rectangle across a bend.
function vergeSegments(county,entry){
  const {road,index,direction}=entry,edge=county.roads.get(road).width*.5;
  const segments=[];
  let a;
  for(let i=index-6;i<=index+6;i++){
    const b=roadStation(county,road,i,direction,edge);
    if(!b)continue;
    const d=Math.abs(b.s-entry.s);
    b.width=entry.weight?entry.weight(b.s)*(viewingWidth+.32):Math.max(0,Math.min(1,(31-d)/19))*4.83;
    if(a&&(a.width||b.width)){
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      segments.push({x:a.x,z:a.z,w:a.width,delta:b.width-a.width,
        len,c:dx/len,s:dz/len,side:direction});
    }
    a=b;
  }
  return segments;
}

// Two pull-offs farther along the Greyhaven approach let a quicker driver
// reach a surveyed shoulder after the earlier bays have passed. These
// aprons and their matching rail / collision flares belong to V6 only.
const storyAddresses=[
  ['greyhaven-bluff',coast('74-1'),33,-1,['photographer']],
  ['harbour-outlook',coast('70-1'),21,-1,['photographer']],
  ['upland-cut','belt--24-3/part-9-2',205,1,['stranger']],
  ['pine-shoulder','belt--24-3/part-11-2',34,1,['stranger']],
  ['high-brow','belt--24-3/part-15-2',34,1,['stranger']],
  ['ridge-wood','belt--24-4/part-2-2',34,1,['stranger']],
  ['last-cut','belt--24-4/part-7-2',90,1,['stranger']],
];
// These earlier shoulders are inside Greyhaven parcels. The arterial
// itself is marked non-urban, so road.urban cannot exclude these lots.
const storyBays=addresses.filter(([id,,,,roles])=>
  roles.includes('photographer')&&!['tideline','ebb','long-shore'].includes(id)).concat(storyAddresses);

export function createTurnouts(world,enabled,v6=false,shelter=null,parking=null){
  const sites=new Map(),byRoad=new Map(),near=new Map();
  const field=parking&&viewingBay(world.county,parking);
  if(field)byRoad.set(field.road,[field]);
  // Story Mode may warm the next actor before the normal 430 m offer.
  const span=v6?2:1;
  if(enabled)for(const address of (v6?storyBays:addresses)){
    const entry=makeAddress(world,address);
    if(!entry)continue;
    sites.set(entry.id,siteAt(entry));
    if(!byRoad.has(entry.road))byRoad.set(entry.road,[]);
    byRoad.get(entry.road).push(entry);
    // Pre-expand the neighbouring 512 m bins. One lookup at survey time.
    for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++){
      const k=key(entry.x+i*512,entry.z+j*512);
      if(!near.has(k))near.set(k,[]);
      near.get(k).push(entry);
    }
  }
  // The recruitment stop shares the verge clearance pass. Cover the
  // short concrete pad and the seat, keeping the surrounding banks wild.
  const stop=shelter&&{
    x:shelter.x+.58*Math.sin(shelter.yaw),z:shelter.z+.58*Math.cos(shelter.yaw)
  };
  const stopGap=(u,v)=>Math.hypot(u-stop.x,v-stop.z)-2.2;
  const bays={
    // Match the sloped apron above. The outer wheel track lies beyond
    // the ordinary shoulder limit. Only the paved pocket is driveable.
    parkingSurface:field?(x,z)=>{
      if(Math.abs(x-field.x)>30||Math.abs(z-field.z)>30)return null;
      const q=world.county.nearest(x,z,{radius:10});
      if(q?.edge!==field.road)return null;
      const out=-q.lateral-q.width/2,width=field.weight(q.s)*viewingWidth;
      if(out<=0||out>width)return null;
      return {...q,surfaceY:q.surfaceY+out*crossfall,width,distance:Math.abs(out-width/2)};
    }:null,
    growthClearance(x,z){
      const list=near.get(key(x,z));
      const pad=stop&&Math.abs(stop.x-x)<42&&Math.abs(stop.z-z)<42?stopGap:null;
      const viewing=field&&Math.abs(x-field.x)<80&&Math.abs(z-field.z)<80;
      const passage=viewing&&world.storyField;
      if(!list&&!viewing)return pad;
      const segments=[];
      if(viewing)segments.push(...(field.segments??=vergeSegments(world.county,field)));
      for(const entry of list??[]){
        if(Math.abs(x-entry.x)>80||Math.abs(z-entry.z)>80)continue;
        entry.segments??=vergeSegments(world.county,entry);
        segments.push(...entry.segments);
      }
      if(!segments.length&&!passage)return pad;
      return (u,v)=>{
        let gap=pad?pad(u,v):Infinity;
        if(passage)gap=Math.min(gap,passage.clearance(u,v));
        for(const p of segments){
          const dx=u-p.x,dz=v-p.z,s=dx*p.c+dz*p.s;
          if(s< -4||s>p.len+4)continue;
          const side=(dx*p.s-dz*p.c)*p.side;
          if(side< -1)continue;
          const width=p.w+p.delta*Math.min(1,Math.max(0,s/p.len));
          gap=Math.min(gap,Math.max(-s,s-p.len,side-width));
        }
        return gap;
      };
    },
    adapt(cell){
      const entries=byRoad.get(cell.edge);
      if(entries)for(const entry of entries){
        if(cell.toS>entry.s-31&&cell.fromS<entry.s+31)return flare(world,cell,entry);
      }
      return cell;
    },
    candidate(position,road,direction,heading,minimum=0,warming=false){
      const nearby=near.get(key(position.x,position.z));
      if(!nearby||!road)return null;
      let result=null,closest=Infinity,forward;
      for(const entry of nearby){
        if(direction!==entry.direction||entry.parent!==(road.parent??road.id))continue;
        const dx=entry.x-position.x,dz=entry.z-position.z;
        const distance=Math.hypot(dx,dz),ahead=-Math.sin(heading)*dx-Math.cos(heading)*dz;
        if(warming&&!entry.roles.includes('photographer')&&!entry.roles.includes('stranger'))continue;
        if(minimum&&(distance<minimum||!entry.roles.includes('photographer')))continue;
        if(distance>(warming?930:minimum?nextRadius:radius)||ahead< -12||distance>24&&ahead<distance*.62||
          Math.cos(entry.heading-heading)<.55||distance>=closest)continue;
        result=entry;closest=distance;forward=ahead;
      }
      if(warming)return result?.roles[0]??null;
      return result&&Object.assign(siteAt(result),{distance:closest,ahead:forward});
    },
  };
  if(enabled||stop||field)world.narrativeBays=bays;
  return {sites,entry:id=>sites.get(id),candidate:bays.candidate,
    dispose(){if(world.narrativeBays===bays)delete world.narrativeBays;}};
}
