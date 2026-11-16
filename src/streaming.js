// A one-tile lead adds 64 m of preparation time without adding resident tiles.
// Hysteresis prevents diagonal steering/suspension noise churning the window.
// Looking around does not move it: this follows travel, not the camera.
export function streamLead(heading,previous={x:0,z:0}){
  const axis=(value,old)=>Math.abs(value)>.62?Math.sign(value):Math.abs(value)<.38?0:old;
  return heading?{x:axis(heading.x,previous.x),z:axis(heading.z,previous.z)}:previous;
}
/** Keep an all-direction reserve, with a bounded bias toward actual travel. */
export function chunkWindow(position,{size=64,radius=4,direction=-1,maxDistance=Infinity,lead={x:0,z:0}}={}) {
  const cx=Math.floor((position.x+size/2)/size),cz=Math.floor((position.z+size/2)/size),wanted=[];
  const lx=Math.max(-1,Math.min(1,Math.round(lead.x))),lz=Math.max(-1,Math.min(1,Math.round(lead.z)));
  for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
    const x=cx+dx+lx,z=cz+dz+lz;
    if(Math.hypot(Math.max(0,Math.abs(x*size-position.x)-size/2),Math.max(0,Math.abs(z*size-position.z)-size/2))>maxDistance)continue;
    wanted.push({x,z,key:`${x},${z}`,distance:(dx+lx)**2+(dz+lz)**2-2.4*(dz+lz)*direction});
  }
  wanted.sort((a,b)=>a.distance-b.distance||a.z-b.z||a.x-b.x);
  return {cx,cz,key:`${cx},${cz}`,wanted};
}
