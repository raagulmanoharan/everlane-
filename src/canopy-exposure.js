// Every crown lives on the same 16³ grid. Trace the five sky directions
// once per worker, then read the occupied cells in the original ray order.
// A zero terminator keeps short boundary rays cheap. Store cell + 1.
const n=16;
const index=(x,y,z)=>(z*n+y)*n+x;
const directions=[[0,1,0],[.7,.7,0],[-.7,.7,0],[0,.7,.7],[0,.7,-.7]];
function buildSkyRays(){
 const cells=new Uint16Array(n*n*n*directions.length*8);
 const offsets=new Uint32Array(n*n*n);
 let cursor=0;
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  offsets[index(x,y,z)]=cursor;
  for(const [dx,dy,dz] of directions){
   for(let s=1;s<=7;s++){
    const a=Math.round(x+dx*s),b=Math.round(y+dy*s),c=Math.round(z+dz*s);
    if(a<0||a>=n||b>=n||c<0||c>=n)break;
    cells[cursor++]=index(a,b,c)+1;
   }
   cursor++;
  }
 }
 return {cells,offsets};
}
let rays;

// Static sky visibility baked in the tree worker. The same full-crown field
// shades every LOD, so changing detail cannot change the canopy's brightness.
export function canopyExposure(geometry){
 const p=geometry.attributes.position,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.count;i++)for(let a=0;a<3;a++){const v=p.array[i*3+a];min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);}
 if(!p.count)return ()=>1;
 const step=Math.max(...max.map((v,a)=>v-min[a]),.01)/(n-3),origin=min.map(v=>v-step);
 const density=new Float32Array(n*n*n),light=new Float32Array(density.length);
 const cell=(v,a)=>Math.max(0,Math.min(n-1,(v-origin[a])/step));
 // Each four-vertex leaf spray contributes its projected area, not its vertex
 // count. Crossed sprays are porous; only a small fraction blocks a sky ray.
 for(let i=0;i<p.count;i+=4){
  let x=0,y=0,z=0;for(let j=0;j<4;j++){x+=p.getX(i+j);y+=p.getY(i+j);z+=p.getZ(i+j);}
  const a=cell(x*.25,0),b=cell(y*.25,1),c=cell(z*.25,2),ix=Math.floor(a),iy=Math.floor(b),iz=Math.floor(c),fx=a-ix,fy=b-iy,fz=c-iz;
  const width=Math.hypot(p.getX(i+3)-p.getX(i),p.getY(i+3)-p.getY(i),p.getZ(i+3)-p.getZ(i));
  const height=Math.hypot(p.getX(i+1)-p.getX(i),p.getY(i+1)-p.getY(i),p.getZ(i+1)-p.getZ(i));
  const area=width*height/(step*step)*.24;
  for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
   if(ix+dx>=n||iy+dy>=n||iz+dz>=n)continue;
   density[index(ix+dx,iy+dy,iz+dz)]+=area*(dx?fx:1-fx)*(dy?fy:1-fy)*(dz?fz:1-fz);
  }
 }
 const {cells:sky,offsets}=rays??=buildSkyRays();
 // Sampling only visits the corners bounding a real leaf. Empty margins
 // and gaps need no sky integration. Use a negative sentinel since a
 // fully enclosed sample can legitimately underflow to zero.
 light.fill(-1);
 function exposure(i){
  if(light[i]>=0)return light[i];
  let cursor=offsets[i];
  let visible=0;
  for(let d=0;d<directions.length;d++){
   let optical=density[i]*.35;
   for(let cell=sky[cursor++];cell;cell=sky[cursor++])optical+=density[cell-1];
   visible+=optical===0?1:Math.exp(-optical*.85);
  }
  light[i]=visible/directions.length;
  return light[i];
 }
 return (x,y,z)=>{
  const a=cell(x,0),b=cell(y,1),c=cell(z,2),ix=Math.min(n-2,Math.floor(a)),iy=Math.min(n-2,Math.floor(b)),iz=Math.min(n-2,Math.floor(c)),fx=a-ix,fy=b-iy,fz=c-iz;
  // The eight neighbours are contiguous pairs. Preserve accumulation
  // order for the byte-quantised shading shared by every detail level.
  const i=index(ix,iy,iz),j=i+n*n;
  const x0=1-fx,y0=1-fy,z0=1-fz;
  return exposure(i)*x0*y0*z0+exposure(i+1)*fx*y0*z0+
   exposure(i+n)*x0*fy*z0+exposure(i+n+1)*fx*fy*z0+
   exposure(j)*x0*y0*fz+exposure(j+1)*fx*y0*fz+
   exposure(j+n)*x0*fy*fz+exposure(j+n+1)*fx*fy*fz;
 };
}
