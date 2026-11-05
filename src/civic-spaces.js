// Small, serialized place plans. Only candidate atlases carry these records.
// Shared by terrain, foliage clearance, pavement and driving surface queries.
export const civicLocal=(p,x,z)=>{const dx=x-p.x,dz=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle);return{x:c*dx-s*dz,z:s*dx+c*dz};};
export const civicWorld=(p,x,z)=>({x:p.x+Math.cos(p.angle)*x+Math.sin(p.angle)*z,z:p.z-Math.sin(p.angle)*x+Math.cos(p.angle)*z});
export const civicHeight=(p,x,z)=>p.y+.0005*x-.001*z;
export function civicRect(p,r){return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>{const q=civicWorld(p,r.x+a*r.w/2,r.z+b*r.d/2);return[q.x,0,q.z];});}
const near=(x,z,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));return {distance:Math.hypot(x-a.x-dx*t,z-a.z-dz*t),tx:dx/(Math.hypot(dx,dz)||1),tz:dz/(Math.hypot(dx,dz)||1)};};
export function civicAt(county,x,z,margin=0){
 const spaces=county?.manifest?.civicSpaces;if(!spaces)return null;
 for(const p of spaces){if(Math.abs(x-p.x)>150+margin||Math.abs(z-p.z)>150+margin)continue;const q=civicLocal(p,x,z);if(Math.abs(q.x)<60+margin&&q.z> -8-margin&&q.z<110+margin)return {p,q};}return null;
}
export function civicGrade(county,x,z,base){const hit=civicAt(county,x,z,12);if(!hit)return base;const {p,q}=hit,edge=Math.max(Math.abs(q.x)-51,7-q.z,q.z-101,0),t=Math.max(0,1-edge/12),blend=t*t*(3-2*t);return base+(civicHeight(p,q.x,q.z)-base)*blend;}
export function civicSurface(county,x,z,margin=0){const hit=civicAt(county,x,z,margin);if(!hit)return null;const {p,q}=hit;for(const r of p.paving)if(Math.abs(q.x-r.x)<r.w/2+margin&&Math.abs(q.z-r.z)<r.d/2+margin)return {p,q,surface:r.surface||'concrete',distance:0};
 for(const lane of p.lanes)for(let i=1;i<lane.points.length;i++){const n=near(q.x,q.z,lane.points[i-1],lane.points[i]);if(n.distance<lane.width/2+margin)return {p,q,...n,surface:'asphalt',lane:lane.id};}return null;}
export function civicLanePolygons(p){const out=[];for(const lane of p.lanes)for(let i=1;i<lane.points.length;i++){const a=lane.points[i-1],b=lane.points[i],n=near(0,0,a,b),nx=n.tz*lane.width/2,nz=-n.tx*lane.width/2;out.push([[a.x-nx,a.z-nz],[b.x-nx,b.z-nz],[b.x+nx,b.z+nz],[a.x+nx,a.z+nz]].map(([x,z])=>{const q=civicWorld(p,x,z);return[q.x,0,q.z];}));}return out;}
