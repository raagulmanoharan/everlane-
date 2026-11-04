import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {hillHash as hash,sadHillArenaWear} from './sad-hill-layout.js';

// A single static mesh of settled, irregular flagstones. Built with the cached
// cemetery template, never regenerated or tessellated during a driving frame.
export function sadHillArenaGeometry(){
 const points=new Map(),step=.82;
 for(let ix=-21;ix<=21;ix++)for(let iz=-21;iz<=21;iz++){
  const id=(ix+25)*59+iz+25;
  points.set(`${ix},${iz}`,{x:(ix+(hash(id)-.5)*.82)*step,z:(iz+(hash(id+713)-.5)*.82)*step,id,ix,iz});
 }
 const position=[],uv=[],color=[];let stones=0,missing=0;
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
 for(const p of points.values()){
  const radius=Math.hypot(p.x,p.z),wear=sadHillArenaWear(p.x,p.z),edge=15.1-wear*1.35;
  if(radius>15.4)continue;
  if(radius>edge||wear>.79&&hash(p.id+83)>.26||hash(p.id+29)<.045){missing++;continue;}
  let poly=[[p.x-2,p.z-2],[p.x+2,p.z-2],[p.x+2,p.z+2],[p.x-2,p.z+2]];
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
   if(!dx&&!dz)continue;const q=points.get(`${p.ix+dx},${p.iz+dz}`);if(!q)continue;
   const nx=q.x-p.x,nz=q.z-p.z;poly=clip(poly,nx,nz,(q.x*q.x+q.z*q.z-p.x*p.x-p.z*p.z)/2);
  }
  if(poly.length<3)continue;
  const angle=hash(p.id+471)*Math.PI*2,nx=Math.cos(angle),nz=Math.sin(angle),d=p.x*nx+p.z*nz;
  const pieces=hash(p.id+72)<.23?[clip(poly,nx,nz,d-.012),clip(poly,-nx,-nz,-d-.012)]:[poly];
  for(const piece of pieces){
  if(piece.length<3)continue;stones++;
  const cx=piece.reduce((n,v)=>n+v[0],0)/piece.length,cz=piece.reduce((n,v)=>n+v[1],0)/piece.length;
  const settle=THREE.MathUtils.smoothstep(radius,edge-2.2,edge);
  const h=THREE.MathUtils.lerp(.075+hash(p.id+21)*.037,.023+hash(p.id+57)*.012,settle);
  const gap=.955+hash(p.id+157)*.035,tone=.76+hash(p.id+7)*.25,offset=hash(p.id+3)*9;
  const rim=piece.map(([x,z])=>[cx+(x-cx)*gap,h-.018,cz+(z-cz)*gap]);
  const top=piece.map(([x,z])=>[cx+(x-cx)*(gap-.025),h,cz+(z-cz)*(gap-.025)]);
  for(let i=0;i<piece.length;i++){
   const j=(i+1)%piece.length;
   // Clockwise in the X/Z plane is upward-facing in Three.js.
   triangle([cx,h,cz],top[j],top[i],tone,offset);
   triangle(top[i],top[j],rim[i],tone*.92,offset);triangle(top[j],rim[j],rim[i],tone*.92,offset);
   triangle(rim[i],rim[j],[rim[i][0],-.07,rim[i][2]],tone*.84,offset);
   triangle(rim[j],[rim[j][0],-.07,rim[j][2]],[rim[i][0],-.07,rim[i][2]],tone*.84,offset);
  }
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geometry.computeVertexNormals();
 const indexed=mergeVertices(geometry);geometry.dispose();indexed.userData={stones,missing};return indexed;
}

export function sadHillArenaSoil(){
 const g=new THREE.CircleGeometry(15.35,128);g.rotateX(-Math.PI/2);
 const a=g.attributes.position,u=g.attributes.uv;
 for(let i=0;i<a.count;i++){
  let x=a.getX(i),z=a.getZ(i);const r=Math.hypot(x,z);
  if(r>1){const edge=(15.5-sadHillArenaWear(x,z)*.85)/r;x*=edge;z*=edge;}
  a.setXYZ(i,x,.061,z);u.setXY(i,x*.44,z*.44);
 }g.computeVertexNormals();return g;
}
