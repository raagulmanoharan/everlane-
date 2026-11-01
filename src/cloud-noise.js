// Periodic density/erosion data, built once in a worker, never during streaming.
export const CLOUD_NOISE_SIZE=64;
export function createCloudNoise(seed='evergreen',size=CLOUD_NOISE_SIZE){
 let salt=2166136261;for(const c of String(seed))salt=Math.imul(salt^c.charCodeAt(0),16777619);
 const wrap=(n,p)=>((n%p)+p)%p;
 function hash(x,y,z,p,channel=0){
  let h=salt^Math.imul(wrap(x,p),374761393)^Math.imul(wrap(y,p),668265263)^Math.imul(wrap(z,p),2147483647)^Math.imul(channel,1274126177);
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
 }
 const fade=t=>t*t*t*(t*(t*6-15)+10),mix=(a,b,t)=>a+(b-a)*t;
 function value(x,y,z,p){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=fade(x-ix),fy=fade(y-iy),fz=fade(z-iz);
  const row=(dy,dz)=>mix(hash(ix,iy+dy,iz+dz,p),hash(ix+1,iy+dy,iz+dz,p),fx);
  return mix(mix(row(0,0),row(1,0),fy),mix(row(0,1),row(1,1),fy),fz);
 }
 function worley(x,y,z,p){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let nearest=3;
  for(let dz=-1;dz<=1;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const cx=ix+dx,cy=iy+dy,cz=iz+dz;
   const a=cx+hash(cx,cy,cz,p,1)-x,b=cy+hash(cx,cy,cz,p,2)-y,c=cz+hash(cx,cy,cz,p,3)-z;
   nearest=Math.min(nearest,a*a+b*b+c*c);
  }
  return 1-Math.min(1,Math.sqrt(nearest));
 }
 const data=new Uint8Array(size*size*size*2);let i=0;
 for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  // Voxel centres; GPU wrap interpolation joins opposite faces seamlessly.
  const a=(x+.5)/size,b=(y+.5)/size,c=(z+.5)/size;
  const shape=value(a*4,b*4,c*4,4)*.54+value(a*8,b*8,c*8,8)*.21+value(a*16,b*16,c*16,16)*.10+worley(a*4,b*4,c*4,4)*.15;
  data[i++]=Math.round(shape*255);
  data[i++]=Math.round((worley(a*12,b*12,c*12,12)*.7+value(a*24,b*24,c*24,24)*.3)*255);
 }
 return {data,size};
}
