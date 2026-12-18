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
