// County roads meet in tangential Ys. Read the two diverging carriageways
// near the split, since both routes can loop back across the approach bearing.
export function peninsulaSigns(atlas,adjacency,result){
  const junctions=new Set(),p=atlas.points;
  function sample(r,s){
    let lo=r.start,hi=r.start+r.count-1;
    while(lo<hi){
      const i=(lo+hi)>>1;
      if(p[i*8+3]<s)lo=i+1;
      else hi=i;
    }
    const k=lo*8;
    return {x:p[k],z:p[k+2],tx:p[k+4],tz:p[k+5]};
  }
  function fromNode(r,node,distance){
    return sample(r,r.connections[0].node===node?distance:r.length-distance);
  }
  function board(r,q,direction,id,title,subtitle,arrow=''){
    const tx=q.tx*direction,tz=q.tz*direction,offset=r.width*.5+2.35;
    result.push({id:'peninsula:'+id,road:r.id,oneSided:true,
      x:q.x+tz*offset,z:q.z-tx*offset,routeZ:q.z,heading:Math.atan2(-tx,-tz),
      title,subtitle,arrow});
  }
  for(const link of atlas.manifest.peninsula?.links||[]){
    const road=atlas.roads.get(link.id),coast=road.id==='peninsula-sound';
    for(const [i,{node}] of road.connections.entries()){
      junctions.add(node);
      const bypass=atlas.roads.get(i?link.exit:link.entry);
      const leg=adjacency.get(node).find(e=>e.road!==road.id&&e.road!==bypass.id);
      const approach=atlas.roads.get(leg.road);
      const a=fromNode(bypass,node,100),b=fromNode(road,node,100);
      const sign=bypass.connections[0].node===node?1:-1;
      const right=sign*(a.tx*(b.z-a.z)-a.tz*(b.x-a.x))>0;
      const approaching=r=>r.connections[0].node===node?-1:1;
      board(approach,fromNode(approach,node,142),approaching(approach),'split:'+node,
        road.name,coast?'COAST ROAD · 6 KM':'VIA WEST SADDLE · 17 KM',right?'↗':'↖');
      board(road,fromNode(road,node,106),approaching(road),'merge:'+node,
        approach.name,'GIVE WAY · 100 M',right?'↖':'↗');
    }
    const names=coast?['Eel Sound','Saw Creek']:['Dawn Burn','Otter Reach'];
    for(const [i,span] of road.engineeredSpans.entries()){
      for(const d of [1,-1]){
        const s=d>0?span.from-60:span.to+60;
        board(road,sample(road,s),d,'span:'+road.id+':'+i+':'+d,names[i],
          'BRIDGE · '+Math.round(span.to-span.from)+' M');
      }
    }
    for(const d of [1,-1]){
      const s=d>0?216:road.length-216;
      board(road,sample(road,s),d,'advisory:'+road.id+':'+d,
        coast?'The Narrows':'Crescent Water',coast?'COAST BENDS · 50 KM/H':'WINDING ROAD · 50 KM/H','↑');
    }
  }
  return junctions;
}
