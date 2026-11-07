// Measured roadside landform, sampled by visible terrain AND collision.
// No additional meshes, frame loop, random state or growing cache.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function createRiverOfHillsTerrain(profile){
 if(!profile)return (_x,_z,base)=>base;
 const rows=profile.terrain,offsets=[-96,-36,-12,0,12,36,96],first=rows[0],last=rows.at(-1),direction=Math.sign(last[2]-first[2]);
 const minX=Math.min(...rows.map(q=>q[0]))-96,maxX=Math.max(...rows.map(q=>q[0]))+96,minZ=Math.min(first[2],last[2])-96,maxZ=Math.max(first[2],last[2])+96;
 return (x,z,base)=>{
  if(x<minX||x>maxX||z<minZ||z>maxZ)return base;
  let lo=0,hi=rows.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(rows[mid][2]*direction<z*direction)lo=mid;else hi=mid;}
  let best=Infinity,index=0,t=0,lateral=0;
  for(let i=Math.max(0,lo-5);i<Math.min(rows.length-1,lo+6);i++){
   const a=rows[i],b=rows[i+1],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),u=clamp(((x-a[0])*dx+(z-a[2])*dz)/(length*length)),qx=x-a[0]-dx*u,qz=z-a[2]-dz*u,d=qx*qx+qz*qz;
   if(d<best){best=d;index=i;t=u;lateral=(qx*dz-qz*dx)/length;}
  }
  if(best>=96*96)return base;
  const a=rows[index],b=rows[index+1],station=a[3]+(b[3]-a[3])*t;
  const blend=smooth(76,236,station)*smooth(76,236,last[3]-station)*(1-smooth(64,96,Math.sqrt(best)));
  if(blend===0)return base;
  // The source progresses north and the county road progresses south. Bank
  // columns follow travel-relative sides, so their relationship is preserved.
  const delta=(row,k)=>k===3?0:row[k<3?k+4:k+3];
  let k=1;while(k<offsets.length-1&&lateral>offsets[k])k++;
  const u=smooth(offsets[k-1],offsets[k],lateral),bank=row=>delta(row,k-1)*(1-u)+delta(row,k)*u;
  const height=a[1]*(1-t)+b[1]*t+bank(a)*(1-t)+bank(b)*t;
  return base+(height-base)*blend;
 };
}

export function riverOfHillsStart(atlas,reverse=false){
 const profile=atlas?.manifest.riverOfHills,road=profile&&atlas.roads.get(profile.roadId);if(!road)return null;
 const index=(reverse?road.start+road.count-12:road.start+11)*8,dir=reverse?-1:1,p=atlas.points,tx=p[index+4]*dir,tz=p[index+5]*dir;
 return {x:p[index]+tz*1.8,z:p[index+2]-tx*1.8,yaw:Math.atan2(-tx,-tz)};
}
