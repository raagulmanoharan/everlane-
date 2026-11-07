import * as THREE from 'three';
import {buildCampusLighting} from './campus-lighting-details.js';
import {buildCampusAccessSteps} from './campus-access-details.js';
import {finishBuild} from './cooperative.js';

// Authored after inspecting the 2026-11-01 connected-campus ImageGen reference
// exec-5b7e2c34-8f30-46b0-b42d-f913140e0a3a.png. All dimensions are metres.
// These are abandoned engineering installations, not random obstacle scatter.
// The ten-metre vehicle corridor remains clear through every assembly hall.
export function buildCampusDetails(spec,t){
 return finishBuild(buildCampusDetailsSteps(spec,t));
}
export function* buildCampusDetailsSteps(spec,t){
 const {root,box,beam,cylinder,add,solid,rail,door,footprint,hatch,lamp,light,concrete,pale,metal,silver,dark,red,blue,amber,cyan,ink,copper,glass,pavement}=t;
 const deferGeometry=t.deferGeometry||((factory,m)=>add(factory(),m));
 const TAU=Math.PI*2;
 function hoop(x,y,z,r,tube=.12,m=metal,axis='z',segments=32){
  deferGeometry(()=>{const g=new THREE.TorusGeometry(r,tube,5,segments);if(axis==='y')g.rotateX(Math.PI/2);if(axis==='x')g.rotateY(Math.PI/2);g.translate(x,y,z);return g;},m);
 }
 function horizontalTank(x,y,z,r,length){
  deferGeometry(()=>{const g=new THREE.CylinderGeometry(r,r,length,28);g.rotateX(Math.PI/2);g.translate(x,y,z);return g;},silver);
  for(const dz of [-length/2,length/2]){
   deferGeometry(()=>{const cap=new THREE.SphereGeometry(r,24,12);cap.scale(1,1,.26);cap.translate(x,y,z+dz);return cap;},metal);hoop(x,y,z+dz,r+.15,.18,silver);
   for(let i=0;i<16;i++){const a=i*TAU/16;box(x+Math.cos(a)*(r+.14),y+Math.sin(a)*(r+.14),z+dz,.16,.16,.24,dark);}
  }
  const cradleBottom=y-r*1.01,pedestalHeight=Math.max(.35,cradleBottom+.15);
  for(const dz of [-length*.28,length*.28]){box(x,pedestalHeight/2,z+dz,r*2+1.4,pedestalHeight,2.4,concrete);box(x,y-r*.75,z+dz,r*2+.4,r*.52,1.7,metal);}
  solid(x,y*.6,z,r*2+1.2,y*1.2+r,length+2);
 }
 function valve(x,y,z,r=.65){
  hoop(x,y,z,r,.07,red);for(let i=0;i<4;i++){const a=i*TAU/4;beam([x,y,z],[x+Math.cos(a)*r,y+Math.sin(a)*r,z],.035,red);}beam([x,y,z+.03],[x,y,z+.42],.09,silver,8);
 }
 function cabinet(x,z,width=2.4,height=3.2){
  box(x,height/2,z,width,height,1.3,blue);box(x,height-.18,z,width+.12,.16,1.45,metal);
  for(const xx of [-.26,.26])box(x+xx*width,height*.5,z-.68,.025,height-.42,.035,silver);
  box(x,height*.72,z-.69,width*.65,.45,.06,dark);
  for(let k=0;k<5;k++)box(x-width*.28+k*width*.14,height*.72,z-.73,.09,.14,.03,k===3?amber:metal);
  for(let k=0;k<8;k++)box(x,height*.28+k*.09,z-.70,width*.68,.035,.035,dark);
  box(x+width*.31,height*.49,z-.74,.06,.32,.06,silver);
 }
 function cableTray(x,y,z,length){
  for(const dx of [-.45,.45])box(x+dx,y,z,.06,.14,length,metal);
  for(let dz=-length/2;dz<length/2;dz+=1.1)box(x,y,z+dz,.93,.045,.06,silver);
  for(const dx of [-.22,0,.22])beam([x+dx,y+.08,z-length/2],[x+dx,y+.08,z+length/2],.045,dark,5);
 }
 function serviceStairs(x,z,height=8,width=2.5){
  const n=30,tread=.35,rise=height/n;
  // Personnel stair on an equipment side; never a vehicle route.
  for(let i=0;i<n;i++)box(x,(i+1)*rise-.08,z+i*tread,width,.16,tread+.04,metal);
  for(const side of [-1,1]){beam([x+side*width/2,.2,z],[x+side*width/2,height,z+n*tread],.11,metal);beam([x+side*(width/2+.10),1.2,z],[x+side*(width/2+.10),height+1,z+n*tread],.045,ink);}
 }
 function instrumentHall(h,kind){
  const {x,z,width:w,depth:d,height:H,portalWidth:pw,portalHeight:ph}=h,L=x-w/2,R=x+w/2,F=z-d/2,B=z+d/2;
  // A genuine shell: the long sides are closed, both vehicle portals are open.
  // Collider bands include the structural column bases without dozens of bodies.
  box(x,-.04,z,w,.14,d,concrete,true);footprint(10,d+.5,x,z,pavement);
  for(const s of [-1,1]){
   const xx=x+s*(w/2-.6);box(xx,2,z,1.2,4,d,concrete);
   box(xx,H-3,z,1.2,6,d,pale);solid(xx-s*.65,H/2,z,2.6,H,d);
   const glazingBottom=4.8,glazingTop=H-6.2,glazingHeight=glazingTop-glazingBottom,glazingY=(glazingBottom+glazingTop)/2;
   box(xx-s*.66,H-3.3,z,.08,5,d-2,dark);
   for(let zz=F+6;zz<B;zz+=12){
    box(xx-s*.4,H/2,zz,1.25,H,1.2,concrete);box(xx-s*.25,.22,zz,2.1,.44,2.3,concrete);
    box(xx,glazingY,zz+.8,.18,glazingHeight,10.3,glass);for(let y=5;y<glazingTop;y+=4)box(xx-s*.11,y,zz+.8,.12,.10,10.5,metal);
    for(const dz of [-3,0,3])box(xx-s*.12,glazingY,zz+dz,.13,glazingHeight,.10,metal);
   }
   cableTray(xx-s*2.0,13.5,z,d-5);
   for(const yy of [5.5,6.1,6.7])beam([xx-s*.9,yy,F+3],[xx-s*.9,yy,B-3],.13,metal,8);
  }
  for(const zz of [F,B]){
   const wing=(w-pw)/2;
   for(const s of [-1,1])box(x+s*(pw/2+wing/2),H/2,zz,wing,H,1.25,concrete,true);
   box(x,(H+ph)/2,zz,w,H-ph,1.25,pale,true);
   box(x,(H+ph)/2,zz===F?zz+.67:zz-.67,w-.3,H-ph-.2,.08,dark);
   for(const s of [-1,1]){box(x+s*(pw/2+.25),ph/2,zz-.70,.18,ph,.18,silver);box(x+s*(pw/2+.8),.4,zz-1.0,.7,.8,.7,ink);}
   beam([x-pw/2,ph+.6,zz-.25],[x+pw/2,ph+.6,zz-.25],.34,blue,12);
   for(let y=ph+2;y<H-2;y+=3.2)box(x,y,zz-.68,w-4,.13,.16,metal);
  }
  box(x,H+.28,z,w+1.6,.65,d+1.6,metal,true);
  box(x,H-.12,z,w-.6,.12,d-.6,dark);
  for(let zz=F+6;zz<B;zz+=12){
   beam([L+1,H-1.0,zz],[R-1,H-1.0,zz],.22,metal,6);
   beam([L+1,H-3.5,zz],[R-1,H-3.5,zz],.12,metal,6);
   for(let xx=L+1;xx<R-2;xx+=5){beam([xx,H-1,zz],[Math.min(xx+5,R-1),H-3.5,zz],.075,metal);beam([xx,H-3.5,zz],[Math.min(xx+5,R-1),H-1,zz],.075,metal);}
   box(x,H+.65,zz,w*.58,.14,1.4,glass);
  }
  // Crane rails run above the side banks; the hoist never hangs into car space.
  const craneZ=z+12;
  for(const s of [-1,1])box(x+s*(w/2-3),H-5,z,.4,.65,d-4,metal);
  box(x,H-5,craneZ,w-5,1.5,2.0,ink);box(x+3,H-6.3,craneZ,3.4,1.1,3,metal);
  const hookY=Math.max(ph+1.7,H-16);
  for(const dx of [2.5,3.5])beam([x+dx,H-6.5,craneZ],[x+dx,hookY+.5,craneZ],.035,dark,5);
  hoop(x+3,hookY,craneZ,.5,.12,metal);
  // A raised inspection gallery explains the stairs and normal-sized rails.
  const galleryX=x-w/2+6;box(galleryX,10.7,z,5,.35,d-20,metal,true);
  for(const sx of [-2.3,2.3])rail(galleryX+sx,F+11,galleryX+sx,B-11,10.9);
  serviceStairs(galleryX,F+4,10.8,2.4);
  for(const s of [-1,1])for(let zz=F+3;zz<B-3;zz+=7)box(x+s*4.5,.085,zz,.10,.015,3.2,ink);
  if(kind==='vacuum'){
   const cx=x-13,cz=z-17;horizontalTank(cx,7.2,cz,5.0,13);
   for(const dz of [-5,0,5])hoop(cx,7.2,cz+dz,5.12,.14,metal);
   for(const zz of [cz-3,cz+3]){beam([cx+4.6,7.2,zz],[cx+6,7.2,zz],.48,metal,12);hoop(cx+6,7.2,zz,.68,.11,silver,'x');}
   beam([cx,12.1,cz],[cx,17,cz],.48,metal,12);beam([cx,17,cz],[cx,17,cz+12],.48,metal,12);valve(cx+2.7,4.3,cz-7.1,.7);
   // Side inspection cabinets, disconnected feed lines and an inactive coil.
   for(let i=0;i<7;i++)cabinet(x+14,F+15+i*8,2.7,3.2+(i%3)*.25);
   solid(x+14,1.9,z+4,3.6,3.8,d-18);
   for(const zz of [z+23,z+31]){cylinder(x-12,3.5,zz,2.6,2.8,7,blue,20);hoop(x-12,6.9,zz,2.8,.12,silver,'y');for(let k=0;k<8;k++)box(x-12+Math.cos(k*TAU/8)*2.8,3.5,zz+Math.sin(k*TAU/8)*2.8,.18,6.3,.18,metal);}
   solid(x-12,3.8,z+27,7,7.6,16);
  }else if(kind==='reactor'){
   const rx=x-12,rz=z-10;cylinder(rx,.55,rz,5.8,5.8,1.1,concrete,24);cylinder(rx,9,rz,4.5,5.3,16,silver,28);cylinder(rx,17.4,rz,4.8,4.8,.7,metal,28);
   for(const y of [2,5.8,10,14.5])hoop(rx,y,rz,5.4,.18,metal,'y');
   for(let i=0;i<8;i++){const a=i*TAU/8;beam([rx+Math.cos(a)*4.2,17.8,rz+Math.sin(a)*4.2],[rx+Math.cos(a)*5.4,22.5,rz+Math.sin(a)*5.4],.18,metal,8);}
   for(const dz of [-3,0,3]){beam([rx+4.8,4+dz*.3,rz+dz],[rx+6.5,4+dz*.3,rz+dz],.32,metal,12);valve(rx+5.1,4+dz*.3,rz+dz-.2,.55);}
   solid(rx,8.6,rz,12,17.2,13);
   for(let i=0;i<5;i++){
    const zz=F+17+i*16,vx=x+13,vz=zz+3.8;cabinet(vx,zz,2.8,3.4);
    for(let k=0;k<3;k++){const a=k*TAU/3,px=vx+Math.cos(a)*1.25,pz=vz+Math.sin(a)*1.25;box(px,.12,pz,.7,.24,.7,concrete);beam([px,.22,pz],[px,2.2,pz],.10,metal,6);}
    cylinder(vx,6.0,vz,1.3,1.6,8,blue,16);hoop(vx,2.15,vz,1.63,.10,metal,'y');hoop(vx,10,vz,1.6,.08,silver,'y');
   }
   solid(x+13,5.3,z,5,10.6,d-18);
  }else{
   for(const s of [-1,1]){const px=x+s*11;horizontalTank(px,3.6,z,2.1,d*.43);for(const yy of [4,5.1])beam([px,yy,F+4],[px,yy,B-4],.20,metal,10);valve(px,3.6,F+6,.5);}
  }
  root.userData.campusHall={...h,kind};
 }
 yield;
 const layout=spec.campus;
 if(layout?.hall)instrumentHall(layout.hall,spec.id==='north_observatory'?'vacuum':spec.id==='relay_garden'?'reactor':'pump');

 if(spec.id==='north_observatory'){
  // Bridge the old instrument wing to the new hall with an upper service link.
  box(-54,10.4,25,32,1.1,13,concrete,true);for(const x of [-65,-44])for(const z of [19.2,30.8])box(x,5,z,1.0,10,1.1,concrete,true);
  for(const z of [19,31]){box(-54,14,z,32,6,.20,glass);for(let x=-68;x<=-40;x+=4)box(x,14,z,.14,6,.24,metal);}
  box(-54,17.3,25,33,.45,14,metal);door(-43,18.8,12.25);
  // A dormant instrument array makes the rear court a destination of its own.
  for(const [x,z]of [[41,83],[57,91],[72,82]]){
   cylinder(x,.35,z,3.1,3.4,.7,concrete,16);box(x,1.2,z,1.4,1.7,1.4,blue);
   beam([x,1.6,z],[x,6.8,z],.14,metal,8);hoop(x,6.4,z,2.1,.09,silver);beam([x-2.2,6.4,z],[x+2.2,6.4,z],.05,metal);beam([x,4.3,z],[x,8.5,z],.05,metal);
   solid(x,1.1,z,6.8,2.2,6.8);
  }
 }else if(spec.id==='relay_garden'){
  // A decommissioned outdoor test cell sits between the receiving dishes.
  for(const x of [-16,7,30]){
   cylinder(x,1.8,90,3.3,3.8,3.6,concrete,18);cylinder(x,6.0,90,2.2,2.2,5.1,blue,20);
   for(const y of [4,6,8])hoop(x,y,90,2.3,.10,silver,'y');beam([x,8.6,90],[x,13.5,90],.16,metal,8);hoop(x,12.5,90,2.4,.10,metal);
   solid(x,4.3,90,8,8.6,8);
  }
  for(const zz of [-21,-14])beam([-112,14,zz],[-69,14,zz],.28,metal,10);
 }else if(spec.id==='reservoir_steps'){
  // Pressure manifolds and large isolation wheels make this read as waterworks.
  for(const zz of [-10,-3,4]){beam([-62,4.5,zz],[-10,4.5,zz],.35,metal,12);for(const x of [-54,-34,-14])valve(x,4.5,zz-.3,.85);}
  for(const x of [-66,-2]){box(x,1.8,-5,2.4,3.6,25,concrete);}
  for(let i=0;i<5;i++)cabinet(116,-12-i*7,2.2,3.1);
 }else if(spec.id==='keeper_pier'){
  // Harbour maintenance machinery stays on land, beside the quay road.
  for(const x of [-45,45]){
   box(x,.5,-37,7,1,8,concrete);cylinder(x,2.1,-37,1.7,1.7,2.6,metal,18);hoop(x,3.5,-37,1.75,.14,red,'y');
   for(const xx of [-1.8,1.8])beam([x+xx,.7,-37],[x+xx,4.8,-37],.12,metal,8);beam([x-2,4.8,-37],[x+2,4.8,-37],.20,metal,8);
   solid(x,1.6,-37,8,3.2,9);
  }
 }else if(spec.id==='orchard_screen'){
  // Real rear-screen service racks and projection apparatus, all off the aisles.
  for(const x of [-25,0,25]){
   box(x,.35,101,8,.7,7,concrete);box(x,1.8,101,5,2.9,3.3,blue);for(let i=0;i<8;i++)box(x-1.9+i*.54,2.0,99.3,.18,2.2,.08,metal);hatch(x,3.35,101);
   solid(x,1.7,101,8,3.4,7);
  }
 }else if(spec.id==='departure_court'){
  // Empty dispatch equipment is normal sized beneath the enormous canopy.
  for(const x of [-56,-28,28,56]){cabinet(x,39,1.6,2.4);box(x,2.5,38.2,2.2,.12,1.0,metal);}
  for(const x of [-82,82]){box(x,1.1,-45,4.8,2.2,2.2,blue);for(let k=0;k<5;k++)box(x-1.8+k*.9,1.5,-46.15,.5,.7,.05,dark);}
 }else if(spec.id==='blue_hour_lido'){
  // The public basin stays protected; an exposed filter installation tells its
  // maintenance story from the drivable outer service street.
  for(const x of [66,79]){
   cylinder(x,3.2,93,3.0,3.2,6.4,blue,20);for(const y of [1.5,4.8])hoop(x,y,93,3.25,.11,metal,'y');beam([x,6.4,93],[x,8,93],.24,metal,10);solid(x,3.2,93,7,6.4,7);
   valve(x,3.2,89.8,.65);
  }
  for(const z of [91,95])beam([60,1.3,z],[87,1.3,z],.20,metal,10);
  lamp(87,83,4.8);
 }else if(spec.id==='echo_underpass'){
  for(const x of [-62,-42]){cabinet(x,88,2.8,3.6);box(x,4.1,88,4.2,.3,3,metal);}
 }else if(spec.id==='winter_conservatory'){
  // Vehicle-rated specimen arcade, separate from the glazed botanical rooms.
  const x=106,z=18,w=18,d=76,H=11;footprint(w,d,x,z,concrete);
  for(const xx of [x-w/2,x+w/2]){
   for(let zz=z-d/2+2;zz<z+d/2;zz+=10){box(xx,H/2,zz,.7,H,.7,metal);box(xx,.2,zz,1.6,.4,1.6,concrete);}
   solid(xx,H/2,z,1.1,H,d);
  }
  box(x,H,z,w+1,.4,d+2,glass,true);
  for(let zz=z-d/2+2;zz<z+d/2;zz+=10)beam([x-w/2,H-.3,zz],[x+w/2,H-.3,zz],.13,metal,6);
  for(const zz of [-6,10,26,42]){
   box(x-6,.5,zz,3.5,1,7,concrete);for(const dz of [-1.8,1.8]){cylinder(x-6,1.4,zz+dz,.75,.95,1.8,copper,12);beam([x-6,2.1,zz+dz],[x-6,5.4,zz+dz],.06,metal);hoop(x-6,4.3,zz+dz,.9,.045,metal);}
  }
  solid(x-6,2.2,z,4,4.4,60);lamp(x+7,z-29,5.5);lamp(x+7,z+27,5.5);
 }
 yield;
 yield* buildCampusAccessSteps(spec,t);
 yield;
 buildCampusLighting(spec,t);
}
