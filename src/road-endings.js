const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};

/** Only true leaf nodes get muddy endings. Through roads, intersections and
 * highway mouths must stay paved and connected in both directions. */
export function markRoadEndings(network){
 const degree=new Map();for(const arc of network.graph.edges)for(const id of [arc.from,arc.to])degree.set(id,(degree.get(id)||0)+1);
 const nodes=new Map(network.nodes.map(n=>[n.id,n]));
 for(const edge of network.edges){
  const node=nodes.get(edge.to),last=edge.points.at(-1);
  if(edge.role==='view'&&node?.kind!=='highway'&&degree.get(edge.to)===1&&last.structure!=='deck')
   edge.mudEnd={start:Math.max(edge.length*.25,edge.length-20),end:edge.length,fade:Math.min(3,edge.length*.15)};
 }
}

/** Continuous material weights at an existing road station. No new collision
 * geometry or hidden extension toward cliffs, buildings or water. */
export function roadEndFinish(edge,s){
 if(!edge?.mudEnd)return [0,1];
 const {start,end,fade}=edge.mudEnd;
 return [smooth((s-start)/Math.max(1,end-fade-start)),1-smooth((s-(end-fade))/fade)];
}

export function roadContactSurface(edge,s){return roadEndFinish(edge,s)[0]>.5?'dirt':edge?.surface||'asphalt';}
