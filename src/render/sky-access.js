import {DataTexture,LinearFilter,RGBAFormat,Vector3} from 'three';
import {abs,float,max,positionWorld,smoothstep,texture} from 'three/tsl';
import {live} from './surface-nodes.js';

// A metre per texel, snapped to the survey lattice. R is occlusion by walls,
// G by foliage, B stores receiver elevation. No additional scene render.
// All stamps use a maximum, so ordering and duplicate roots do not matter.
const span=192,half=span/2,fade=74;
export function createSkyAccess(){
 const pixels=new Uint8Array(span*span*4);
 const map=new DataTexture(pixels,span,span,RGBAFormat);
 map.name='Roadside sky visibility';map.magFilter=map.minFilter=LinearFilter;map.needsUpdate=true;
 const center={value:new Vector3()};
 let revision,started=false;
 const nearby=new Set();
 function update(world,{x,y,z}){
  const cx=16*Math.round(x/16),cz=16*Math.round(z/16),cy=8*Math.round(y/8);
  const pos=center.value;
  const sameCell=started&&cx===pos.x&&cz===pos.z&&cy===pos.y;
  if(sameCell&&revision===world.streamRevision)return false;
  const groups=[];
  let changed=false;
  for(const {group} of world.chunks.values()){
   const p=group.position;
   if(Math.abs(p.x-cx)>half+48||Math.abs(p.z-cz)>half+48)continue;
   groups.push(group);
   if(!nearby.has(group))changed=true;
  }
  revision=world.streamRevision;
  if(sameCell&&!changed&&nearby.size===groups.length)return false;
  nearby.clear();
  started=true;pos.set(cx,cy,cz);pixels.fill(0);
  function stamp(x,z,elevation,a,b,angle,reach,amount,channel){
   const dx=x-cx+half-.5,dz=z-cz+half-.5;
   if(!Number.isFinite(dx+dz+elevation+a+b+angle+reach)||Math.abs(elevation-cy)>62)return;
   const c=Math.cos(angle),s=Math.sin(angle);
   const rx=Math.abs(c)*a+Math.abs(s)*b+reach,rz=Math.abs(s)*a+Math.abs(c)*b+reach;
   const i0=Math.max(0,Math.ceil(dx-rx)),i1=Math.min(span-1,Math.floor(dx+rx));
   const j0=Math.max(0,Math.ceil(dz-rz)),j1=Math.min(span-1,Math.floor(dz+rz));
   const h=Math.round((elevation-cy)*2)+128;
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const u=i-dx,v=j-dz;
    const ex=Math.max(0,Math.abs(c*u-s*v)-a),ez=Math.max(0,Math.abs(s*u+c*v)-b);
    const t=1-(ex*ex+ez*ez)/(reach*reach);
    if(t<=0)continue;
    const k=(j*span+i)*4,weight=Math.round(amount*t*t);
    if(weight>0){
     if(weight>pixels[k+channel])pixels[k+channel]=weight;
     if(weight>pixels[k+3]||(weight===pixels[k+3]&&Math.round(h*weight/255)>pixels[k+2])){pixels[k+2]=Math.round(h*weight/255);pixels[k+3]=weight;}
    }
   }
  }
  for(const l of world.county?.districts?.within(cx,cz,half+24,true)??[]){
   const reach=Math.min(19,Math.max(5,l.height*.95));
   stamp(l.x,l.z,l.y,l.width*.5,l.depth*.5,l.angle,reach,Math.min(175,85+l.height*5),0);
  }
  for(const group of groups){
   nearby.add(group);
   for(const t of group.userData.trees??[]){
    const height=t.height??10*t.scale;
    const radius=Math.min(11,Math.max(2.2,height*(t.conifers>.65?.31:.41)*(t.canopySpread??1)));
    stamp(t.wx,t.wz,t.y,0,0,0,radius,125,1);
   }
  }
  map.needsUpdate=true;
  return true;
 }
 const delta=positionWorld.sub(live(center,'vec3'));
 const sample=texture(map,delta.xz.div(span).add(.5)).level(0);
 // Don't project a ground shadow onto a bridge, cliff or higher switchback.
 const level=abs(delta.y.sub(sample.b.mul(255).div(max(sample.a,1/255)).sub(128).mul(.5)));
 const influence=float(1).sub(smoothstep(fade,half,max(abs(delta.x),abs(delta.z))))
   .mul(float(1).sub(smoothstep(1.5,5,level)));
 const occlusion=sample.r.add(sample.g.mul(float(1).sub(sample.r))).mul(influence);
 return {map,update,occlusion};
}
