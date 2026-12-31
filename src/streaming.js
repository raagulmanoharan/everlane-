/** A view-independent reserve around the driver. Tiles outside the frustum are
 * prepared too, so looking sideways or backwards never regenerates a place. */
export function chunkWindow(position,{size=64,radius=4,direction=-1,maxDistance=Infinity}={}) {
  const cx=Math.floor((position.x+size/2)/size),cz=Math.floor((position.z+size/2)/size),wanted=[];
  for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
    const x=cx+dx,z=cz+dz;
    if(maxDistance!==Infinity&&Math.hypot(Math.max(0,Math.abs(x*size-position.x)-size/2),Math.max(0,Math.abs(z*size-position.z)-size/2))>maxDistance)continue;
    wanted.push({x,z,key:`${x},${z}`,distance:dx*dx+dz*dz-2.4*dz*direction});
  }
  wanted.sort((a,b)=>a.distance-b.distance||a.z-b.z||a.x-b.x);
  return {cx,cz,key:`${cx},${cz}`,wanted};
}

// Preserve a ring for looking back, and a wider strip than the carriageway
// for forward motion. Distances refer to the nearest edge of a real tile.
// The full view-independent reserve takes over after the opening frame.
export function openingWindow(position,{size=64,radius=4,yaw}={}){
  if(!Number.isFinite(yaw))throw Error('Invalid departure heading');
  const plan=chunkWindow(position,{size,radius});
  const x=-Math.sin(yaw),z=-Math.cos(yaw),half=size/2;
  const extent=(Math.abs(x)+Math.abs(z))*half;
  plan.wanted=plan.wanted.filter(tile=>{
    const dx=tile.x*size-position.x,dz=tile.z*size-position.z;
    const edge=Math.hypot(Math.max(0,Math.abs(dx)-half),Math.max(0,Math.abs(dz)-half));
    if(edge<=56)return true;
    const forward=x*dx+z*dz,across=z*dx-x*dz;
    return forward+extent>=0&&forward-extent<=168&&Math.abs(across)<=extent+(forward<90?60:36);
  });
  return plan;
}
