import {Float32BufferAttribute} from 'three';

export const MAX_MARKING_RASTER_PAD=1;
export function markingBounds(geometry){
 geometry.computeBoundingSphere();geometry.boundingSphere.radius+=MAX_MARKING_RASTER_PAD;return geometry;
}

// A narrow strip carries its physical width and local cross-road direction.
// The shader expands raster coverage only; road/collision geometry is untouched.
export function markingCoordinates(geometry,frame,ox=0,oz=0){
 const p=geometry.attributes.position,span=new Float32Array(p.count*2),across=new Float32Array(p.count*3);
 const a=frame[0].map((v,k)=>(v+frame[1][k])*.5),b=frame[2].map((v,k)=>(v+frame[3][k])*.5);
 const dx=b[0]-a[0],dz=b[2]-a[2],den=dx*dx+dz*dz||1;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)+ox,y=p.getY(i),z=p.getZ(i)+oz,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/den));
  const left=frame[0].map((v,k)=>v+(frame[2][k]-v)*t),right=frame[1].map((v,k)=>v+(frame[3][k]-v)*t);
  const cross=right.map((v,k)=>v-left[k]),width=Math.hypot(...cross)||1;
  const n=cross.map(v=>v/width),offset=(x-left[0])*n[0]+(y-left[1])*n[1]+(z-left[2])*n[2];
  span.set([offset,width],i*2);across.set(n,i*3);
 }
 geometry.setAttribute('stripeSpan',new Float32BufferAttribute(span,2));geometry.setAttribute('stripeAcross',new Float32BufferAttribute(across,3));
 return geometry;
}
export function ribbonMarkingCoordinates(geometry){
 const p=geometry.attributes.position,span=new Float32Array(p.count*2),across=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i+=2){
  const n=[p.getX(i+1)-p.getX(i),p.getY(i+1)-p.getY(i),p.getZ(i+1)-p.getZ(i)],width=Math.hypot(...n)||1;
  for(let j=0;j<2;j++){span.set([j*width,width],(i+j)*2);across.set(n.map(v=>v/width),(i+j)*3);}
 }
 geometry.setAttribute('stripeSpan',new Float32BufferAttribute(span,2));geometry.setAttribute('stripeAcross',new Float32BufferAttribute(across,3));return geometry;
}
// All paint in a batch needs the same attributes. Arrows, posts and broad
// areas keep ordinary rasterization (zero width disables expansion/coverage).
export function ensureMarkingAttributes(geometry){
 for(const [name,size] of [['stripeSpan',2],['stripeAcross',3]])if(!geometry.hasAttribute(name))geometry.setAttribute(name,new Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*size),size));
 return geometry;
}

// Clip a four-metre dash every twelve metres in road station space. A cell
// boundary (or the boundary between streamed tiles) cannot stretch the paint.
export function* laneDashes(start, end) {
 const length=end-start;
 if(!(length>0))return;
 for(let s=Math.floor(start/12)*12;s<end;s+=12){
   const a=Math.max(start,s),b=Math.min(end,s+4);
   if(b-a>.001)yield [(a-start)/length,(b-start)/length];
 }
}

// A pair of weathered parking dividers on the level-width part of the
// viewing strip. Use the actual apron, including its slope and crossfall.
// No paint extends onto the taper or the running lane.
export function parkingDivider({turnout}) {
 if(!turnout?.parking||turnout.weights.some(w=>w!==1))return null;
 const [a,b,c,d]=turnout.apron;
 const point=(t,u)=>a.map((v,i)=>{
  const near=v+(b[i]-v)*u,far=c[i]+(d[i]-c[i])*u;
  return near+(far-near)*t+(i===1?.019:0);
 });
 return [point(.11,.135),point(.11,.173),point(.86,.78),point(.86,.818)];
}

export function noPassingZone(cell) {
 if(cell.centerMarking==='double-yellow')return true;
 if(!cell.county||cell.width<7.5||cell.laneLayout==='slip'||cell.role==='fork')return false;
 // Keep passing clear of bridges, blind bends and sharp curves.
 if(cell.structure==='deck')return true;
 if(!['county','coast','arterial','highway'].includes(cell.role))return false;
 const [a,b,c,d]=cell.markingPoints||cell.points;
 const dx=a[0]-b[0],dz=a[2]-b[2],ex=c[0]-d[0],ez=c[2]-d[2];
 const angle=Math.abs(Math.atan2(dx*ez-dz*ex,dx*ex+dz*ez));
 return angle*325>cell.toS-cell.fromS;
}
