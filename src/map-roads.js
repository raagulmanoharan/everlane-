import {worldRoadPoint} from './destination-road-network.js';

// The county release contains through roads. The site engineer can replace
// the approach AFTER the release is read (e.g. Meridian's three hairpins).
// Keep rendering and navigation on those exact post-engineering stations.
export function mapRoads(atlas,sites=[],approachesOnly=false){
  const paths=[];
  function add(r,points){
    const bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(let i=r.start*8,end=i+r.count*8;i<end;i+=8){
      const x=points[i],z=points[i+2];
      bounds[0]=Math.min(x,bounds[0]);bounds[1]=Math.min(z,bounds[1]);
      bounds[2]=Math.max(x,bounds[2]);bounds[3]=Math.max(z,bounds[3]);
    }
    paths.push({r,bounds,points});
  }
  if(!approachesOnly)for(const r of atlas.manifest.roads)add(r,atlas.points);
  for(const site of sites)for(const edge of site.journey.edges){
    const points=new Float64Array(edge.points.length*8);
    for(const [i,v] of edge.points.entries()){
      const w=worldRoadPoint(site,v.x,v.z);
      points.set([w.x,v.y,w.z,v.s],i*8);
    }
    // The measured approach ends at the shoulder. Link it to the same
    // surveyed centreline as the planner so no white gaps open on zoom.
    let join;
    if(!approachesOnly&&(edge.id==='main'||edge.id==='exit')){
      const k=edge.id==='main'?0:points.length-8;
      const x=points[k],y=points[k+1],z=points[k+2];
      const road=atlas.roads.get(site.receivingRoad?.id);
      if(road)join=projection({points:atlas.points,start:road.start*8,end:(road.start+road.count-1)*8},x,y,z);
      else if(!site.receivingRoad&&atlas.trunkAt){
        const p=new Float64Array(9*8);
        for(let i=0;i<9;i++){
          const station=Math.round(z/4)*4+(i-4)*4,t=atlas.trunkAt(station);
          p.set([t.x,t.y,station],i*8);
        }
        join=projection({points:p,start:0,end:p.length-8},x,y,z);
      }
    }
    add({id:site.id+'/'+edge.id,parent:site.id,name:site.name,kind:'approach',
      surface:edge.surface,join:join?.d<=12?join:null,
      width:edge.width,count:edge.points.length,start:0,edge,site},points);
  }
  return paths;
}

function projection(section,x,y,z){
  const p=section.points;
  let hit;
  for(let i=section.start;i<section.end;i+=8){
    const dx=p[i+8]-p[i],dz=p[i+10]-p[i+2];
    const t=Math.max(0,Math.min(1,((x-p[i])*dx+(z-p[i+2])*dz)/(dx*dx+dz*dz||1)));
    const px=p[i]+dx*t,pz=p[i+2]+dz*t,py=p[i+1]+(p[i+9]-p[i+1])*t;
    const d=Math.hypot(px-x,pz-z,py-y);
    if(!hit||d<hit.d)hit={d,x:px,y:py,z:pz,s:p[i+3]+(p[i+11]-p[i+3])*t};
  }
  return hit;
}

// Split only the few affected sections. Each routing leg uses its own
// zero-based distances, while the original atlas remains immutable.
function slice(section,a,b){
  const {points:p,start,end}=section,run=[];
  function append(station,i){
    const t=(station-p[i+3])/(p[i+11]-p[i+3]||1);
    run.push(p[i]+t*(p[i+8]-p[i]),p[i+1]+t*(p[i+9]-p[i+1]),p[i+2]+t*(p[i+10]-p[i+2]),station-a.s,0,0,0,0);
  }
  let i=start;
  while(i+8<end&&p[i+11]<=a.s)i+=8;
  append(a.s,i);
  while(i+8<end&&p[i+11]<b.s){
    i+=8;
    run.push(p[i],p[i+1],p[i+2],p[i+3]-a.s,0,0,0,0);
  }
  append(b.s,i);
  return {...section,points:new Float64Array(run),start:0,end:run.length-8,
    offset:a.s,length:b.s-a.s,from:a.node,to:b.node};
}

export function attachApproaches(sections,paths,arrivals=[]){
  const added=[],cuts=new Map();
  for(const {r,points,bounds} of paths){
    if(!r.site)continue;
    const {site,edge}=r;
    const path={id:r.id,name:r.name,parent:r.parent,approach:true,bounds,
      points,start:0,end:points.length-8,length:edge.length};
    const junctions=edge.connections;
    for(let i=1;i<junctions.length;i++){
      if(junctions[i].s-junctions[i-1].s>.001)added.push(slice(path,junctions[i-1],junctions[i]));
    }
    // Only the two signed portals meet the through road. A flyover,
    // overlapping switchbacks and an underpass must never create shortcuts.
    if(edge.id!=='main'&&edge.id!=='exit')continue;
    const start=edge.id==='main',k=start?0:path.end,road=site.receivingRoad?.id||'trunk';
    let hit,owner;
    for(const s of sections)if(s.id===road){
      const q=projection(s,points[k],points[k+1],points[k+2]);
      if(q&&(!hit||q.d<hit.d)){hit=q;owner=s;}
    }
    if(!hit||hit.d>12)continue;
    const node=site.id+'/junction/'+edge.id;
    const cut={s:hit.s,node};
    if(hit.s<.01)cut.node=owner.from;
    else if(owner.length-hit.s<.01)cut.node=owner.to;
    else{
      if(!cuts.has(owner))cuts.set(owner,[]);
      cuts.get(owner).push(cut);
    }
    // The approach starts at the shoulder, several metres off the centreline.
    const length=Math.hypot(hit.x-points[k],hit.z-points[k+2]);
    if(length<.001){
      const endpoint=start?edge.from:edge.to;
      for(const a of added){
        if(a.from===endpoint)a.from=cut.node;
        if(a.to===endpoint)a.to=cut.node;
      }
    }else{
      const link=new Float64Array(16);
      link.set([hit.x,hit.y,hit.z,0]);link.set([points[k],points[k+1],points[k+2],length],8);
      added.push({id:node,name:r.name,parent:r.parent,turn:true,approach:true,
        from:cut.node,to:start?edge.from:edge.to,points:link,start:0,end:8,length});
    }
  }
  // Two surveyed station cuts per access lane. Both must be present.
  // Nothing is inferred from overlapping X/Z footprints.
  for(const {r,points,bounds} of arrivals){
    const owner=sections.find(s=>s.id===r.receiving);
    if(!owner||r.entrance<=0||r.exit>=owner.length)continue;
    const from=r.id+'/in',to=r.id+'/out';
    if(!cuts.has(owner))cuts.set(owner,[]);
    cuts.get(owner).push({s:r.entrance,node:from},{s:r.exit,node:to});
    added.push({id:r.id,parent:r.id,approach:true,visitor:true,name:'Access road',
      bounds,points,start:0,end:points.length-8,length:r.length,from,to});
  }
  if(!added.length)return sections;
  const joined=[];
  for(const section of sections){
    if(!cuts.has(section)){joined.push(section);continue;}
    const refs=[{s:0,node:section.from},...cuts.get(section).sort((a,b)=>a.s-b.s),
      {s:section.length,node:section.to}];
    for(let i=1;i<refs.length;i++)joined.push(slice(section,refs[i-1],refs[i]));
  }
  return joined.concat(added);
}
