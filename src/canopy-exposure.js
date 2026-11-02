// Static sky visibility baked in the tree worker. The same full-crown field
// shades every LOD, so changing detail cannot change the canopy's brightness.
export function canopyExposure(geometry){
 const p=geometry.attributes.position,n=16,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.count;i++)for(let a=0;a<3;a++){const v=p.array[i*3+a];min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);}
 if(!p.count)return ()=>1;
 const step=Math.max(...max.map((v,a)=>v-min[a]),.01)/(n-3),origin=min.map(v=>v-step);
 const density=new Float32Array(n*n*n),light=new Float32Array(density.length),index=(x,y,z)=>(z*n+y)*n+x;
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
 const directions=[[0,1,0],[.7,.7,0],[-.7,.7,0],[0,.7,.7],[0,.7,-.7]];
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let visible=0;
  for(const d of directions){let optical=density[index(x,y,z)]*.35;
   for(let s=1;s<=7;s++){const a=Math.round(x+d[0]*s),b=Math.round(y+d[1]*s),c=Math.round(z+d[2]*s);if(a<0||a>=n||b>=n||c<0||c>=n)break;optical+=density[index(a,b,c)];}
   visible+=Math.exp(-optical*.85);
  }light[index(x,y,z)]=visible/directions.length;
 }
 return (x,y,z)=>{
  const a=cell(x,0),b=cell(y,1),c=cell(z,2),ix=Math.min(n-2,Math.floor(a)),iy=Math.min(n-2,Math.floor(b)),iz=Math.min(n-2,Math.floor(c)),fx=a-ix,fy=b-iy,fz=c-iz;
  let value=0;for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)value+=light[index(ix+dx,iy+dy,iz+dz)]*(dx?fx:1-fx)*(dy?fy:1-fy)*(dz?fz:1-fz);
  return value;
 };
}
