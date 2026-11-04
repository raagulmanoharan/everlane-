import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {hillHash as hash,sadHillArenaWear,sadHillArenaEdge} from './sad-hill-layout.js';
import {subtractRoadPolygon} from './road-paving.js';

const perimeter=Array.from({length:64},(_,i)=>{const a=i*Math.PI/32,r=15.24+.17*Math.sin(a*3)+.11*Math.cos(a*5);return[Math.cos(a)*r,Math.sin(a)*r];});
const roadVisualCache=new WeakMap(),worldPerimeters=new WeakMap();

/** The circle owns its visible finish, while the existing vehicle collision
 * surface remains continuous below it. Only a handful of immutable site
 * cells meet this footprint; all other roads return without allocation. */
export function clipSadHillRoadVisual(world,cell,faces){
 if(!cell.id.startsWith('sad_hill:'))return faces;
 const p=world.authored().plan('sad_hill'),dx=cell.center.x-p.x,dz=cell.center.z-p.z;
 if(Math.hypot(dx,dz)>24)return faces;
 if(roadVisualCache.has(cell))return roadVisualCache.get(cell);
 let boundary=worldPerimeters.get(p);
 if(!boundary){boundary=perimeter.map(([x,z])=>[p.x+x*p.c+z*p.s,p.y+.018,p.z-x*p.s+z*p.c]);worldPerimeters.set(p,boundary);}
 const result=faces.flatMap(face=>subtractRoadPolygon(face.length===4?[face[0],face[1],face[3],face[2]]:face,boundary))
  .flatMap(poly=>poly.slice(1,-1).map((q,i)=>[poly[0],q,poly[i+2]]));
 roadVisualCache.set(cell,result);return result;
}

// Two disjoint static surfaces: settled limestone and the soil in its actual
// joints/missing cells. No full soil disc overlaps the stone tops, and the
// road renderer uses the same footprint to hand its visible finish over here.
export function sadHillArenaSurfaces(){
 const points=new Map(),step=.82;
 for(let ix=-21;ix<=21;ix++)for(let iz=-21;iz<=21;iz++){
  const id=(ix+25)*59+iz+25;
  points.set(`${ix},${iz}`,{x:(ix+(hash(id)-.5)*.82)*step,z:(iz+(hash(id+713)-.5)*.82)*step,id,ix,iz});
 }
 const position=[],uv=[],color=[],soilPosition=[],soilUv=[];let stones=0,missing=0;
 const triangle=(a,b,c,tone,offset)=>{
  for(const p of [a,b,c]){position.push(...p);uv.push(p[0]*.65+offset,p[2]*.65-offset);color.push(tone,tone*.99,tone*.94);}
 };
 const clip=(poly,dx,dz,d)=>{
  const out=[];
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],fa=a[0]*dx+a[1]*dz-d,fb=b[0]*dx+b[1]*dz-d;
   if(fa<=0)out.push(a);
   if((fa<=0)!==(fb<=0)){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }return out;
 };
 const area=poly=>poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p[0]*q[1]-q[0]*p[1];},0)/2;
 const subtract=(subject,cutter)=>{
  const out=[];let remaining=subject;
  for(let i=0;i<cutter.length&&remaining.length>=3;i++){
   const a=cutter[i],b=cutter[(i+1)%cutter.length],nx=b[1]-a[1],nz=a[0]-b[0],d=a[0]*nx+a[1]*nz;
   const outside=clip(remaining,-nx,-nz,-d);if(outside.length>=3&&Math.abs(area(outside))>1e-8)out.push(outside);
   remaining=clip(remaining,nx,nz,d);
  }
  return out;
 };
 // The maximum footprint is still the original ~30 m clearing. The mild
 // three/five-lobe contour is convex; the missing edge stones carry its wear.
 const soilFace=poly=>{
  for(let i=1;i<poly.length-1;i++)for(const q of [poly[0],poly[i+1],poly[i]]){
   soilPosition.push(q[0],.018,q[1]);soilUv.push(q[0]*.44,q[1]*.44);
  }
 };
 for(const p of points.values()){
  const radius=Math.hypot(p.x,p.z),wear=sadHillArenaWear(p.x,p.z),edge=sadHillArenaEdge(p.x,p.z);
  if(radius>16.8)continue;
  let poly=[[p.x-2,p.z-2],[p.x+2,p.z-2],[p.x+2,p.z+2],[p.x-2,p.z+2]];
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
   if(!dx&&!dz)continue;const q=points.get(`${p.ix+dx},${p.iz+dz}`);if(!q)continue;
   const nx=q.x-p.x,nz=q.z-p.z;poly=clip(poly,nx,nz,(q.x*q.x+q.z*q.z-p.x*p.x-p.z*p.z)/2);
  }
  if(radius>12.4)for(let i=0;i<perimeter.length&&poly.length>=3;i++){
   const a=perimeter[i],b=perimeter[(i+1)%perimeter.length],nx=b[1]-a[1],nz=a[0]-b[0];poly=clip(poly,nx,nz,a[0]*nx+a[1]*nz);
  }
  if(poly.length<3)continue;
  if(radius>edge||wear>.79&&hash(p.id+83)>.26||hash(p.id+29)<.045){missing++;soilFace(poly);continue;}
  const angle=hash(p.id+471)*Math.PI*2,nx=Math.cos(angle),nz=Math.sin(angle),d=p.x*nx+p.z*nz;
  const pieces=hash(p.id+72)<.23?[clip(poly,nx,nz,d-.012),clip(poly,-nx,-nz,-d-.012)]:[poly];
  let infill=[poly];
  for(const piece of pieces){
  if(piece.length<3)continue;stones++;
  const cx=piece.reduce((n,v)=>n+v[0],0)/piece.length,cz=piece.reduce((n,v)=>n+v[1],0)/piece.length;
  const settle=THREE.MathUtils.smoothstep(radius,edge-2.2,edge);
  // 1.8–4.9 cm relief remains within 5 cm of both the physical arena floor
  // and the 5.5 cm road support plane; no raised decorative plinth is needed.
  const h=THREE.MathUtils.lerp(.035+hash(p.id+21)*.014,.023+hash(p.id+57)*.010,settle);
  const gap=.955+hash(p.id+157)*.035,tone=.76+hash(p.id+7)*.25,offset=hash(p.id+3)*9;
  const rim=piece.map(([x,z])=>[cx+(x-cx)*gap,.018,cz+(z-cz)*gap]);
  const top=piece.map(([x,z])=>[cx+(x-cx)*(gap-.025),h,cz+(z-cz)*(gap-.025)]);
  infill=infill.flatMap(poly=>subtract(poly,rim.map(q=>[q[0],q[2]])));
  for(let i=0;i<piece.length;i++){
   const j=(i+1)%piece.length;
   // Clockwise in the X/Z plane is upward-facing in Three.js.
   triangle([cx,h,cz],top[j],top[i],tone,offset);
   triangle(top[i],top[j],rim[i],tone*.92,offset);triangle(top[j],rim[j],rim[i],tone*.92,offset);
   triangle(rim[i],rim[j],[rim[i][0],-.07,rim[i][2]],tone*.84,offset);
   triangle(rim[j],[rim[j][0],-.07,rim[j][2]],[rim[i][0],-.07,rim[i][2]],tone*.84,offset);
  }
  }
  for(const poly of infill)soilFace(poly);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geometry.computeVertexNormals();
 const indexed=mergeVertices(geometry);geometry.dispose();
 const earth=new THREE.BufferGeometry();earth.setAttribute('position',new THREE.Float32BufferAttribute(soilPosition,3));earth.setAttribute('uv',new THREE.Float32BufferAttribute(soilUv,2));earth.computeVertexNormals();
 const soil=mergeVertices(earth);earth.dispose();
 indexed.userData={stones,missing,soilTriangles:soil.index.count/3,surfaceOwnership:'disjoint stone/soil polygons',maximumRelief:.049,minimumRelief:.018,depthBiasUnits:-2};
 return {stone:indexed,soil};
}
