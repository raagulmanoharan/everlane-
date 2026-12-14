// Every crown lives on the same 16³ grid. Trace the five sky directions
// once per worker, then read the occupied cells in the original ray order.
// A zero terminator keeps short boundary rays cheap. Store cell + 1.
const n=16;
const index=(x,y,z)=>(z*n+y)*n+x;
const directions=[[0,1,0],[.7,.7,0],[-.7,.7,0],[0,.7,.7],[0,.7,-.7]];
function buildSkyRays(){
 const cells=new Uint16Array(n*n*n*directions.length*8);
 let cursor=0;
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  for(const [dx,dy,dz] of directions){
   for(let s=1;s<=7;s++){
    const a=Math.round(x+dx*s),b=Math.round(y+dy*s),c=Math.round(z+dz*s);
    if(a<0||a>=n||b>=n||c<0||c>=n)break;
    cells[cursor++]=index(a,b,c)+1;
   }
   cursor++;
  }
 }
 return cells;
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
 const sky=rays??=buildSkyRays();
 let cursor=0;
 for(let i=0;i<density.length;i++){
  let visible=0;
  for(let d=0;d<directions.length;d++){
   let optical=density[i]*.35;
   for(let cell=sky[cursor++];cell;cell=sky[cursor++])optical+=density[cell-1];
   visible+=Math.exp(-optical*.85);
  }
  light[i]=visible/directions.length;
 }
 return (x,y,z)=>{
  const a=cell(x,0),b=cell(y,1),c=cell(z,2),ix=Math.min(n-2,Math.floor(a)),iy=Math.min(n-2,Math.floor(b)),iz=Math.min(n-2,Math.floor(c)),fx=a-ix,fy=b-iy,fz=c-iz;
  let value=0;for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)value+=light[index(ix+dx,iy+dy,iz+dz)]*(dx?fx:1-fx)*(dy?fy:1-fy)*(dz?fz:1-fz);
  return value;
 };
}
