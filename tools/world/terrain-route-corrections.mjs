const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};

/** An offline contour correction for the northeast regional loops.
 * The initial masterplan crossed the non-drivable border escarpment, requiring
 * a 595 m cutting and neighbouring artificial fills. Move that connected
 * hinterland network into the existing western valley. Applying one smooth
 * coordinate field to every shared node and OpenDRIVE sample keeps junctions
 * and route identities intact; no independent ribbon can separate at a join.
 * The x derivative is >= .45, so the transformation cannot fold the map.
 */
export function correctedRegionalPoint(x,z){
 const weight=smooth(25000,31000,x)*smooth(-18000,-14000,z)*(1-smooth(-2000,2000,z));
 return {x:x-2200*weight,z};
}

export function correctTerrainRoutes(layout,plan){
 let movedPoints=0,movedNodes=0,maxShift=0;
 const originalNodes=new Map(layout.nodes.map(n=>[n.id,{x:n.x,z:n.z}]));
 for(const node of [...layout.nodes,...(layout.junctions||[])]){
  const q=correctedRegionalPoint(node.x,node.z),shift=node.x-q.x;
  if(shift>.001)movedNodes++;
  maxShift=Math.max(maxShift,shift);node.x=q.x;node.z=q.z;
 }
 // Preserve the tangent records used by future OpenDRIVE re-exports as well
 // as the already sampled curve. Transform vectors by the same local field.
 for(const road of layout.roads)for(const control of road.points){
  const n=originalNodes.get(control.node);if(!n)continue;
  const x0=correctedRegionalPoint(n.x-.5,n.z),x1=correctedRegionalPoint(n.x+.5,n.z),
   z0=correctedRegionalPoint(n.x,n.z-.5),z1=correctedRegionalPoint(n.x,n.z+.5);
  control.dx=(x1.x-x0.x)*(control.dx||0)+(z1.x-z0.x)*(control.dz||0);
 }
 // Current bridges lie outside the corrected region. Transform their anchor
 // records too so the correction remains coherent if the plan grows later.
 for(const q of [...(layout.viaducts||[]),...(layout.overpasses||[])])Object.assign(q,correctedRegionalPoint(q.x,q.z));
 for(const points of Object.values(plan))for(const p of points){
  const q=correctedRegionalPoint(p[0],p[1]);
  if(p[0]-q.x>.001)movedPoints++;
  p[0]=q.x;p[1]=q.z;
 }
 return {id:'northeast-contour-pass-v1',movedNodes,movedPoints,maxShiftMetres:maxShift,reason:'Keep regional loops in the valley outside the border escarpment; shared node and curve warp preserves connected roads.'};
}
