import * as THREE from 'three';
import {journeyRoadCells,nearestJourney,sampleJourney} from './authored-journeys.js';

// Reuses the open-main-gate / closed-side-boundary language of the inspected
// campus-reference.jpg and the 2026-11-01 restricted-lighting concept
// exec-967e0dcd-5d93-407b-85fc-21bb8c7409f2.png. Geometry is real, batched into
// the existing weathered materials; no fence texture or light is allocated.
const FRONTS={keeper_pier:-100,north_observatory:-100,last_mile_overlook:-82,reservoir_steps:-112,orchard_screen:-92,departure_court:-82,relay_garden:-100,blue_hour_lido:-72,echo_underpass:-88,winter_conservatory:-92};
const LIMIT=11,HEIGHT=2.7,ENTRY_LENGTH=19.2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function* buildCampusAccessSteps(spec,t){
 const {root,plan,world,colliders,add,metal,concrete,dark,red,ink}=t;
 const deferGeometry=t.deferGeometry||((factory,m)=>add(factory(),m));
 const start=colliders.length;
 const access={version:1,fences:[],grounding:[],colliderIndices:[],closedGate:null,entry:null};
 root.userData.campusAccess=access;
 const rotate=(q,u,v)=>({x:q.x+q.tz*u+q.tx*v,z:q.z-q.tx*u+q.tz*v});
 const ground=(x,z)=>{
  if(!plan.journey)return 0;
  const c=plan.c??Math.cos(plan.angle||0),s=plan.s??Math.sin(plan.angle||0);
  return world.groundHeightAt((plan.x||0)+x*c+z*s,(plan.z||0)-x*s+z*c)-(plan.y||0);
 };
 function box(x,y,z,w,h,d,m=metal,angle=0,hit=false){
  deferGeometry(()=>{const g=new THREE.BoxGeometry(w,h,d);if(angle)g.rotateY(angle);g.translate(x,y,z);return g;},m);
  if(hit){const index=colliders.length;colliders.push({center:[x,y,z],halfExtents:[w/2,h/2,d/2],...(angle?{rotationY:angle}:{})});access.colliderIndices.push(index);return index;}
 }
 // Both faces are explicit, so a wire has the same appearance from inside and
 // outside without changing the shared metal material's culling/render state.
 function strip(a,b,width,n){
  a=[...a];b=[...b];n=[...n];deferGeometry(()=>{
  const delta=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),side=delta.clone().cross(new THREE.Vector3(...n)).normalize().multiplyScalar(width/2);
  const p=[...a.map((v,i)=>v-side.getComponent(i)),...a.map((v,i)=>v+side.getComponent(i)),...b.map((v,i)=>v-side.getComponent(i)),...b.map((v,i)=>v+side.getComponent(i))];
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...p,...p],3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute([...Array(4).fill(n).flat(),...Array(4).fill(n.map(v=>-v)).flat()],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1,0,0,1,0,0,1,1,1],2));
  g.setIndex([0,1,2,2,1,3,4,6,5,6,7,5]);return g;},metal);
 }
 const fallbackPoints=()=>{
  const through=spec.campus?.through||[[0,-60]],first=through[0];
  return [[first[0],first[1]-Math.max(spec.depth,160)],...through];
 };
 function road(x,z){
  if(plan.journey)return nearestJourney(plan,x,z);
  let best=null;const pts=fallbackPoints();
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz;
   const u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(den||1),0,1),qx=a[0]+dx*u,qz=a[1]+dz*u,distance=Math.hypot(qx-x,qz-z);
   if(!best||distance<best.distance)best={x:qx,z:qz,y:plan.y||0,width:8,distance};
  }
  return best;
 }
 function clear(x,z,margin=2){const q=road(x,z);return !q||q.distance>=q.width/2+margin;}
 function lowOverlap(x,z,padding=.6){
  return colliders.slice(0,start).some(b=>{
   if(b.center[1]-b.halfExtents[1]>5.5||b.center[1]+b.halfExtents[1]<.3)return false;
   const c=Math.cos(b.rotationY||0),s=Math.sin(b.rotationY||0),dx=x-b.center[0],dz=z-b.center[2];
   return Math.abs(c*dx-s*dz)<b.halfExtents[0]+padding&&Math.abs(s*dx+c*dz)<b.halfExtents[2]+padding;
  });
 }
 function* gateCandidate(){
  if(!plan.journey){const p=spec.campus.through[0];return{x:p[0],z:p[1]-40,y:plan.y||0,tx:0,tz:1,width:8,halfSpan:6.5};}
  // The inspection canopy spans the straight east service lane at the
  // instrument hall. Leave the western summit road open to the rotunda.
  if(plan.headland==='meridian')return{...road(98,-117),x:98,z:-117,tx:0,tz:1,halfSpan:6.5};
  const edge=plan.journey.edges.find(e=>e.id==='main'),target=FRONTS[spec.id]-12,candidates=[];
  // A straight can still carry the end of a bend rail. Place the whole
  // checkpoint, including its own side barriers, clear of those runs.
  const first=Math.max(15,edge.length-240),half=ENTRY_LENGTH/2;
  const rails=journeyRoadCells(plan).filter(c=>c.edge==='main'&&c.toS>first-half&&c.rails.some(Boolean));
  for(let s=first;s<edge.length-15;s+=3){
   yield;
   if(rails.some(c=>c.toS>s-half&&c.fromS<s+half))continue;
   const q=sampleJourney(plan,'main',s/edge.length),a=sampleJourney(plan,'main',(s-10)/edge.length),b=sampleJourney(plan,'main',(s+10)/edge.length);
   // The harbour approaches the quay from its side. Its straight entry lies
   // just outside the old front-only gate search; keep all clearance checks.
   const entryExtent=spec.width/2+(spec.id==='keeper_pier'?10:-10);
   if(q.structure!=='ground'||a.tx*b.tx+a.tz*b.tz<.998||Math.abs(q.x)>entryExtent)continue;
   // A coastal main/exit pair can run beside each other. In that case a wider
   // checkpoint covers both existing roads; never put a standard-width post
   // or folded gate into the neighbouring lane just to force an entry here.
   for(const halfSpan of [6.5,9.5,12.5,15.5,18.5]){
    if([-1,1].some(side=>[-9,-7.5,0,7.5,9].some(v=>{const p=rotate(q,side*halfSpan,v);return lowOverlap(p.x,p.z,.9)||!clear(p.x,p.z,1.5);})))continue;
    const score=Math.abs(q.z-target)+Math.abs(q.x)*.045+(halfSpan-6.5)*2;
    candidates.push({...q,score,halfSpan});break;
   }
  }
  return candidates.sort((a,b)=>a.score-b.score)[0]||null;
 }
 const entry=yield* gateCandidate();
 if(entry){
  const q=entry,halfSpan=q.halfSpan||6.5,roofWidth=halfSpan*2+2.7,angle=Math.atan2(q.tx,q.tz),roadY=q.y-(plan.y||0);
  const beamDepth=halfSpan>8?Math.max(.75,roofWidth*.03):.35,beamDrop=halfSpan>8?.15:.3,underBeam=beamDrop+beamDepth/2;
  const levels=[-10,0,10].map(v=>{const p=rotate(q,0,v);return (road(p.x,p.z)?.y??q.y)-(plan.y||0);});
  const roofBottom=Math.max(roadY,...levels)+6.375+underBeam;
  for(const side of [-1,1]){
   yield;
   const u=side*halfSpan,ends=[];
   for(const v of [-7.5,7.5]){yield;const p=rotate(q,u,v);ends.push({...p,y:ground(p.x,p.z)});}
   for(const p of ends){
    access.grounding.push({x:p.x,y:p.y,z:p.z,support:'terrain'});box(p.x,p.y+.16,p.z,1.1,.32,1.1,concrete,angle);
    box(p.x,(p.y+roofBottom)/2,p.z,.40,roofBottom-p.y,.40,metal,angle);
   }
   const center=rotate(q,u,0),minY=Math.min(...ends.map(p=>p.y));
   // Two support/guardrail bands represent the posts, folded-open gate leaves
   // and rail beneath them; no individual wire/post creates a physics body.
   const index=colliders.length;
   colliders.push({center:[center.x,(minY+roofBottom)/2,center.z],halfExtents:[.825,(roofBottom-minY)/2,9.3],rotationY:angle});
   access.colliderIndices.push(index);access.entrySideBands??=[];access.entrySideBands.push(index);
   // The broad collision bands represent the actual support/rail geometry
   // built below; they do not add a rendered solid wall.
   const railP=rotate(q,side*(halfSpan-.6),0),railY=roadY+.86;
   box(railP.x,railY,railP.z,.18,.30,18.4,metal,angle);
   for(const v of [-8,-4,0,4,8]){const p=rotate(q,side*(halfSpan-.6),v),y=ground(p.x,p.z);box(p.x,y+.44,p.z,.13,.88,.13,metal,angle);}
   const n=[q.tz,0,-q.tx];
   for(const h of [.50,1.02,1.54,2.06,2.58]){
    const a=rotate(q,side*(halfSpan+.68),-6),b=rotate(q,side*(halfSpan+.68),0);strip([a.x,roadY+h,a.z],[b.x,roadY+h,b.z],.025,n);
   }
   for(let v=-6;v<=0;v+=.65){const p=rotate(q,side*(halfSpan+.68),v);strip([p.x,roadY+.25,p.z],[p.x,roadY+2.7,p.z],.025,n);}
   const lamp=rotate(q,side*halfSpan,-7.65);box(lamp.x,roofBottom-.7,lamp.z,.28,.54,.30,red,angle);
  }
  // Genuine open-sided covered lane, with a separate overhead collision slab.
  box(q.x,roofBottom+.18,q.z,roofWidth,.36,ENTRY_LENGTH,metal,angle,true);
  box(q.x,roofBottom-.04,q.z,roofWidth-.8,.08,18.5,dark,angle);
  for(let v=-8;v<=8;v+=4){const p=rotate(q,0,v);box(p.x,roofBottom-beamDrop,p.z,roofWidth-1.1,beamDepth,.18,metal,angle);}
  for(const v of [-8,8]){const p=rotate(q,0,v);box(p.x,roofBottom+.45,p.z,roofWidth+.3,.34,.25,metal,angle);}
  const header=rotate(q,0,-9.64);box(header.x,roofBottom+.18,header.z,roofWidth-.4,.30,.08,dark,angle);
  // Small weathered inspection stripes on the trim, well above vehicle space.
  for(let u=-(halfSpan-1);u<=halfSpan-1;u+=1){const p=rotate(q,u,-9.70);box(p.x,roofBottom+.18,p.z,.48,.18,.04,ink,angle);}
  access.entry={x:q.x,z:q.z,tx:q.tx,tz:q.tz,roadY,roofBottom,halfSpan,beamDepth,clearWidth:halfSpan*2-1.65,headroom:roofBottom-underBeam-Math.max(...levels),length:ENTRY_LENGTH};
 }

 // Front security wings and their returns make a controlled precinct rather
 // than a border across the entire map. Every real road gets a wide opening.
 const front=FRONTS[spec.id],extent=Math.min(spec.width/2-10,spec.id==='north_observatory'?100:112),returnLength=spec.id==='north_observatory'?12:24;
 const lines=[[-extent,front,extent,front],[-extent,front,-extent,front+returnLength],[extent,front,extent,front+returnLength]];
 const candidates=[];
 for(const line of lines){
  const [x0,z0,x1,z1]=line,length=Math.hypot(x1-x0,z1-z0),count=Math.ceil(length/1.25);let run=null;
  for(let i=0;i<count;i++){
   if(i%8===0)yield;
   const u0=i/count,u1=(i+1)/count,a={x:x0+(x1-x0)*u0,z:z0+(z1-z0)*u0},b={x:x0+(x1-x0)*u1,z:z0+(z1-z0)*u1};
   const safe=[a,b,{x:(a.x+b.x)/2,z:(a.z+b.z)/2}].every(p=>clear(p.x,p.z,2.25)&&!lowOverlap(p.x,p.z,.15));
   if(safe){if(!run)run={a,b,front:z0===z1};else run.b=b;}
   if((!safe||i===count-1)&&run){if(Math.hypot(run.b.x-run.a.x,run.b.z-run.a.z)>5)candidates.push(run);run=null;}
  }
 }
 // Reserve two bodies for hall-side equipment cages when applicable. Fences
 // are omitted as whole runs if needed; collision never bridges a road gap.
 const hallBodies=spec.campus?.hall?2:0,available=LIMIT-(colliders.length-start)-hallBodies;
 const selected=candidates.sort((a,b)=>Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z)-Math.hypot(a.b.x-a.a.x,a.b.z-a.a.z)).slice(0,available);
 const longestFront=selected.filter(r=>r.front).sort((a,b)=>Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z)-Math.hypot(a.b.x-a.a.x,a.b.z-a.a.z))[0];

 function* fence(run,{hall=false,closed=false}={}){
  const {a,b}=run,length=Math.hypot(b.x-a.x,b.z-a.z),tx=(b.x-a.x)/length,tz=(b.z-a.z)/length,n=[-tz,0,tx],angle=Math.atan2(tx,tz);
  const count=Math.max(1,Math.ceil(length/6)),points=[];
  for(let i=0;i<=count;i++){
   yield;
   const p={x:a.x+(b.x-a.x)*i/count,z:a.z+(b.z-a.z)*i/count};p.y=hall ? .06 : ground(p.x,p.z);points.push(p);
   access.grounding.push({x:p.x,y:p.y,z:p.z,support:hall?'hall-floor':'terrain'});box(p.x,p.y+HEIGHT/2,p.z,.10,HEIGHT,.10,metal);box(p.x,p.y+.06,p.z,.28,.12,.28,concrete);
  }
  for(let i=1;i<points.length;i++){
   yield;
   const p=points[i-1],q=points[i],span=length/count;
   for(const h of [.43,1.0,1.57,2.14,HEIGHT])strip([p.x,p.y+h,p.z],[q.x,q.y+h,q.z],.023,n);
   for(let s=.65;s<span;s+=.65){const u=s/span,x=p.x+(q.x-p.x)*u,z=p.z+(q.z-p.z)*u,y=p.y+(q.y-p.y)*u;strip([x,y+.08,z],[x,y+HEIGHT,z],.022,n);}
   // A narrow intermediate upright keeps the long wire panels believable.
   const mx=(p.x+q.x)/2,mz=(p.z+q.z)/2,my=hall ? .06 : ground(mx,mz);strip([mx,my,mz],[mx,my+HEIGHT,mz],.055,n);
  }
  const minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
  const index=colliders.length;colliders.push({center:[(a.x+b.x)/2,(minY+maxY+HEIGHT)/2,(a.z+b.z)/2],halfExtents:[.10,(maxY-minY+HEIGHT)/2,length/2],rotationY:angle});access.colliderIndices.push(index);
  const item={a:[a.x,a.z],b:[b.x,b.z],length,hall,colliderIndex:index};access.fences.push(item);
  if(closed){
   const desired={x:-28,z:front},projection=clamp(((desired.x-a.x)*tx+(desired.z-a.z)*tz),4,length-4),x=a.x+tx*projection,z=a.z+tz*projection,y=ground(x,z);
   // A locked service gate remains in the solid fence wing, not across any
   // navigable road. Two leaves, centre latch and striped red plates read closed.
   for(const u of [-3.2,0,3.2])box(x+tx*u,y+1.38,z+tz*u,.13,2.76,.13,metal);
   for(const h of [.15,2.65])box(x,y+h,z,6.5,.12,.12,metal,Math.atan2(-tz,tx));
   for(const side of [-1,1]){
    const cx=x+tx*side*1.65,cz=z+tz*side*1.65;box(cx,y+1.5,cz,.14,.65,1.15,red,angle);
    for(const v of [-.32,0,.32])box(cx+tx*v,y+1.5,cz+tz*v,.17,.48,.035,ink,Math.atan2(-tz,tx));
   }
   access.closedGate={x,z,width:6.5,colliderIndex:index};
  }
 }
 for(const run of selected)yield* fence(run,{closed:run===longestFront});
 const hall=spec.campus?.hall;
 if(hall){
  const cageLength=spec.id==='north_observatory'?30:42;
  for(const side of [-1,1])yield* fence({a:{x:hall.x+side*6.8,z:hall.front+12},b:{x:hall.x+side*6.8,z:Math.min(hall.back-12,hall.front+12+cageLength)}},{hall:true});
 }
 access.newColliderCount=colliders.length-start;
}
