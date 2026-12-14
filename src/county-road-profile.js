import {polygonArea, roadHeightOn} from './road-paving.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const COUNTY_PROFILE_COLUMNS=Object.freeze([-1,-.92,-.5,0,.5,.92,1]);

/** A small physical crown, shared by render meshes, tyre queries and collision.
 * Junctions and shared tapers stay coplanar: no material-only displacement. */
export function countyProfileWeight(road,s){
 if(road.junction||road.junctionFlat)return 0;
 let distance=Math.min(s,road.length-s);
 for(const connection of road.connections||[])distance=Math.min(distance,Math.abs(s-connection.s));
 let weight=smooth(5,32,distance);
 if(road.kind==='ramp')weight*=smooth(20,250,s)*smooth(12,90,road.length-s);
 if(road.accessTransition)weight*=smooth(12,75,s)*smooth(12,75,road.length-s);
 return weight;
}

function coordinates(cell,x,z){
 const a=cell.centers?.[0]||cell.points[0].map((v,k)=>(v+cell.points[1][k])*.5);
 const b=cell.centers?.[1]||cell.points[2].map((v,k)=>(v+cell.points[3][k])*.5);
 const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
 return {t:clamp(((x-a[0])*dx+(z-a[2])*dz)/(length*length)),u:((x-a[0])*dz-(z-a[2])*dx)/(length*cell.width*.5),a,b};
}
function profileHeight(u){
 const x=Math.abs(u);
 for(let i=1;i<COUNTY_PROFILE_COLUMNS.length;i++){
  const a=COUNTY_PROFILE_COLUMNS[i-1],b=COUNTY_PROFILE_COLUMNS[i];
  if(u<=b){const t=clamp((u-a)/(b-a));return (1-Math.abs(a)**1.6)*(1-t)+(1-Math.abs(b)**1.6)*t;}
 }
 return x>=1?0:1-x**1.6;
}
export function countyRoadCrownAt(cell,x,z){
 if(!cell.profileWeight||cell.profileWeight[0]+cell.profileWeight[1]===0)return 0;
 const {t,u}=coordinates(cell,x,z),weight=cell.profileWeight[0]*(1-t)+cell.profileWeight[1]*t;
 return countyCrossSectionRise(cell.width,cell.surface,u,weight);
}
export function countyCrossSectionRise(width,surface,u,weight=1){
 const rise=surface==='dirt'||surface==='gravel'?.072:Math.min(.14,.055+width*.0075);
 return rise*weight*profileHeight(clamp(u,-1,1));
}
export function countyRoadSurfaceAt(cell,x,z){
 const {t,a,b}=coordinates(cell,x,z),base=roadHeightOn(cell,[x,0,z])??a[1]*(1-t)+b[1]*t;
 return base+countyRoadCrownAt(cell,x,z);
}

function halfPlane(poly,value,inside){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[(i+poly.length-1)%poly.length],b=poly[i],fa=value(a),fb=value(b),ia=inside?fa>=-1e-9:fa<=1e-9,ib=inside?fb>=-1e-9:fb<=1e-9;
  if(ia!==ib){const t=fa/(fa-fb);out.push(a.map((v,k)=>v+(b[k]-v)*t));}
  if(ib)out.push(b);
 }
 return out;
}

/** Split already-owned pavement at cross-section breaks, then lift it. There
 * is no extra overlapping surface; collision consumes these same triangles. */
export function profileCountyPavement(cell,faces){
 if(!cell.profileWeight||cell.profileWeight[0]+cell.profileWeight[1]===0)return faces.flatMap(face=>face.length===4?[[face[0],face[1],face[2]],[face[1],face[3],face[2]]]:[face]).filter(p=>Math.abs(polygonArea(p))>1e-7);
 const out=[];
 for(const face of faces){
  const poly=face.length===4?[face[0],face[1],face[3],face[2]]:face;
  for(let k=1;k<COUNTY_PROFILE_COLUMNS.length;k++){
   const low=COUNTY_PROFILE_COLUMNS[k-1],high=COUNTY_PROFILE_COLUMNS[k];
   // Curved end tangents can put a corner slightly outside the segment's
   // straight normal. Keep that sliver as flat edge pavement; never shrink
   // the owned footprint while adding a crown.
   let p=k===1?poly:halfPlane(poly,q=>coordinates(cell,q[0],q[2]).u-low,true);
   if(k<COUNTY_PROFILE_COLUMNS.length-1)p=halfPlane(p,q=>coordinates(cell,q[0],q[2]).u-high,false);
   if(p.length<3||Math.abs(polygonArea(p))<1e-7)continue;
   const lifted=p.map(q=>[q[0],q[1]+countyRoadCrownAt(cell,q[0],q[2]),q[2]]);
   for(let i=1;i<lifted.length-1;i++){const triangle=[lifted[0],lifted[i],lifted[i+1]];if(Math.abs(polygonArea(triangle))>1e-7)out.push(triangle);}
  }
 }
 return out;
}
