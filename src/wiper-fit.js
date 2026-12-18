import * as THREE from 'three';
import {maxSweep,blades} from './wiper-drive.js';

// Keep the uploaded arms, joints and rubber. Project the actual front-glass
// triangles onto the raked pane and follow their depth along the sweep.
export function paneDepth(geometry,frame){
  const center=new THREE.Vector3().fromArray(frame.center);
  const [u,v,n]=[frame.u,frame.v,frame.normalOut].map(a=>new THREE.Vector3().fromArray(a));
  const attr=geometry.getAttribute('glassPosition')||geometry.getAttribute('position');
  const p=new THREE.Vector3(),vertices=[];
  for(let i=0;i<attr.count;i++){
    p.fromBufferAttribute(attr,i).sub(center);
    vertices.push({x:p.dot(u),y:p.dot(v),z:p.dot(n)});
  }
  const index=geometry.index,triangles=[];
  for(let i=0;i<(index?.count??attr.count);i+=3){
    const [a,b,c]=[i,i+1,i+2].map(k=>vertices[index?index.getX(k):k]);
    if([a,b,c].some(q=>Math.abs(q.z)>.051))continue;
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-7)continue;
    triangles.push({a,b,c,dx,dy,ex,ey,det});
  }
  if(!triangles.length)return null;
  return (x,y)=>{
    let best=Infinity,z=0;
    for(const {a,b,c,dx,dy,ex,ey,det} of triangles){
      const s=((x-a.x)*ey-(y-a.y)*ex)/det,t=((y-a.y)*dx-(x-a.x)*dy)/det;
      const error=Math.max(-s,-t,s+t-1,0);
      if(error>=best)continue;
      best=error;z=a.z+s*(b.z-a.z)+t*(c.z-a.z);
      if(!error)break;
    }
    return z;
  };
}

export function fitBlade(mesh,id,frame,pivot,depth){
  if(!mesh||!depth||!blades[id])return null;
  const geometry=mesh.geometry,pos=geometry.getAttribute('position');
  const [u,v,n]=[frame.u,frame.v,frame.normalOut].map(a=>new THREE.Vector3().fromArray(a));
  const p=new THREE.Vector3(),origin=pivot.clone().sub(new THREE.Vector3().fromArray(frame.center));
  const px=origin.dot(u),py=origin.dot(v),pz=origin.dot(n);
  const blade=blades[id],c=Math.cos(blade.base),s=Math.sin(blade.base);
  const steps=64,clearance=new Float32Array(pos.count*(steps+1));
  const rest=new Float32Array(pos.count*3),colors=new Float32Array(rest.length);
  // These are fitted to the two original rubber edges in the source mesh.
  // Keep the linkage above each rubber and taper only the wiping lip.
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i);
    const r=p.length(),height=p.dot(n)+pz,along=p.dot(u)*c+p.dot(v)*s;
    const cross=p.dot(v)*c-p.dot(u)*s-blade.offset;
    const toe=id===0?.0229+.010*along:.039-.092*along;
    const above=height-toe;
    const edge=along>.145&&Math.abs(cross)<.009&&above<.008;
    const shade=edge?.012:above>.016?.042:.024;
    colors.set([shade*.91,shade*.96,shade],i*3);
    if(edge)p.addScaledVector(u,s*cross*.58).addScaledVector(v,-c*cross*.58);
    p.toArray(rest,3*i);
    const x=p.dot(u),y=p.dot(v),follow=THREE.MathUtils.smoothstep(r,.04,.15);
    const gap=edge?Math.max(.0008,above+.001):Math.max(.004,above+.001);
    for(let j=0;j<=steps;j++){
      const angle=maxSweep*j/steps,cs=Math.cos(angle),sn=Math.sin(angle);
      const glass=depth(px+x*cs-y*sn,py+x*sn+y*cs);
      clearance[j*pos.count+i]=(glass+gap-height)*follow;
    }
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  pos.setUsage(THREE.DynamicDrawUsage);
  let previous=-1;
  return angle=>{
    if(angle===previous)return;
    previous=angle;
    const a=THREE.MathUtils.clamp(angle/maxSweep,0,1)*steps,k=Math.min(steps-1,Math.floor(a)),offset=k*pos.count;
    for(let i=0;i<pos.count;i++){
      const h=THREE.MathUtils.lerp(clearance[offset+i],clearance[offset+pos.count+i],a-k);
      pos.setXYZ(i,rest[3*i]+n.x*h,rest[3*i+1]+n.y*h,rest[3*i+2]+n.z*h);
    }
    pos.needsUpdate=true;
  };
}
